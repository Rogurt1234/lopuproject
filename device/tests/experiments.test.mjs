import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import path from "node:path";
import { Backend } from "../agent/backend.mjs";
import { StateStore } from "../agent/storage.mjs";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
test("experiment assignments cannot survive offline cache or generate telemetry on read", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      generation: 1,
      paired: true,
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    let online = true;
    const methods = [],
      route = "/api/v1/devices/display/experiments",
      backend = new Backend(config(temp.dir), state, {
        fetcher: async (_url, options) => {
          methods.push(options.method);
          if (!online) throw new Error("offline");
          return new Response(
            JSON.stringify({
              assignments: [{ experimentId: "example" }],
              generation: 1,
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        },
      });
    assert.equal((await backend.request(route)).body.assignments.length, 1);
    assert.deepEqual(methods, ["GET"]);
    assert.equal(await backend.cache.get(route), null);
    await backend.cache.put(
      route,
      { assignments: [{ experimentId: "old-owner" }], generation: 1 },
      {},
      new Date().toISOString(),
    );
    online = false;
    await assert.rejects(
      () => backend.request(route),
      (error) => error.status === 503,
    );
    assert.equal(state.value.paired, true);
  } finally {
    await temp.cleanup();
  }
});
test("local experiment events require the captured generation, own device and private endpoint", async () => {
  const temp = await temporary();
  let agent;
  try {
    const c = config(temp.dir),
      calls = [];
    agent = await createAgent(c, {
      background: false,
      runner: async () => {
        throw new Error("No physical commands authorized");
      },
      fetcher: async (url, options) => {
        calls.push({ url: String(url), options });
        return new Response(
          JSON.stringify({
            counted: true,
            duplicate: false,
            available: true,
            reason: null,
            updatedAt: new Date().toISOString(),
            stale: false,
          }),
          { status: 202, headers: { "Content-Type": "application/json" } },
        );
      },
    });
    await agent.state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      generation: 3,
      paired: true,
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    agent.server.listen(0, "127.0.0.1");
    await once(agent.server, "listening");
    c.port = agent.server.address().port;
    const base = "http://127.0.0.1:" + c.port,
      headers = {
        Authorization: "Bearer " + c.localToken,
        Host: "localhost:" + c.port,
        Origin: base,
        "Content-Type": "application/json",
      },
      body = JSON.stringify({
        day: new Date().toISOString().slice(0, 10),
        kind: "exposure",
      }),
      route = "/api/v1/devices/display/experiments/example/events";
    assert.equal(
      (await fetch(base + route, { method: "POST", headers, body })).status,
      400,
    );
    assert.equal(
      (
        await fetch(base + route, {
          method: "POST",
          headers: { ...headers, "X-Hommik-Generation": "1" },
          body,
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await fetch(base + "/api/v1/me/experiments/example/events", {
          method: "POST",
          headers: { ...headers, "X-Hommik-Generation": "3" },
          body,
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(
          base + "/api/v1/devices/foreign/experiments/example/events",
          {
            method: "POST",
            headers: { ...headers, "X-Hommik-Generation": "3" },
            body,
          },
        )
      ).status,
      403,
    );
    assert.equal(calls.length, 0);
    assert.equal(
      (
        await fetch(base + route, {
          method: "POST",
          headers: { ...headers, "X-Hommik-Generation": "3" },
          body,
        })
      ).status,
      202,
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.headers["X-Hommik-Generation"], "3");
    assert.equal(JSON.parse(calls[0].options.body).kind, "exposure");
  } finally {
    await agent?.close();
    await temp.cleanup();
  }
});
test("a late experiment response cannot clear a newer pairing", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      generation: 1,
      paired: true,
    });
    let release, signal;
    const started = new Promise((resolve) => {
        signal = resolve;
      }),
      backend = new Backend(config(temp.dir), state, {
        fetcher: async (_url, options) => {
          assert.equal(options.headers["X-Hommik-Generation"], "1");
          signal();
          await new Promise((resolve) => {
            release = resolve;
          });
          return new Response(
            JSON.stringify({
              error: { code: "OWNERSHIP_CHANGED", message: "Changed" },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          );
        },
      });
    const pending = backend.request(
      "/api/v1/devices/display/experiments/example/events",
      { method: "POST", body: {} },
    );
    await started;
    await state.update({ generation: 2, paired: true });
    release();
    assert.equal((await pending).body.error.code, "PRIVATE_CONTEXT_CHANGED");
    assert.equal(state.value.generation, 2);
    assert.equal(state.value.paired, true);
  } finally {
    await temp.cleanup();
  }
});
