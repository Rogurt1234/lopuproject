import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createAgent } from "../agent/server.mjs";
import { Provisioning } from "../agent/provisioning.mjs";
import { Wifi } from "../agent/wifi.mjs";
import { recordBoot } from "../system/boot-tracker.mjs";
import { config, temporary } from "./helpers.mjs";

test("the power-cycle tracker counts distinct boots within 90 seconds", () => {
  const first = recordBoot(null, "boot-1", 100000);
  assert.equal(first.count, 1);
  assert.equal(recordBoot(first, "boot-1", 110000), first);
  const second = recordBoot(first, "boot-2", 140000);
  assert.equal(recordBoot(second, "boot-3", 190000).count, 3);
  assert.equal(recordBoot(second, "boot-3", 190001).count, 1);
  assert.equal(recordBoot(second, "boot-3", 99999).count, 1);
  assert.equal(recordBoot({ ...second, count: 0 }, "boot-3", 160000).count, 1);
});

test("a paired device recovers through the captive portal with its pairing and a fresh WPA password", async (t) => {
  let time = Date.parse("2026-12-08T17:00:00Z");
  let connectError = "WRONG_PASSWORD";
  const calls = [];
  const credentials = [];
  const provisioning = new Provisioning({ hotspotAddress: "127.0.0.1", hotspotPort: 0 }, {
    async scan() {
      calls.push("scan");
      return { available: true, networks: [
        { ssid: "Home", signal: 70, security: "WPA2" },
        { ssid: "Home", signal: 74, security: "WPA2" },
        { ssid: "Office", signal: 90, security: "WPA2 802.1X" },
      ] };
    },
    async connect(ssid, password, options) {
      assert.equal(ssid, "Home");
      assert.equal(password, "password-123");
      assert.deepEqual(options, { hidden: true, security: "wpa2-personal", verify: true });
      if (connectError) throw Object.assign(new Error(), { code: connectError });
    },
  }, {
    paired: true,
    clock: () => time,
    runner: async (_cmd, args, options) => {
      calls.push(args.at(-1));
      if (args.at(-1) === "start") credentials.push(options.input.trim());
      assert.ok(credentials.every((value) => !args.includes(value)));
      return JSON.stringify({ ssid: "Hommik-7A42" });
    },
  });
  t.after(() => provisioning.close());
  assert.equal(provisioning.snapshot.state, "first_boot");
  assert.equal(await provisioning.observeLink("ethernet", true), true);
  assert.equal(provisioning.snapshot.state, "claimed");
  await provisioning.observeLink("none", true);
  assert.deepEqual(calls, []);
  time += 120000;
  await provisioning.observeLink("none", true);
  assert.deepEqual(calls, ["scan", "start"]);
  const { hotspot } = provisioning.snapshot;
  assert.match(hotspot.wifiQr, /^WIFI:T:WPA;S:Hommik-7A42;P:[A-Za-z0-9_-]{24};;$/);
  const testPortal = (route, options) => fetch(new URL(route, provisioning.snapshot.hotspot.portalUrl), options);
  const captive = await testPortal("/generate_204", { redirect: "manual" });
  assert.equal(captive.status, 302);
  assert.equal(captive.headers.get("location"), hotspot.portalUrl + "/");
  await captive.body?.cancel();
  const landing = await testPortal("/");
  assert.match(await landing.text(), /src="\/portal\/app.js"/);
  const cached = await (await testPortal("/portal/networks")).json();
  assert.deepEqual(cached.networks, [
    { ssid: "Office", signal: 90, security: "unsupported" },
    { ssid: "Home", signal: 74, security: "wpa2-personal" },
  ]);
  const submit = (ssid, origin) => testPortal("/portal/connect", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) },
    body: JSON.stringify({ ssid, password: "password-123", hidden: true }),
  });
  const foreign = await submit("Home", "https://other.invalid");
  assert.equal(foreign.status, 403);
  await foreign.body?.cancel();
  const unsupported = await submit("Office");
  assert.equal((await unsupported.json()).error.code, "UNSUPPORTED_SECURITY");
  const rejected = await submit("Home");
  assert.equal(rejected.status, 202);
  assert.deepEqual(await rejected.json(), { state: "connecting" });
  await provisioning.work;
  assert.equal(provisioning.snapshot.error, "WRONG_PASSWORD");
  assert.equal(provisioning.snapshot.hotspot.wifiQr, hotspot.wifiQr);
  connectError = null;
  assert.equal((await submit("Home")).status, 202);
  await provisioning.work;
  assert.equal(provisioning.snapshot.state, "claimed");
  assert.equal(provisioning.snapshot.hotspot, null);
  assert.equal(provisioning.snapshot.network, "wifi");
  await provisioning.observeLink("none", true);
  time += 120000;
  await provisioning.observeLink("none", true);
  assert.notEqual(provisioning.snapshot.hotspot.wifiQr, hotspot.wifiQr);
  time += 20 * 60 * 1000;
  await provisioning.observeLink("none", true);
  assert.equal(provisioning.snapshot.hotspot, null);
  assert.equal(provisioning.server, null);
  await provisioning.observeLink("none", true);
  assert.equal(provisioning.server, null);
});

test("Wi-Fi verification rejects a captive redirect and missing DHCP, and removes failed profiles", async (t) => {
  const dir = await temporary();
  t.after(() => dir.cleanup());
  const calls = [];
  let address = "169.254.0.4/16";
  const wifi = new Wifi(config(dir.dir), async (_cmd, args) => {
    calls.push(args);
    if (args.includes("IP4.ADDRESS,IP6.ADDRESS")) return address;
    return "";
  }, async (_url, options) => {
    assert.equal(options.redirect, "error");
    return new Response(null, { status: 302 });
  });
  await assert.rejects(() => wifi.connect("Home", "password-123", { verify: true }), { code: "NO_DHCP" });
  address = "192.168.1.3/24";
  await assert.rejects(() => wifi.connect("Home", "password-123", {
    hidden: true, security: "wpa3-personal", verify: true,
  }), { code: "NO_INTERNET" });
  assert.equal(calls.filter((args) => args.includes("delete")).length, 2);
  assert.ok(calls.some((args) => args.includes("sae") && args.includes("802-11-wireless.hidden")));
  assert.ok(!JSON.stringify(calls).includes("password-123"));
});

test("the setup state and SSE require loopback authorization and send each state once", async (t) => {
  const dir = await temporary();
  const settings = { ...config(dir.dir), port: 0 };
  const agent = await createAgent(settings, { background: false });
  t.after(async () => {
    await agent.close();
    await dir.cleanup();
  });
  agent.server.listen(0, "127.0.0.1");
  await once(agent.server, "listening");
  settings.port = agent.server.address().port;
  const root = "http://127.0.0.1:" + settings.port;
  const denied = await fetch(root + "/local/setup/state");
  assert.equal(denied.status, 401);
  await denied.body?.cancel();
  const headers = { Authorization: "Bearer " + settings.localToken };
  const initial = await (await fetch(root + "/local/setup/state", { headers })).json();
  assert.equal(initial.state, "first_boot");
  const response = await fetch(root + "/local/setup/events", { headers });
  const stream = response.body.getReader();
  const firstFrame = Buffer.from((await stream.read()).value).toString();
  assert.match(firstFrame, /event: setup.state/);
  assert.match(firstFrame, /"state":"first_boot"/);
  await agent.provisioning.observeLink("ethernet", false);
  const secondFrame = Buffer.from((await stream.read()).value).toString();
  assert.match(secondFrame, /"state":"online_unclaimed"/);
  await stream.cancel();
});
