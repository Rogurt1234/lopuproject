import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import path from "node:path";
import { Backend } from "../agent/backend.mjs";
import { createAgent } from "../agent/server.mjs";
import { StateStore } from "../agent/storage.mjs";
import { temporary, config } from "./helpers.mjs";
const wav = await readFile(
  new URL(
    "../../backend/tests/mocks/data/audio/v21-example.wav",
    import.meta.url,
  ),
);
test("narration metadata and binary proxy remain scoped, generation-fenced and online only", async () => {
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
        if (String(url).includes("/narration/audio/"))
          return new Response(wav, {
            headers: { "Content-Type": "audio/wav", "X-Hommik-Stale": "true" },
          });
        return Response.json({
          available: false,
          reason: "LICENSE_REQUIRED",
          generation: 1,
        });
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
      headers = {
        Host: "localhost:" + c.port,
        Origin: "http://localhost:" + c.port,
        Authorization: "Bearer " + c.localToken,
        "Content-Type": "application/json",
        "X-Hommik-Generation": "1",
      },
      body = JSON.stringify({ kind: "digest" }),
      metadata = base + "/api/v1/devices/screen/narration",
      audio = base + "/api/v1/narration/audio/" + "a".repeat(64);
    assert.equal(
      (await fetch(metadata, { method: "POST", headers, body })).status,
      200,
    );
    assert.equal(calls[0].options.headers["X-Hommik-Generation"], "1");
    assert.equal(
      (
        await fetch(base + "/api/v1/devices/foreign/narration", {
          method: "POST",
          headers,
          body,
        })
      ).status,
      403,
    );
    assert.equal(
      (await fetch(base + "/api/v1/me/digest/today/audio", { headers })).status,
      403,
    );
    const response = await fetch(audio, { headers });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-hommik-stale"), "true");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), wav);
    await agent.state.update({ generation: 2 });
    assert.equal(
      (await fetch(metadata, { method: "POST", headers, body })).status,
      409,
    );
    online = false;
    assert.equal((await fetch(audio, { headers })).status, 503);
    assert.equal(
      calls.filter((call) => call.url.includes("/narration/audio/")).length,
      2,
    );
  } finally {
    await agent?.close();
    await temp.cleanup();
  }
});
test("a late binary response cannot expose audio from a previous pairing", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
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
      fetcher: async () => {
        entered();
        await new Promise((resolve) => {
          release = resolve;
        });
        return new Response(wav, { headers: { "Content-Type": "audio/wav" } });
      },
    });
    const pending = backend.narrationAudio(
      "/api/v1/narration/audio/" + "a".repeat(64),
    );
    await started;
    await state.update({ generation: 2 });
    release();
    const result = await pending;
    assert.equal(result.status, 409);
    assert.equal(result.bytes, undefined);
    assert.equal(state.value.paired, true);
  } finally {
    await temp.cleanup();
  }
});
