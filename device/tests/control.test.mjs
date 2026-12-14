import { test } from "node:test";
import { get } from "node:http";
import assert from "node:assert/strict";
import fs, { mkdir, writeFile, readFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { once } from "node:events";
import { temporary, config } from "./helpers.mjs";
import { rotationConfig, Rotation } from "../agent/rotation.mjs";
import { Wifi } from "../agent/wifi.mjs";
import { shouldProvision } from "../agent/provisioning.mjs";
import { createAgent } from "../agent/server.mjs";
for (const [degrees, matrix] of [
  [0, [1, 0, 0, 0, 1, 0]],
  [90, [0, -1, 1, 1, 0, 0]],
  [180, [-1, 0, 1, 0, -1, 1]],
  [270, [0, 1, 0, -1, 0, 1]],
])
  test(`rotation ${degrees} applies the matching output transform and touch matrix`, async () => {
    const t = await temporary();
    try {
      const commands = [],
        c = config(t.dir),
        r = new Rotation(c, async (...args) => {
          commands.push(args);
          return "";
        }),
        result = await r.apply(degrees);
      assert.deepEqual(result.touchMatrix, matrix);
      assert.equal(result.applied, true);
      assert.match(
        await readFile(path.join(c.labwcDir, "rc.xml"), "utf8"),
        new RegExp(matrix.join(" ")),
      );
      assert.deepEqual(
        commands.map((a) => a[0]),
        ["wlr-randr", "labwc"],
      );
      assert.deepEqual(rotationConfig(degrees).touchMatrix, matrix);
    } finally {
      await t.cleanup();
    }
  });
test("invalid rotation cannot become a shell command; unavailable compositor reports a required restart", async () => {
  assert.throws(() => rotationConfig("90;reboot"));
  const t = await temporary();
  try {
    const r = new Rotation(config(t.dir), async () => {
      throw new Error("No compositor");
    });
    const result = await r.apply(90);
    assert.equal(result.applied, false);
    assert.equal(result.rebootRequired, true);
  } finally {
    await t.cleanup();
  }
});
test("Wi-Fi password is supplied through a private file and never appears in argv", async () => {
  const t = await temporary();
  try {
    const calls = [],
      secret = "private-psk-123",
      wifi = new Wifi(config(t.dir), async (cmd, args) => {
        calls.push([cmd, args]);
        if (args.includes("passwd-file")) {
          const file = args.at(-1);
          assert.equal(
            (await readFile(file, "utf8")).trim(),
            "802-11-wireless-security.psk:" + secret,
          );
        }
        return "";
      });
    await wifi.connect("Network:with spaces", secret);
    assert.ok(!JSON.stringify(calls).includes(secret));
    assert.ok(calls.every((c) => c[0] === "nmcli"));
    await assert.rejects(() => wifi.connect("ok", "bad\npsk"));
  } finally {
    await t.cleanup();
  }
});
test("first boot provisions immediately and a paired device waits two minutes", () => {
  assert.equal(shouldProvision({ offlineSince: null, now: 0, paired: false }), false);
  assert.equal(shouldProvision({ offlineSince: 0, now: 0, paired: false }), true);
  assert.equal(shouldProvision({ offlineSince: 0, now: 119999, paired: true }), false);
  assert.equal(shouldProvision({ offlineSince: 0, now: 120000, paired: true }), true);
});
test("local HTTP API rejects missing token, foreign origin and DNS rebinding; reset requires elapsed hold", async (context) => {
  const t = await temporary();
  const serial = "00000000abcdef01";
  const readActualFile = readFile;
  const readHardware = context.mock.method(fs, "readFile", async (file, options) => {
    if (file === "/proc/device-tree/serial-number") return serial + "\0";
    return readActualFile(file, options);
  });
  syncBuiltinESMExports();
  let agent;
  try {
    const c = config(t.dir);
    await mkdir(c.frontendDir);
    await writeFile(
      path.join(c.frontendDir, "index.html"),
      "<title>Isolated cached build fixture</title>",
    );
    let clock = 100000;
    agent = await createAgent(c, {
      background: false,
      clock: () => clock,
      runner: async () => "",
      fetcher: async () => {
        throw new Error("offline");
      },
    });
    agent.server.listen(0, "127.0.0.1");
    await once(agent.server, "listening");
    c.port = agent.server.address().port;
    const base = "http://127.0.0.1:" + agent.server.address().port,
      headers = {
        Host: "localhost:8787",
        Authorization: "Bearer " + c.localToken,
        "Content-Type": "application/json",
      },
      request = (p, options = {}) =>
        fetch(base + p, {
          ...options,
          headers: { ...headers, ...options.headers },
        });
    assert.equal(
      (
        await fetch(base + "/local/status", {
          headers: { Host: "localhost:8787" },
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await request("/local/status", {
          headers: { Origin: "https://evil.example" },
        })
      ).status,
      403,
    );
    assert.equal(
      await new Promise((resolve, reject) => {
        const req = get(
          base + "/local/status",
          { headers: { ...headers, Host: "evil.example:8787" } },
          (res) => {
            res.resume();
            resolve(res.statusCode);
          },
        );
        req.on("error", reject);
      }),
      403,
    );
    assert.equal((await request("/local/status")).status, 200);
    for (const route of [
      "/local/wifi/scan",
      "/local/wifi/status",
      "/local/brightness",
    ])
      assert.equal((await request(route)).status, 200, route);
    const info = await request("/local/device-info");
    assert.equal(info.status, 200);
    assert.equal((await info.json()).serial, serial);
    assert.equal(
      (
        await request("/local/wifi/connect", {
          method: "POST",
          body: JSON.stringify({
            ssid: "Test network",
            password: "test-only-passphrase",
          }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await request(
          "/local/wifi/networks/00000000-0000-0000-0000-000000000001",
          { method: "DELETE" },
        )
      ).status,
      204,
    );
    assert.equal(
      (
        await request("/local/brightness", {
          method: "PUT",
          body: JSON.stringify({ brightness: 70 }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await request("/local/brightness", {
          method: "PUT",
          body: JSON.stringify({ brightness: 101 }),
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request("/local/rotation", {
          method: "PUT",
          body: JSON.stringify({ rotationDegrees: 90 }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await request("/local/update/install", {
          method: "POST",
          body: JSON.stringify({ releaseId: "unselected" }),
        })
      ).status,
      400,
    );
    const page = await fetch(base + "/ekraan", {
      headers: { Host: "localhost:8787" },
    });
    assert.match(page.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
    assert.equal((await request("/api/v1/auth/me")).status, 503);
    let challenge = await (
      await request("/local/factory-reset/challenge", {
        method: "POST",
        body: "{}",
      })
    ).json();
    assert.equal(
      (
        await request("/local/factory-reset", {
          method: "POST",
          body: JSON.stringify({
            challenge: challenge.challenge,
            heldMs: 99999,
          }),
        })
      ).status,
      400,
    );
    challenge = await (
      await request("/local/factory-reset/challenge", {
        method: "POST",
        body: "{}",
      })
    ).json();
    clock += 4000;
    assert.equal(
      (
        await request("/local/factory-reset", {
          method: "POST",
          body: JSON.stringify({
            challenge: challenge.challenge,
            heldMs: 4000,
          }),
        })
      ).status,
      202,
    );
    assert.equal(
      (
        await request("/local/factory-reset", {
          method: "POST",
          body: JSON.stringify({
            challenge: challenge.challenge,
            heldMs: 4000,
          }),
        })
      ).status,
      400,
    );
  } finally {
    readHardware.mock.restore();
    syncBuiltinESMExports();
    if (agent) await agent.close();
    await t.cleanup();
  }
});
