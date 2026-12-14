import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Backend } from "../agent/backend.mjs";
import { StateStore } from "../agent/storage.mjs";
import { readJsonBody, responseJson } from "../agent/http.mjs";
import { Readable } from "node:stream";
import { temporary, config } from "./helpers.mjs";
test("backend cooldown expires even when the display polls while offline", async () => {
  const t = await temporary();
  try {
    let clock = 100000,
      online = false,
      calls = 0;
    const state = await StateStore.open(path.join(t.dir, "state.json")),
      backend = new Backend(config(t.dir), state, {
        clock: () => clock,
        fetcher: async () => {
          calls++;
          if (!online) throw new Error("offline");
          return new Response('{"ready":true}');
        },
      });
    for (let i = 0; i < 3; i++)
      await assert.rejects(() => backend.request("/status"));
    const deadline = backend.retryAt,
      before = calls;
    for (let i = 0; i < 20; i++) {
      clock += 1000;
      await assert.rejects(() => backend.request("/status"));
    }
    assert.equal(backend.retryAt, deadline);
    assert.equal(calls, before);
    online = true;
    clock = deadline + 1;
    assert.equal((await backend.request("/status")).status, 200);
    assert.equal(backend.retryAt, 0);
  } finally {
    await t.cleanup();
  }
});
test("agent input preserves UTF-8 across chunks and rejects oversized JSON", async () => {
  const bytes = Buffer.from('{"name":"Võru"}');
  const stream = Readable.from([
    bytes.subarray(0, 11),
    bytes.subarray(11, 12),
    bytes.subarray(12),
  ]);
  assert.deepEqual(await readJsonBody(stream), { name: "Võru" });
  await assert.rejects(() =>
    readJsonBody(Readable.from([Buffer.alloc(65537)])),
  );
});
test("agent bounds upstream chunked JSON responses", async () => {
  const response = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(8 * 1024 * 1024 + 1));
        controller.close();
      },
    }),
  );
  await assert.rejects(() => responseJson(response));
});
