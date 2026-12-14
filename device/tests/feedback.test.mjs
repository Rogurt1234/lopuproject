import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createAgent } from "../agent/server.mjs";
import { temporary, config } from "./helpers.mjs";
import { Backend } from "../agent/backend.mjs";
import { StateStore } from "../agent/storage.mjs";
import path from "node:path";
test("a screen can report only through its own authenticated proxy and never fabricates offline submission success", async () => {
  const temp = await temporary();
  let agent;
  try {
    const c = config(temp.dir),
      calls = [];
    let online = true;
    agent = await createAgent(c, {
      background: false,
      runner: async () => {
        throw new Error("No hardware commands allowed");
      },
      fetcher: async (url, options) => {
        calls.push({ url: String(url), options });
        if (!online) throw new Error("offline");
        return new Response(JSON.stringify({ feedback: { id: "report" } }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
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
    const base = "http://127.0.0.1:" + agent.server.address().port,
      headers = {
        Host: "localhost:" + c.port,
        Origin: "http://localhost:" + c.port,
        Authorization: "Bearer " + c.localToken,
        "Content-Type": "application/json",
        "X-Hommik-Generation": "1",
      },
      body = JSON.stringify({ requestId: "same-request" });
    const response = await fetch(base + "/api/v1/devices/display/feedback", {
      method: "POST",
      headers,
      body,
    });
    assert.equal(response.status, 201);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.body, body);
    assert.equal(calls[0].options.headers["X-Hommik-Generation"], "1");
    assert.equal(
      calls[0].options.headers.Authorization,
      "Bearer " + "b".repeat(64),
    );
    assert.equal(
      (
        await fetch(base + "/api/v1/devices/foreign/feedback", {
          method: "POST",
          headers,
          body,
        })
      ).status,
      403,
    );
    assert.equal(calls.length, 1);
    await agent.state.update({ generation: 2 });
    assert.equal(
      (
        await fetch(base + "/api/v1/devices/display/feedback", {
          method: "POST",
          headers,
          body,
        })
      ).status,
      409,
    );
    assert.equal(calls.length, 1);
    headers["X-Hommik-Generation"] = "2";
    online = false;
    assert.equal(
      (
        await fetch(base + "/api/v1/devices/display/feedback", {
          method: "POST",
          headers,
          body,
        })
      ).status,
      503,
    );
  } finally {
    await agent?.close();
    await temp.cleanup();
  }
});
test("a late feedback rejection cannot erase a newly paired screen context", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      generation: 1,
      paired: true,
    });
    let release, announced;
    const ready = new Promise((resolve) => {
      announced = resolve;
    });
    const backend = new Backend(config(temp.dir), state, {
      fetcher: async (_url, options) => {
        assert.equal(options.headers["X-Hommik-Generation"], "1");
        announced();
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
    const pending = backend.request("/api/v1/devices/display/feedback", {
      method: "POST",
      body: { requestId: "old-view" },
    });
    await ready;
    await state.update({ generation: 2, paired: true });
    release();
    const result = await pending;
    assert.equal(result.status, 409);
    assert.equal(result.body.error.code, "PRIVATE_CONTEXT_CHANGED");
    assert.equal(state.value.generation, 2);
    assert.equal(state.value.paired, true);
    assert.equal(state.value.deviceToken, "b".repeat(64));
  } finally {
    await temp.cleanup();
  }
});
