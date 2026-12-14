#!/usr/bin/node
import { execFile } from "node:child_process";
import { readFile, mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { promisify } from "node:util";

const exec = promisify(execFile);
const action = process.argv[2];
const iface = "hommik-ap";
const name = "hommik-provision";
if (process.getuid() !== 0 || !["start", "stop"].includes(action))
  throw new Error("Invalid hotspot capability");
const run = (bin, args) => exec(bin, args, {
  timeout: 15000,
  maxBuffer: 65536,
  env: { ...process.env, LC_ALL: "C" },
});

async function stop() {
  await run("nmcli", ["connection", "delete", "id", name]).catch(() => {});
  await run("iw", ["dev", iface, "del"]).catch(() => {});
  await run("nft", ["delete", "table", "inet", "hommik_provision"]).catch(() => {});
}

async function isolate() {
  const rules = `table inet hommik_provision {
    chain input { type filter hook input priority -5; policy accept;
      iifname "${iface}" udp dport { 53, 67, 68 } accept;
      iifname "${iface}" tcp dport { 53, 8080 } accept;
      iifname "${iface}" drop;
    }
    chain forward { type filter hook forward priority -5; policy accept;
      iifname "${iface}" drop;
      oifname "${iface}" drop;
    }
    chain captive { type nat hook prerouting priority dstnat;
      iifname "${iface}" tcp dport 80 redirect to :8080;
    }
  }`;
  await new Promise((resolve, reject) => {
    const child = execFile("nft", ["-f", "-"], { timeout: 5000 }, (error) => {
      if (error) reject(new Error("Cannot isolate setup hotspot"));
      else resolve();
    });
    child.stdin.on("error", reject);
    child.stdin.end(rules + "\n");
  });
}

async function start() {
  let input = "";
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 44) throw new Error("Invalid hotspot credential");
  }
  if (!/^[A-Za-z0-9_-]{20,43}\n$/.test(input))
    throw new Error("Invalid hotspot credential");
  const config = JSON.parse(await readFile("/var/lib/hommik/config.json", "utf8"));
  const station = config.wifiInterface ?? "wlan0";
  if (!/^wl[-A-Za-z0-9_]{1,13}$/.test(station) || station === iface)
    throw new Error("Invalid Wi-Fi station interface");
  const serial = (await readFile("/proc/device-tree/serial-number", "utf8"))
    .replace(/\0/g, "").trim();
  if (!/^[a-f0-9]{4,}$/i.test(serial)) throw new Error("Invalid device serial");
  const ssid = "Hommik-" + serial.slice(-4).toUpperCase();
  await stop();
  try {
    await isolate();
    await run("iw", ["dev", station, "interface", "add", iface, "type", "__ap"]);
    await run("nmcli", [
      "connection", "add", "save", "no", "type", "wifi", "ifname", iface,
      "con-name", name, "ssid", ssid, "802-11-wireless.mode", "ap",
      "wifi-sec.key-mgmt", "wpa-psk", "wifi-sec.proto", "rsn", "wifi-sec.psk-flags", "2",
      "ipv4.method", "shared", "ipv4.addresses", "192.168.88.1/24",
      "ipv6.method", "disabled", "connection.autoconnect", "no",
    ]);
    const dir = await mkdtemp("/var/lib/hommik/network-profiles/.hotspot-");
    const file = dir + "/secret";
    try {
      await writeFile(file, "802-11-wireless-security.psk:" + input, { mode: 0o600, flag: "wx" });
      await run("nmcli", ["--wait", "12", "connection", "up", "id", name, "passwd-file", file]);
    } finally {
      await unlink(file).catch(() => {});
      await rmdir(dir).catch(() => {});
    }
    process.stdout.write(JSON.stringify({ ssid }) + "\n");
  } catch {
    await stop();
    throw new Error("Could not start the setup hotspot");
  }
}

if (action === "start") await start();
else await stop();
