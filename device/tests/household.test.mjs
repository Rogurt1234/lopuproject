import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { StateStore } from "../agent/storage.mjs";
import { Backend } from "../agent/backend.mjs";
import { temporary, config } from "./helpers.mjs";
async function paired(dir, fetcher) {
  const state = await StateStore.open(path.join(dir, "state.json"));
  await state.update({
    deviceId: "family-display",
    deviceToken: "b".repeat(64),
    generation: 2,
    paired: true,
    ownerLeaseExpiresAt: new Date(Date.now() + 3600000).toISOString(),
  });
  return new Backend(config(dir), state, { fetcher });
}
test("household revocation removes private cached data and its digest feed while preserving the owner lease", async () => {
  const t = await temporary();
  try {
    const backend = await paired(t.dir, async () => Response.json({})),
      base = "/api/v1/devices/family-display/";
    await backend.cache.put(base + "feed", { scenes: [] });
    await backend.cache.put(base + "household", { private: "old family" });
    await backend.cache.put(base + "agenda?days=7", {
      private: "old calendar",
    });
    await backend.cache.invalidateHousehold();
    assert.equal(await backend.cache.get(base + "household"), null);
    assert.equal(await backend.cache.get(base + "agenda?days=7"), null);
    assert.equal(await backend.cache.get(base + "feed"), null);
    assert.equal(backend.state.value.paired, true);
    assert.equal(backend.state.value.generation, 2);
  } finally {
    await t.cleanup();
  }
});
test("an in-flight agenda response cannot resurrect a removed household", async () => {
  const t = await temporary();
  try {
    let finish;
    const pending = new Promise((resolve) => (finish = resolve)),
      backend = await paired(t.dir, () => pending),
      route = "/api/v1/devices/family-display/agenda";
    const request = backend.request(route);
    await backend.cache.invalidateHousehold();
    finish(Response.json({ items: [{ private: "previous household" }] }));
    const response = await request;
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, "PRIVATE_CONTEXT_CHANGED");
    assert.equal(
      JSON.stringify(response).includes("previous household"),
      false,
    );
    assert.equal(await backend.cache.get(route), null);
    assert.equal(backend.state.value.paired, true);
  } finally {
    await t.cleanup();
  }
});
test("missing household permissions do not unpair the physical display", async () => {
  const t = await temporary();
  try {
    const backend = await paired(t.dir, async () =>
      Response.json(
        {
          error: {
            code: "DEVICE_HOUSEHOLD_REQUIRED",
            message: "Attach a shared space first.",
          },
        },
        { status: 403 },
      ),
    );
    const response = await backend.request(
      "/api/v1/devices/family-display/household/actions",
      { method: "POST", body: { kind: "note.create", text: "Hi" } },
    );
    assert.equal(response.status, 403);
    assert.equal(backend.state.value.paired, true);
  } finally {
    await t.cleanup();
  }
});
test("a live household reset invalidates cached agenda without clearing device pairing", async () => {
  const t = await temporary();
  let backend;
  try {
    let streamController;
    const body = new ReadableStream({
      start(controller) {
        streamController = controller;
      },
    });
    backend = await paired(
      t.dir,
      async () =>
        new Response(body, {
          headers: { "Content-Type": "text/event-stream" },
        }),
    );
    const route = "/api/v1/devices/family-display/household";
    await backend.cache.put(route, { private: "old" });
    const reset = new Promise((resolve) =>
        backend.once("household-reset", resolve),
      ),
      stream = backend.stream();
    streamController.enqueue(
      new TextEncoder().encode(
        'id: 20\nevent: device.household.updated\ndata: {"householdId":"old","reset":true}\n\n',
      ),
    );
    await reset;
    backend.stop();
    streamController.close();
    await stream;
    assert.equal(await backend.cache.get(route), null);
    assert.equal(backend.state.value.paired, true);
    assert.equal(backend.state.value.lastEventId, 20);
  } finally {
    backend?.stop();
    await t.cleanup();
  }
});
