import {
  mkdir,
  readFile,
  open,
  rename,
  symlink,
  realpath,
  lstat,
  unlink,
} from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
const validVersion = (v) =>
  typeof v === "string" && /^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/.test(v);
async function json(file, fallback = null) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return fallback;
    throw e;
  }
}
async function atomicJson(file, value, mode = 0o600) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + "." + randomBytes(8).toString("hex") + ".tmp";
  const handle = await open(temp, "wx", mode);
  try {
    await handle.writeFile(JSON.stringify(value) + "\n");
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temp, file);
  await syncDirectory(path.dirname(file));
}
async function syncDirectory(directory) {
  if (process.platform === "win32") return;
  const handle = await open(directory, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}
export async function switchLink(current, target) {
  const temp = current + ".next";
  await unlink(temp).catch((e) => {
    if (e.code !== "ENOENT") throw e;
  });
  await symlink(
    target,
    temp,
    process.platform === "win32" ? "junction" : "dir",
  );
  await rename(temp, current);
  await syncDirectory(path.dirname(current));
}
export class UpdateGuard {
  constructor(
    dataDir,
    { clock = Date.now, restart = async () => {}, switcher = switchLink } = {},
  ) {
    this.dataDir = path.resolve(dataDir);
    this.root = path.join(this.dataDir, "guard");
    this.releaseRoot = path.join(this.dataDir, "releases");
    this.current = path.join(this.dataDir, "current");
    this.clock = clock;
    this.restart = restart;
    this.switcher = switcher;
    this.state = null;
  }
  async release(version) {
    if (!validVersion(version)) throw new Error("Invalid supervisor release");
    const target = path.resolve(this.releaseRoot, version),
      info = await lstat(target);
    if (
      !info.isDirectory() ||
      info.isSymbolicLink() ||
      (await realpath(target)) !== target
    )
      throw new Error("Release must be a real versioned directory");
    const manifest = await json(path.join(target, "bundle.json"));
    if (manifest?.version !== version)
      throw new Error("Invalid release manifest");
    return target;
  }
  async save() {
    await atomicJson(path.join(this.root, "state.json"), this.state);
    await atomicJson(
      path.join(this.dataDir, "update-status.json"),
      {
        version: this.state.healthyVersion,
        pendingVersion: this.state.pendingVersion ?? null,
        deadline: this.state.deadline
          ? new Date(this.state.deadline).toISOString()
          : null,
        status: this.state.status,
      },
      0o644,
    );
  }
  async tick() {
    if (!this.state) {
      this.state = await json(path.join(this.root, "state.json"));
      if (!this.state) {
        const current = await realpath(this.current),
          version = path.basename(current);
        await this.release(version);
        this.state = {
          healthyVersion: version,
          pendingVersion: null,
          status: "healthy",
        };
        await this.save();
      }
    }
    const requestFile = path.join(this.dataDir, "update-request.json"),
      request = await json(requestFile);
    if (request) {
      await unlink(requestFile);
      if (
        request.kind === "activate" &&
        !this.state.pendingVersion &&
        validVersion(request.version) &&
        request.version !== this.state.healthyVersion
      ) {
        const target = await this.release(request.version);
        await this.release(this.state.healthyVersion);
        this.state = {
          ...this.state,
          pendingVersion: request.version,
          deadline: this.clock() + 120000,
          status: "testing",
        };
        await this.save();
        await this.switcher(this.current, target);
        await this.restart();
      } else if (
        request.kind === "healthy" &&
        request.version === this.state.pendingVersion &&
        this.clock() < this.state.deadline
      ) {
        const expected = await this.release(request.version);
        if ((await realpath(this.current)) === expected) {
          this.state = {
            healthyVersion: request.version,
            pendingVersion: null,
            status: "healthy",
          };
          await this.save();
        }
      }
    }
    if (this.state.pendingVersion && this.clock() >= this.state.deadline) {
      const target = await this.release(this.state.healthyVersion);
      await this.switcher(this.current, target);
      this.state = {
        healthyVersion: this.state.healthyVersion,
        pendingVersion: null,
        status: "rolled-back",
      };
      await this.save();
      await this.restart();
    }
    return this.state;
  }
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const dataDir = process.env.HOMMIK_DATA_DIR ?? "/var/lib/hommik",
    uid = process.env.HOMMIK_KIOSK_UID;
  if (!/^\d+$/.test(uid ?? "")) throw new Error("Set HOMMIK_KIOSK_UID");
  const restart = () =>
      new Promise((resolve, reject) => {
        const child = spawn(
          "/usr/sbin/runuser",
          [
            "-u",
            "hommik",
            "--",
            "/usr/bin/env",
            `XDG_RUNTIME_DIR=/run/user/${uid}`,
            `DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/${uid}/bus`,
            "/usr/bin/systemctl",
            "--user",
            "restart",
            "hommik-agent.service",
            "hommik-browser.service",
          ],
          { stdio: "ignore" },
        );
        child.on("error", reject);
        child.on("exit", (code) =>
          code === 0
            ? resolve()
            : reject(new Error("Could not restart device services")),
        );
      }),
    guard = new UpdateGuard(dataDir, { restart });
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      await guard.tick();
    } catch {
      process.stderr.write("Hommik update supervisor check failed\n");
    } finally {
      busy = false;
    }
  };
  await tick();
  setInterval(() => void tick(), 1000);
}
