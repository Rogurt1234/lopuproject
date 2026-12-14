import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import path from "node:path";
import { Backend } from "../agent/backend.mjs";
import { StateStore } from "../agent/storage.mjs";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
test("analytics consent is online-only and cannot resurrect an old cached opt-in", async () => {
  const temp = await temporary();
  try {
    let online = true;
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      generation: 1,
      paired: true,
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    const backend = new Backend(config(temp.dir), state, {
        fetcher: async () => {
          if (!online) throw new Error("offline");
          return new Response(
            JSON.stringify({ enabled: true, available: true, generation: 1 }),
            { headers: { "Content-Type": "application/json" } },
          );
        },
      }),
      route = "/api/v1/devices/display/analytics-settings";
    assert.equal((await backend.request(route)).body.enabled, true);
    assert.equal(await backend.cache.get(route), null);
    await backend.cache.put(
      route,
      { enabled: true, available: true, generation: 1 },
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
test("analytics proxy requires the composed generation and never exposes a public device bypass", async () => {
  const temp = await temporary();
  let agent;
  try {
    const c = config(temp.dir),
      calls = [];
    agent = await createAgent(c, {
      background: false,
      runner: async () => {
        throw new Error("No physical commands allowed");
      },
      fetcher: async (url, options) => {
        calls.push({ url: String(url), options });
        return new Response(
          JSON.stringify({
            accepted: 1,
            ignored: 0,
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
        Origin: "http://localhost:" + c.port,
        "Content-Type": "application/json",
      },
      body = JSON.stringify({
        batchId: "test-batch",
        consented: true,
        events: [],
      }),
      route = "/api/v1/devices/display/analytics/events";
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
        await fetch(base + "/api/v1/analytics/events", {
          method: "POST",
          headers,
          body,
        })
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
  } finally {
    await agent?.close();
    await temp.cleanup();
  }
});
test("an old analytics response cannot clear a newer pairing", async () => {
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
    });
    const backend = new Backend(config(temp.dir), state, {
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
      "/api/v1/devices/display/analytics/events",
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
