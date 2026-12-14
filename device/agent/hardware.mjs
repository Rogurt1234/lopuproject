import { readdir, readFile, writeFile, statfs } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { run } from "./commands.mjs";
export class Brightness {
  constructor(runner = run, root = "/sys/class/backlight") {
    this.run = runner;
    this.root = root;
    this.software = 80;
  }
  async device() {
    for (const name of (await readdir(this.root).catch(() => [])).sort()) {
      const dir = path.join(this.root, name);
      try {
        const max = Number(
            await readFile(path.join(dir, "max_brightness"), "utf8"),
          ),
          raw = Number(await readFile(path.join(dir, "brightness"), "utf8"));
        if (max > 0 && Number.isFinite(raw)) return { dir, max, raw };
      } catch {}
    }
    return null;
  }
  async get() {
    const d = await this.device();
    if (d)
      return {
        brightness: Math.round((d.raw / d.max) * 100),
        backend: "dsi",
        supported: true,
      };
    try {
      const raw = await this.run(
          "ddcutil",
          ["--terse", "--display", "1", "getvcp", "10"],
          { timeoutMs: 2000 },
        ),
        match = /VCP\s+10\s+C\s+(\d+)\s+(\d+)/.exec(raw);
      if (match && Number(match[2]) > 0)
        return {
          brightness: Math.round((Number(match[1]) / Number(match[2])) * 100),
          backend: "ddc",
          supported: true,
        };
    } catch {}
    return { brightness: this.software, backend: "software", supported: false };
  }
  async set(brightness) {
    if (!Number.isInteger(brightness) || brightness < 0 || brightness > 100)
      throw Object.assign(new Error("Brightness must be 0–100"), {
        status: 400,
      });
    const d = await this.device();
    if (d)
      try {
        await writeFile(
          path.join(d.dir, "brightness"),
          String(Math.round((brightness * d.max) / 100)),
        );
        return { brightness, backend: "dsi", supported: true };
      } catch {}
    try {
      await this.run(
        "ddcutil",
        ["--display", "1", "setvcp", "10", String(brightness)],
        { timeoutMs: 2000 },
      );
      return { brightness, backend: "ddc", supported: true };
    } catch {}
    this.software = brightness;
    return { brightness, backend: "software", supported: false };
  }
}
export async function deviceInfo(config, runner = run) {
  const read = async (file) => {
      try {
        return (await readFile(file, "utf8")).replace(/\0/g, "").trim();
      } catch {
        return null;
      }
    },
    serial =
      (await read("/proc/device-tree/serial-number")) ??
      /Serial\s*:\s*([a-f0-9]+)/i.exec(
        (await read("/proc/cpuinfo")) ?? "",
      )?.[1] ??
      null;
  if (!serial && process.platform === "linux")
    throw new Error("Cannot read hardware serial");
  const version = await read("/etc/os-release"),
    network = Object.values(os.networkInterfaces())
      .flat()
      .find((n) => n && n.family === "IPv4" && !n.internal),
    temp = Number(await read("/sys/class/thermal/thermal_zone0/temp")) / 1000;
  return {
    serial: serial ?? "development-" + os.hostname(),
    agentVersion: config.agentVersion,
    appVersion: config.agentVersion,
    osVersion:
      /PRETTY_NAME="([^"]+)"/.exec(version ?? "")?.[1] ??
      os.platform() + " " + os.release(),
    ip: network?.address ?? null,
    uptimeSec: os.uptime(),
    cpuTempC: temp > 0 && temp < 150 ? temp : null,
    screen: null,
    touchAvailable: await runner("libinput", ["list-devices"]).then(
      (text) => /Capabilities:\s+[^\n]*\btouch\b/.test(text),
      () => false,
    ),
  };
}
export async function heartbeatHealth(config, state, runner = run) {
  const info = await deviceInfo(config, runner),
    disk = await statfs(config.dataDir).catch(() => null),
    signal = await runner("iw", ["dev", config.wifiInterface, "link"]).then(
      (text) => Number(/signal:\s*(-?\d+)/.exec(text)?.[1]),
      () => NaN,
    );
  return {
    appVersion: state.appVersion ?? info.appVersion,
    agentVersion: config.agentVersion,
    osVersion: info.osVersion,
    uptimeSec: info.uptimeSec,
    cpuTempC: info.cpuTempC,
    freeDiskBytes: disk ? Number(disk.bavail) * Number(disk.bsize) : null,
    wifiSignalDbm: Number.isFinite(signal) ? signal : null,
    currentScene: state.currentScene ?? null,
    lastError: state.lastError ?? null,
  };
}
