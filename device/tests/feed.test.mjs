import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { StateStore } from "../agent/storage.mjs";
import { Backend } from "../agent/backend.mjs";
import { temporary, config } from "./helpers.mjs";
async function paired(dir, fetcher) {
  const state = await StateStore.open(path.join(dir, "state.json"));
  await state.update({
    deviceId: "feed-display",
    deviceToken: "b".repeat(64),
    generation: 2,
    paired: true,
    ownerLeaseExpiresAt: new Date(Date.now() + 3600000).toISOString(),
  });
  return new Backend(config(dir), state, { fetcher });
}
const route = "/api/v1/devices/feed-display/feed";
const feed = (planId) => ({
  deviceId: "feed-display",
  generation: 2,
  planId,
  scenes: [],
  displaySettings: null,
  ownerLeaseExpiresAt: new Date(Date.now() + 3600000).toISOString(),
  updatedAt: new Date().toISOString(),
});
test("an overtaken feed response returns FEED_CHANGED and preserves its last offline feed", async () => {
  const t = await temporary();
  try {
    let finish;
    const pending = new Promise((resolve) => {
        finish = resolve;
      }),
      backend = await paired(t.dir, () => pending);
    await backend.cache.put(route, feed("offline"));
    const request = backend.request(route);
    backend.feedEpoch++;
    finish(Response.json(feed("outdated")));
    const response = await request;
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, "FEED_CHANGED");
    assert.equal((await backend.cache.get(route)).body.planId, "offline");
    assert.equal(backend.state.value.paired, true);
  } finally {
    await t.cleanup();
  }
});
test("an in-flight digest feed cannot restore content after calendar access is revoked", async () => {
  const t = await temporary();
  try {
    let finish;
    const pending = new Promise((resolve) => {
        finish = resolve;
      }),
      backend = await paired(t.dir, () => pending);
    await backend.cache.put(route, { ...feed("old"), private: "old calendar" });
    const request = backend.request(route);
    await backend.cache.invalidateHousehold();
    finish(Response.json({ ...feed("outdated"), private: "old calendar" }));
    const result = await request;
    assert.equal(result.status, 409);
    assert.equal(result.body.error.code, "PRIVATE_CONTEXT_CHANGED");
    assert.equal(JSON.stringify(result).includes("old calendar"), false);
    assert.equal(await backend.cache.get(route), null);
    assert.equal(backend.state.value.paired, true);
  } finally {
    await t.cleanup();
  }
});

test("feed refreshes coalesce and retry once for the latest revision without accepting an old cache write", async () => {
  const t = await temporary();
  try {
    let finish,
      calls = 0;
    const pending = new Promise((resolve) => {
        finish = resolve;
      }),
      backend = await paired(t.dir, () => {
        calls++;
        return calls === 1
          ? pending
          : Promise.resolve(Response.json(feed("latest")));
      });
    const requests = Array.from({ length: 20 }, () => backend.refreshFeed());
    backend.feedEpoch++;
    finish(Response.json(feed("earlier")));
    await Promise.all(requests);
    assert.equal(calls, 2);
    assert.equal((await backend.cache.get(route)).body.planId, "latest");
    await backend.cache.put(route, feed("newer-write"), {}, undefined, 2);
    assert.equal(
      await backend.cache.put(route, feed("older-write"), {}, undefined, 1),
      false,
    );
    assert.equal((await backend.cache.get(route)).body.planId, "newer-write");
  } finally {
    await t.cleanup();
  }
});
test("a queued cache write retains its original ownership generation", async () => {
  const t = await temporary();
  try {
    let release;
    const gate = new Promise((resolve) => {
        release = resolve;
      }),
      backend = await paired(t.dir, async () => Response.json({}));
    backend.cache.feedWrites = gate;
    const writing = backend.cache.put(
      route,
      feed("previous-owner"),
      {},
      undefined,
      2,
    );
    await backend.cache.purge();
    await backend.cache.claim({ ...feed("new-owner"), generation: 3 });
    release();
    assert.equal(await writing, false);
    assert.equal(await backend.cache.get(route), null);
  } finally {
    await t.cleanup();
  }
});
test("a scoped live feed signal refreshes the cache, preserving pairing and ignoring another generation", async () => {
  const t = await temporary();
  let backend, controller, stream;
  try {
    let finish, started;
    const response = new Promise((resolve) => {
        finish = resolve;
      }),
      requested = new Promise((resolve) => {
        started = resolve;
      }),
      body = new ReadableStream({
        start(value) {
          controller = value;
        },
      });
    backend = await paired(t.dir, async (url) => {
      if (String(url).endsWith("/stream"))
        return new Response(body, {
          headers: { "content-type": "text/event-stream" },
        });
      assert.ok(String(url).endsWith("/feed"));
      started();
      return response;
    });
    await backend.cache.put(route, feed("offline"));
    stream = backend.stream();
    const send = (id, generation) =>
      controller.enqueue(
        new TextEncoder().encode(
          `id: ${id}\nevent: device.feed.updated\ndata: ${JSON.stringify({ deviceId: "feed-display", generation, reason: "news", updatedAt: new Date().toISOString() })}\n\n`,
        ),
      );
    send(19, 1);
    send(20, 2);
    await requested;
    assert.equal((await backend.cache.get(route)).body.planId, "offline");
    finish(Response.json(feed("fresh")));
    await backend.feedRefresh;
    assert.equal((await backend.cache.get(route)).body.planId, "fresh");
    assert.equal(backend.state.value.paired, true);
    backend.stop();
    controller.close();
    await stream;
    assert.equal(backend.state.value.lastEventId, 20);
  } finally {
    backend?.stop();
    if (stream) await stream;
    await t.cleanup();
  }
});
