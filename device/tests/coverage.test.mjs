import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import path from "node:path";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
import { Backend } from "../agent/backend.mjs";
import { StateStore } from "../agent/storage.mjs";
for (const endpoint of ["coverage", "story-summary"]) {
  test(
    endpoint +
      " is scoped to own POST, requires captured generation and cannot replay offline",
    async () => {
      const temp = await temporary();
      let agent;
      try {
        const c = config(temp.dir),
          calls = [];
        let online = true;
        agent = await createAgent(c, {
          background: false,
          runner: async () => {
            throw new Error("No hardware commands");
          },
          fetcher: async (url, options) => {
            calls.push({ url: String(url), options });
            if (!online) throw new Error("offline");
            return Response.json({ storyId: "story", generation: 1 });
          },
        });
        await agent.state.update({
          deviceId: "screen",
          deviceToken: "b".repeat(64),
          generation: 1,
          paired: true,
          ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
        });
        agent.server.listen(0, "127.0.0.1");
        await once(agent.server, "listening");
        c.port = agent.server.address().port;
        const base = "http://127.0.0.1:" + c.port,
          route = base + "/api/v1/devices/screen/" + endpoint,
          headers = {
            Host: "localhost:" + c.port,
            Origin: "http://localhost:" + c.port,
            Authorization: "Bearer " + c.localToken,
            "Content-Type": "application/json",
            "X-Hommik-Generation": "1",
          },
          body = JSON.stringify({ storyId: "story" });
        assert.equal(
          (await fetch(route, { method: "POST", headers, body })).status,
          200,
        );
        assert.equal(calls.length, 1);
        assert.equal(calls[0].options.body, body);
        assert.equal(calls[0].options.headers["X-Hommik-Generation"], "1");
        assert.equal(
          calls[0].options.headers.Authorization,
          "Bearer " + "b".repeat(64),
        );
        for (const [url, method] of [
          ["/api/v1/devices/foreign/" + endpoint, "POST"],
          [
            "/api/v1/news/stories/story/" +
              (endpoint === "coverage" ? "coverage" : "summary"),
            "GET",
          ],
          ["/api/v1/devices/screen/" + endpoint, "GET"],
        ])
          assert.equal(
            (
              await fetch(base + url, {
                method,
                headers,
                ...(method === "POST" ? { body } : {}),
              })
            ).status,
            403,
          );
        const missing = { ...headers };
        delete missing["X-Hommik-Generation"];
        assert.equal(
          (await fetch(route, { method: "POST", headers: missing, body }))
            .status,
          400,
        );
        await agent.state.update({ generation: 2 });
        assert.equal(
          (await fetch(route, { method: "POST", headers, body })).status,
          409,
        );
        assert.equal(calls.length, 1);
        headers["X-Hommik-Generation"] = "2";
        online = false;
        assert.equal(
          (await fetch(route, { method: "POST", headers, body })).status,
          503,
        );
      } finally {
        await agent?.close();
        await temp.cleanup();
      }
    },
  );
  for (const status of [200, 409])
    test(
      "late " +
        endpoint +
        " " +
        status +
        " cannot expose or purge a new pairing",
      async () => {
        const temp = await temporary();
        try {
          const state = await StateStore.open(
            path.join(temp.dir, "state.json"),
          );
          await state.update({
            deviceId: "screen",
            deviceToken: "b".repeat(64),
            generation: 1,
            paired: true,
          });
          let release, entered;
          const started = new Promise((resolve) => {
            entered = resolve;
          });
          const backend = new Backend(config(temp.dir), state, {
            fetcher: async (_url, options) => {
              assert.equal(options.headers["X-Hommik-Generation"], "1");
              entered();
              await new Promise((resolve) => {
                release = resolve;
              });
              return Response.json(
                status === 200
                  ? { storyId: "old-story", generation: 1 }
                  : {
                      error: { code: "OWNERSHIP_CHANGED", message: "changed" },
                    },
                { status },
              );
            },
          });
          const pending = backend.request(
            "/api/v1/devices/screen/" + endpoint,
            {
              method: "POST",
              body: { storyId: "story" },
            },
          );
          await started;
          await state.update({ generation: 2, paired: true });
          release();
          const result = await pending;
          assert.equal(result.status, 409);
          assert.equal(result.body.error.code, "PRIVATE_CONTEXT_CHANGED");
          assert.equal(state.value.paired, true);
          assert.equal(state.value.generation, 2);
          assert.ok(!JSON.stringify(result.body).includes("old-story"));
        } finally {
          await temp.cleanup();
        }
      },
    );
}
