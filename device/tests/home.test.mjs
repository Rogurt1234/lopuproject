import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import {
  privateHomeAddress,
  lanDestination,
  digestHeader,
  executeLanHome,
} from "../agent/home-lan.mjs";
import { HomeBridge } from "../agent/home.mjs";
const command = (extra = {}) => ({
  id: "command-1",
  claimToken: "f1bd4ae1-dfc0-4112-9b6b-913decd9f3db",
  generation: 1,
  integrationId: "plug",
  kind: "shelly",
  operation: "refresh",
  url: "http://192.168.1.50/",
  secret: null,
  entityId: null,
  on: null,
  temperatureC: null,
  maxRuntimeSeconds: null,
  preferred: [],
  expiresAt: new Date(Date.now() + 120000).toISOString(),
  serverTime: new Date().toISOString(),
  ...extra,
});
test("LAN circuit cooldown is bounded and blocked polls do not extend it", async () => {
  const backend = new EventEmitter();
  backend.cache = { epoch: 1 };
  const state = { value: { paired: true, deviceId: "display", generation: 1 } };
  let now = 1000000,
    attempts = 0;
  backend.request = async (path) =>
    path.endsWith("/claim")
      ? { status: 200, body: { commands: [command()] } }
      : { status: 204 };
  const bridge = new HomeBridge(backend, state, async () => "", {
    clock: () => now,
    execute: async () => {
      attempts++;
      if (attempts <= 3) throw new Error("offline");
      return { kind: "shelly", status: { "switch:0": { output: false } } };
    },
  });
  for (let i = 0; i < 3; i++) await bridge.tick();
  assert.equal(attempts, 3);
  now += 20000;
  await bridge.tick();
  assert.equal(attempts, 3);
  now += 11000;
  await bridge.tick();
  assert.equal(attempts, 4);
  assert.equal(bridge.circuits.size, 0);
  assert.equal(backend.listenerCount("unpaired"), 0);
  bridge.stop();
});
test("LAN destinations pin only RFC1918/ULA and reject rebinding, metadata, loopback and unsupported ports", async () => {
  for (const address of ["10.0.0.1", "172.31.0.1", "192.168.1.2", "fd12::1"])
    assert.equal(privateHomeAddress(address), true, address);
  for (const address of [
    "127.0.0.1",
    "169.254.169.254",
    "8.8.8.8",
    "172.32.0.1",
    "::1",
    "fe80::1",
    "::ffff:192.168.1.1",
  ])
    assert.equal(privateHomeAddress(address), false, address);
  assert.equal(
    (
      await lanDestination(
        "http://ha.local:8123/",
        "homeassistant",
        async () => [{ address: "192.168.1.2", family: 4 }],
      )
    ).address.address,
    "192.168.1.2",
  );
  await assert.rejects(
    lanDestination("http://ha.local:8123/", "homeassistant", async () => [
      { address: "192.168.1.2", family: 4 },
      { address: "8.8.8.8", family: 4 },
    ]),
  );
  for (const url of [
    "http://127.0.0.1/",
    "http://169.254.169.254/",
    "http://192.168.1.2:22/",
    "http://a:b@192.168.1.2/",
    "http://192.168.1.2/?url=x",
    "http://192.168.1.2/#x",
    "file:///etc/passwd",
    "http://192.168.1.2/rpc/",
  ])
    await assert.rejects(lanDestination(url, "shelly"), url);
});
test("Shelly HTTP digest uses SHA256 of the actual method and URI for both nonce formats", () => {
  const sha = (x) => createHash("sha256").update(x).digest("hex");
  for (const nonce of ["12345", "bGVnYWN5LW5vbmNl=="]) {
    const header = digestHeader(
      `Digest realm="shellyplus1pm-abc", nonce="${nonce}", algorithm=SHA-256, qop="auth"`,
      "private",
      "POST",
      "/rpc",
      "abcdef",
    );
    const expected = sha(
      [
        sha("admin:shellyplus1pm-abc:private"),
        nonce,
        "00000001",
        "abcdef",
        "auth",
        sha("POST:/rpc"),
      ].join(":"),
    );
    assert.ok(header.includes('response="' + expected + '"'));
    assert.ok(!header.includes("private"));
  }
  assert.throws(() =>
    digestHeader('Basic realm="shelly"', "private", "POST", "/rpc"),
  );
  assert.throws(() =>
    digestHeader(
      'Digest realm="s", nonce="n", algorithm=MD5, qop="auth"',
      "private",
      "POST",
      "/rpc",
    ),
  );
});
test("Shelly controls are absolute, authenticated and bounded to the original expiry", async () => {
  let output = false;
  const calls = [];
  const requester = async (_destination, path, options) => {
    calls.push({ path, ...options });
    if (path === "rpc" && !options.headers.Authorization)
      return {
        status: 401,
        headers: {
          "www-authenticate":
            'Digest realm="shelly", nonce="12345", algorithm=SHA-256, qop="auth"',
        },
        data: null,
      };
    if (path === "rpc") {
      output = options.body.params.on;
      assert.ok(
        options.body.params.toggle_after <= 120 &&
          options.body.params.toggle_after > 0,
      );
      return { status: 200, data: { id: 1, result: { was_on: false } } };
    }
    return {
      status: 200,
      data: { "switch:0": { output, apower: 1000, aenergy: { total: 5000 } } },
    };
  };
  const result = await executeLanHome(
    command({
      operation: "switch",
      entityId: "switch:0",
      on: true,
      secret: "password",
      maxRuntimeSeconds: 120,
    }),
    { requester },
  );
  assert.equal(result.status["switch:0"].output, true);
  assert.ok(calls[1].headers.Authorization.startsWith("Digest "));
  assert.equal(calls[0].body.method, "Switch.Set");
  const count = calls.length;
  await assert.rejects(
    executeLanHome(
      command({
        operation: "switch",
        entityId: "switch:0",
        on: true,
        maxRuntimeSeconds: 120,
        expiresAt: new Date(Date.now() - 10000).toISOString(),
      }),
      { requester },
    ),
    { code: "HOME_ACTION_EXPIRED" },
  );
  assert.equal(calls.length, count);
});
test("Shelly acknowledgements never substitute for observed output", async () => {
  await assert.rejects(
    executeLanHome(
      command({
        operation: "switch",
        entityId: "switch:0",
        on: true,
        maxRuntimeSeconds: 120,
      }),
      {
        requester: async (_destination, path) => ({
          status: 200,
          data:
            path === "rpc" ? { result: {} } : { "switch:0": { output: false } },
        }),
      },
    ),
    { code: "HOME_STATE_UNCONFIRMED" },
  );
});
test("claim network time reduces the device timer even when the Pi clock differs", async () => {
  let seconds = null;
  const requester = async (_d, path, options) => {
    if (path === "rpc") {
      seconds = options.body.params.toggle_after;
      return { status: 200, data: { result: {} } };
    }
    return { status: 200, data: { "switch:0": { output: true } } };
  };
  const c = command({
    operation: "switch",
    entityId: "switch:0",
    on: true,
    maxRuntimeSeconds: 120,
    serverTime: "2030-01-01T10:00:00Z",
    expiresAt: "2030-01-01T10:02:00Z",
  });
  await executeLanHome(c, { requester, elapsedSinceClaimMs: () => 11000 });
  assert.equal(seconds, 109);
});
test("HA bridge reads states, preserves preferred sensors and never forwards arbitrary attributes", async () => {
  const states = Array.from({ length: 110 }, (_, i) => ({
    entity_id: "sensor.room_" + i,
    state: "20",
    attributes: {
      unit_of_measurement: "°C",
      secret: "must-not-leak",
      friendly_name: "Room",
    },
  }));
  const requester = async (_d, path) => ({
    status: 200,
    data:
      path === "api/states"
        ? states
        : path === "api/config"
          ? { unit_system: { temperature: "°C" } }
          : [{ domain: "script", services: {} }],
  });
  const result = await executeLanHome(
    command({
      kind: "homeassistant",
      url: "http://192.168.1.2:8123/",
      secret: "a-long-lived-token",
      preferred: ["sensor.room_109"],
    }),
    { requester },
  );
  assert.equal(result.states.length, 100);
  assert.equal(result.states[0].entity_id, "sensor.room_109");
  assert.equal(result.truncated, true);
  assert.equal(result.automationReady, false);
  assert.equal(result.states[0].attributes.secret, undefined);
});
test("HA automatic ON requires local helpers and thermostat control validates native bounds", async () => {
  const requester = async (_d, path) => ({
    status: 200,
    data:
      path === "api/states"
        ? [
            { entity_id: "switch.boiler", state: "off", attributes: {} },
            {
              entity_id: "climate.office",
              state: "heat",
              attributes: {
                min_temp: 50,
                max_temp: 86,
                temperature_unit: "°F",
              },
            },
          ]
        : path === "api/config"
          ? { unit_system: { temperature: "°F" } }
          : [{ domain: "script", services: {} }],
  });
  const ha = command({
    kind: "homeassistant",
    url: "http://192.168.1.2:8123/",
    secret: "a-long-lived-token",
    operation: "switch",
    entityId: "switch.boiler",
    on: true,
    maxRuntimeSeconds: 120,
  });
  await assert.rejects(executeLanHome(ha, { requester }), {
    code: "HOME_FAILSAFE_REQUIRED",
  });
  await assert.rejects(
    executeLanHome(
      {
        ...ha,
        operation: "temperature",
        entityId: "climate.office",
        temperatureC: 5,
      },
      { requester },
    ),
    { code: "HOME_TEMPERATURE_RANGE" },
  );
});
test("mDNS discovery is bounded and ignores public or loopback advertisements", async () => {
  const raw = [
    '=;eth0;IPv4;Shelly Plus;_shelly._tcp;local;shelly.local;192.168.1.2;80;"gen=2" "app=Plus1PM"',
    '=;eth0;IPv4;Evil;_shelly._tcp;local;evil.local;127.0.0.1;80;"gen=2"',
    '=;eth0;IPv4;Public;_shelly._tcp;local;public.local;8.8.8.8;80;"gen=2"',
  ].join("\n");
  const result = await executeLanHome(
    command({ kind: "discover", operation: "discover" }),
    {
      runner: async (cmd, args, options) => {
        assert.equal(cmd, "avahi-browse");
        assert.ok(args.includes("_shelly._tcp"));
        assert.equal(options.timeoutMs, 15000);
        return raw;
      },
    },
  );
  assert.equal(result.devices.length, 1);
  assert.equal(result.devices[0].url, "http://192.168.1.2/");
});
test("bridge results are retried without retaining credentials and never restored after ownership changes", async () => {
  const backend = new EventEmitter();
  backend.cache = { epoch: 1 };
  const state = { value: { paired: true, deviceId: "display", generation: 1 } };
  let secretSeen = false,
    resultPosts = 0;
  backend.request = async (path) => {
    if (path.endsWith("/claim"))
      return {
        status: 200,
        body: { commands: [command({ secret: "private" })] },
      };
    resultPosts++;
    return { status: resultPosts === 1 ? 503 : 204 };
  };
  const bridge = new HomeBridge(backend, state, async () => "", {
    execute: async (cmd) => {
      secretSeen = cmd.secret === "private";
      return { kind: "shelly", status: { "switch:0": { output: false } } };
    },
  });
  await bridge.tick();
  assert.equal(secretSeen, true);
  assert.ok(bridge.pending);
  assert.ok(!JSON.stringify(bridge.pending).includes("private"));
  await bridge.tick();
  assert.equal(bridge.pending, null);
  assert.equal(resultPosts, 2);
  bridge.pending = { epoch: 1, id: "old", body: {} };
  backend.cache.epoch = 2;
  await bridge.tick();
  assert.equal(bridge.pending, null);
  assert.equal(resultPosts, 2);
  bridge.stop();
  await bridge.tick();
  assert.equal(resultPosts, 2);
});
