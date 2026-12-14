import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import path from "node:path";
import { OperationalLog, Diagnostics } from "../agent/diagnostics.mjs";
import { Backend } from "../agent/backend.mjs";
import { StateStore } from "../agent/storage.mjs";
import { temporary, config } from "./helpers.mjs";

test("operational logs are bounded, cloned and restricted to structured events", () => {
  let time = 0;
  const ring = new OperationalLog(() => time++);
  for (let count = 0; count < 205; count++)
    ring.record("agent", "agent.started");
  assert.equal(ring.snapshot().length, 200);
  assert.equal(ring.snapshot()[0].at, new Date(5).toISOString());
  ring.snapshot()[0].event = "private text";
  assert.equal(ring.snapshot()[0].event, "agent.started");
  assert.throws(() => ring.record("agent", "private calendar title"));
  assert.throws(() =>
    ring.record("agent", "agent.started", "https://secret.example"),
  );
  ring.clear();
  assert.deepEqual(ring.snapshot(), []);
});

function harness(clock = () => 100000) {
  const backend = new EventEmitter(),
    state = { value: { paired: true, deviceId: "display", generation: 1 } };
  backend.operations = new OperationalLog(clock);
  const reporter = new Diagnostics(backend, state, clock);
  const pending = {
    id: "request",
    deviceId: "display",
    generation: 1,
    status: "pending",
    expiresAt: new Date(clock() + 60000).toISOString(),
  };
  return { backend, state, reporter, pending };
}
test("diagnostics use only current unexpired requests and retry the identical snapshot after a failed upload", async () => {
  const { backend, reporter, pending } = harness();
  const uploaded = [];
  let fail = true;
  backend.json = async (route, options) => {
    if (!options)
      return {
        requests: [
          pending,
          { ...pending, id: "foreign", generation: 2 },
          { ...pending, id: "expired", expiresAt: new Date(0).toISOString() },
        ],
      };
    uploaded.push(JSON.stringify(options.body));
    if (fail) {
      fail = false;
      throw Object.assign(new Error("Offline"), { status: 503 });
    }
    return { accepted: true };
  };
  await assert.rejects(() => reporter.poll());
  backend.operations.record("backend", "backend.online");
  await reporter.poll();
  assert.equal(uploaded.length, 2);
  assert.equal(uploaded[0], uploaded[1]);
  assert.equal(reporter.results.size, 0);
  const result = JSON.parse(uploaded[0]);
  assert.deepEqual(Object.keys(result.records[0]).sort(), [
    "at",
    "code",
    "component",
    "event",
    "level",
  ]);
});
test("a generation change during polling cannot upload the former owner's operational records", async () => {
  const { backend, state, reporter, pending } = harness();
  let uploads = 0;
  backend.json = async (_route, options) => {
    if (options) {
      uploads++;
      return { accepted: true };
    }
    state.value.generation = 2;
    return { requests: [pending] };
  };
  await reporter.poll();
  assert.equal(uploads, 0);
  assert.equal(reporter.results.size, 0);
});
test("disabled accounts purge private data without losing device credentials and recover after re-enablement", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      paired: true,
      generation: 1,
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    let disabled = true,
      unpaired = false;
    const backend = new Backend(config(temp.dir), state, {
      fetcher: async () =>
        new Response(
          JSON.stringify(
            disabled
              ? { error: { code: "ACCOUNT_DISABLED", message: "Disabled" } }
              : { device: { paired: true }, generation: 1 },
          ),
          {
            status: disabled ? 403 : 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
    });
    backend.on("unpaired", () => {
      unpaired = true;
    });
    await backend.cache.put(
      "/private",
      { private: "secret" },
      {},
      new Date().toISOString(),
    );
    assert.equal(
      (await backend.request("/api/v1/devices/display/status")).status,
      403,
    );
    assert.equal(await backend.cache.get("/private"), null);
    assert.equal(state.value.deviceToken, "b".repeat(64));
    assert.equal(unpaired, false);
    disabled = false;
    assert.equal(
      (await backend.request("/api/v1/devices/display/status")).status,
      200,
    );
    assert.equal(state.value.paired, true);
  } finally {
    await temp.cleanup();
  }
});
test("consent endpoints never use cached requests and an expired consent does not unpair the screen", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      paired: true,
      generation: 1,
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    let mode = "online";
    const backend = new Backend(config(temp.dir), state, {
      fetcher: async () => {
        if (mode === "offline") throw new Error("Offline");
        return new Response(
          JSON.stringify(
            mode === "expired"
              ? {
                  error: {
                    code: "DIAGNOSTIC_CONSENT_EXPIRED",
                    message: "Expired",
                  },
                }
              : { requests: [] },
          ),
          {
            status: mode === "expired" ? 403 : 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      },
    });
    const route = "/api/v1/devices/display/log-requests";
    await backend.request(route);
    assert.equal(await backend.cache.get(route), null);
    await backend.cache.put(
      route,
      { requests: [{ id: "stale-consent" }] },
      {},
      new Date().toISOString(),
    );
    mode = "offline";
    await assert.rejects(() => backend.request(route));
    mode = "expired";
    assert.equal(
      (await backend.request(route, { method: "POST", body: {} })).status,
      403,
    );
    assert.equal(state.value.paired, true);
  } finally {
    await temp.cleanup();
  }
});
test("local replay checks broadcasts online and filters cancellation, expiry and generations", async () => {
  const temp = await temporary();
  try {
    let online = true;
    const state = {
      value: { paired: true, deviceId: "display", generation: 1 },
      async update(patch) {
        Object.assign(this.value, patch);
      },
    };
    const backend = new Backend(config(temp.dir), state, {
      clock: () => 100000,
      fetcher: async () => {
        if (!online) throw new Error("Offline");
        return new Response(
          JSON.stringify({ broadcasts: [{ id: "active" }] }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    });
    const frame = (id, name, generation = 1, expires = 200000) => ({
      id: String(id),
      event: "device.broadcast",
      data: {
        deviceId: "display",
        generation,
        broadcast: { id: name, expiresAt: new Date(expires).toISOString() },
      },
    });
    backend.frames = [
      { id: "1", event: "electricity.published", data: {} },
      frame(2, "active"),
      frame(3, "cancelled"),
      frame(4, "expired", 1, 0),
      frame(5, "other-owner", 2),
    ];
    assert.deepEqual(
      (await backend.replayFrames(0)).map((row) => row.id),
      ["1", "2"],
    );
    online = false;
    assert.deepEqual(
      (await backend.replayFrames(0)).map((row) => row.id),
      ["1"],
    );
  } finally {
    await temp.cleanup();
  }
});
test("an intentional feature disable stays online and cannot fall back to a cached private response", async () => {
  const temp = await temporary();
  try {
    const state = await StateStore.open(path.join(temp.dir, "state.json"));
    await state.update({
      deviceId: "display",
      deviceToken: "b".repeat(64),
      paired: true,
      generation: 1,
      ownerLeaseExpiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    const backend = new Backend(config(temp.dir), state, {
      fetcher: async () =>
        new Response(
          JSON.stringify({
            error: { code: "FEATURE_DISABLED", message: "Disabled" },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
    });
    await backend.cache.put(
      "/api/v1/devices/display/feed",
      { private: "old scenes" },
      {},
      new Date().toISOString(),
    );
    const result = await backend.request("/api/v1/devices/display/feed");
    assert.equal(result.status, 503);
    assert.equal(result.offline, false);
    assert.equal(backend.online, true);
    assert.equal(state.value.paired, true);
    assert.equal(result.body.error.code, "FEATURE_DISABLED");
  } finally {
    await temp.cleanup();
  }
});
