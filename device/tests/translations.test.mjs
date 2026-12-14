import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
import { Backend } from "../agent/backend.mjs";
import { StateStore } from "../agent/storage.mjs";
import path from "node:path";
test("translation proxy is own-device POST only, generation-fenced and never reports offline success", async () => {
  const temp = await temporary();
  let agent;
  try {
    const c = config(temp.dir),
      calls = [];
    let online = true;
    agent = await createAgent(c, {
      background: false,
      runner: async () => {
        throw new Error("Hardware commands are forbidden in this test");
      },
      fetcher: async (url, options) => {
        calls.push({ url: String(url), options });
        if (!online) throw new Error("offline");
        return Response.json({
          items: [],
          notFound: ["missing"],
          generation: 1,
        });
      },
    });
    await agent.state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      generation: 1,
      paired: true,
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    agent.server.listen(0, "127.0.0.1");
    await once(agent.server, "listening");
    c.port = agent.server.address().port;
    const base = "http://127.0.0.1:" + c.port,
      headers = {
        Host: "localhost:" + c.port,
        Origin: "http://localhost:" + c.port,
        Authorization: "Bearer " + c.localToken,
        "Content-Type": "application/json",
        "X-Hommik-Generation": "1",
      },
      body = JSON.stringify({ articleIds: ["missing"], language: "et" }),
      route = base + "/api/v1/devices/display/translations";
    const response = await fetch(route, { method: "POST", headers, body });
    assert.equal(response.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.body, body);
    assert.equal(calls[0].options.headers["X-Hommik-Generation"], "1");
    assert.equal(
      calls[0].options.headers.Authorization,
      "Bearer " + "b".repeat(64),
    );
    for (const [url, method] of [
      ["/api/v1/devices/foreign/translations", "POST"],
      ["/api/v1/news/translations", "POST"],
      ["/api/v1/devices/display/translations", "GET"],
    ]) {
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
    }
    const missingHeader = { ...headers };
    delete missingHeader["X-Hommik-Generation"];
    assert.equal(
      (await fetch(route, { method: "POST", headers: missingHeader, body }))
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
});
test("a late translation response cannot expose or purge an earlier device generation", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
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
          { error: { code: "OWNERSHIP_CHANGED", message: "changed" } },
          { status: 409 },
        );
      },
    });
    const pending = backend.request("/api/v1/devices/display/translations", {
      method: "POST",
      body: { articleIds: ["article"], language: "et" },
    });
    await started;
    await state.update({ generation: 2, paired: true });
    release();
    const result = await pending;
    assert.equal(result.status, 409);
    assert.equal(result.body.error.code, "PRIVATE_CONTEXT_CHANGED");
    assert.equal(state.value.paired, true);
    assert.equal(state.value.generation, 2);
  } finally {
    await temp.cleanup();
  }
});
