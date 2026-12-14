import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, realpath } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { StateStore, writeJson } from "../agent/storage.mjs";
import { Backend } from "../agent/backend.mjs";
import { Updater, archiveEntries } from "../agent/ota.mjs";
import { UpdateGuard } from "../guard/guard.mjs";
import { temporary, config, tarBundle, release, testLink } from "./helpers.mjs";
test("offline fallback contains the original data timestamp and expires with the owner lease", async () => {
  const t = await temporary();
  try {
    let clock = 100000,
      online = true,
      status = 200;
    const c = config(t.dir),
      state = await StateStore.open(path.join(t.dir, "state.json"));
    await state.update({
      deviceId: "unit-device",
      deviceToken: "b".repeat(64),
      generation: 1,
      paired: true,
    });
    const backend = new Backend(c, state, {
        clock: () => clock,
        fetcher: async () => {
          if (!online) throw new Error("network");
          return new Response(
            JSON.stringify(
              status === 200
                ? {
                    deviceId: "unit-device",
                    generation: 1,
                    ownerLeaseExpiresAt: new Date(clock + 60000).toISOString(),
                    scenes: [],
                    updatedAt: new Date(clock).toISOString(),
                    stale: false,
                  }
                : { error: { code: "DEVICE_UNPAIRED", message: "Unpaired" } },
            ),
            { status, headers: { "Content-Type": "application/json" } },
          );
        },
      }),
      route = "/api/v1/devices/unit-device/feed";
    await backend.json(route);
    online = false;
    let r = await backend.request(route);
    assert.equal(r.offline, true);
    assert.equal(r.body.stale, true);
    assert.equal(r.headers["X-Data-As-Of"], new Date(100000).toISOString());
    clock += 60001;
    await assert.rejects(() => backend.request(route));
    assert.equal(state.value.paired, false);
    online = true;
    clock = 100000;
    await backend.json(route);
    status = 403;
    r = await backend.request(route);
    assert.equal(r.status, 403);
    assert.equal(r.offline, false);
    assert.equal(await backend.cache.get(route), null);
  } finally {
    await t.cleanup();
  }
});
test("an in-flight response cannot restore the previous owner's data after unpairing", async () => {
  const t = await temporary();
  try {
    const state = await StateStore.open(path.join(t.dir, "state.json"));
    let finish;
    const pending = new Promise((resolve) => {
      finish = resolve;
    });
    const backend = new Backend(config(t.dir), state, {
      fetcher: () => pending,
    });
    const request = backend.request("/api/v1/devices/d/feed");
    await backend.cache.purge();
    finish(
      new Response(JSON.stringify({ secret: "previous owner" }), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    const response = await request;
    assert.equal(response.status, 409);
    assert.equal(
      JSON.stringify(response.body).includes("previous owner"),
      false,
    );
    assert.equal(await backend.cache.get("/api/v1/devices/d/feed"), null);
  } finally {
    await t.cleanup();
  }
});

test("a changed ownership generation removes every previous owner cache entry", async () => {
  const t = await temporary();
  try {
    const c = config(t.dir),
      state = await StateStore.open(path.join(t.dir, "state.json")),
      b = new Backend(c, state);
    await state.update({ deviceId: "d", paired: true, generation: 1 });
    await b.cache.claim({
      generation: 1,
      ownerLeaseExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    });
    await b.cache.put("old", { secret: "previous owner" });
    await b.cache.claim({
      generation: 2,
      ownerLeaseExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    });
    assert.equal(await b.cache.get("old"), null);
  } finally {
    await t.cleanup();
  }
});
test("tar validation rejects traversal, symlinks, duplicate entries and decompression bombs", () => {
  assert.equal(archiveEntries(tarBundle()).length, 3);
  for (const extra of [
    [["../escape", "x"]],
    [["/absolute", "x"]],
    [["agent/link", "x", "2"]],
    [["agent/server.mjs", "overwrite"]],
  ])
    assert.throws(() => archiveEntries(tarBundle("7.0.1", extra)));
  assert.throws(() => archiveEntries(tarBundle(), 100));
});
test("OTA checks approved hosts, size and SHA-256 before staging a server-selected bundle", async () => {
  const t = await temporary();
  try {
    const c = config(t.dir),
      state = await StateStore.open(path.join(t.dir, "state.json")),
      bytes = tarBundle(),
      updater = new Updater(c, state, async () => new Response(bytes)),
      manifest = {
        id: "unit-release",
        version: "7.0.1",
        downloadUrl: "https://updates.example/hommik.tar.gz",
        sha256: createHash("sha256").update(bytes).digest("hex"),
        sizeBytes: bytes.length,
      };
    updater.release = manifest;
    assert.throws(() => updater.allowed("https://evil.example/bundle"));
    await assert.rejects(() => updater.install("foreign"));
    await updater.install("unit-release");
    assert.equal(
      JSON.parse(
        await readFile(path.join(c.releaseRoot, "7.0.1/bundle.json"), "utf8"),
      ).version,
      "7.0.1",
    );
    assert.equal(
      JSON.parse(
        await readFile(path.join(c.dataDir, "update-request.json"), "utf8"),
      ).kind,
      "activate",
    );
    updater.release = {
      ...manifest,
      id: "bad",
      version: "7.0.2",
      sha256: "f".repeat(64),
    };
    await assert.rejects(() => updater.install("bad"), /checksum/);
  } finally {
    await t.cleanup();
  }
});
test("independent guard rolls a crashing agent back after 120 seconds, including supervisor restart", async () => {
  const t = await temporary();
  try {
    let now = 1000,
      restarts = 0;
    const old = await release(t.dir, "7.0.0"),
      next = await release(t.dir, "7.0.1"),
      current = path.join(t.dir, "current");
    await testLink(current, old);
    const opts = {
        clock: () => now,
        restart: async () => {
          restarts++;
        },
        switcher: testLink,
      },
      guard = new UpdateGuard(t.dir, opts);
    await guard.tick();
    await writeJson(path.join(t.dir, "update-request.json"), {
      kind: "activate",
      version: "7.0.1",
    });
    await guard.tick();
    assert.equal(await realpath(current), next);
    now += 120001;
    const restarted = new UpdateGuard(t.dir, opts);
    await restarted.tick();
    assert.equal(await realpath(current), old);
    assert.equal(restarted.state.status, "rolled-back");
    assert.equal(restarts, 2);
  } finally {
    await t.cleanup();
  }
});
test("guard accepts only the running pending version as healthy; successful releases remain active", async () => {
  const t = await temporary();
  try {
    let now = 1000;
    const old = await release(t.dir, "7.0.0"),
      next = await release(t.dir, "7.0.1"),
      current = path.join(t.dir, "current");
    await testLink(current, old);
    const guard = new UpdateGuard(t.dir, {
      clock: () => now,
      switcher: testLink,
    });
    await guard.tick();
    await writeJson(path.join(t.dir, "update-request.json"), {
      kind: "activate",
      version: "7.0.1",
    });
    await guard.tick();
    await writeJson(path.join(t.dir, "update-request.json"), {
      kind: "healthy",
      version: "wrong",
    });
    await guard.tick();
    assert.equal(guard.state.pendingVersion, "7.0.1");
    await writeJson(path.join(t.dir, "update-request.json"), {
      kind: "healthy",
      version: "7.0.1",
    });
    await guard.tick();
    now += 300000;
    await guard.tick();
    assert.equal(await realpath(current), next);
    assert.equal(guard.state.status, "healthy");
  } finally {
    await t.cleanup();
  }
});
