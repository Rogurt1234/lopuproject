import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
  symlink,
  unlink,
} from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
const root = path.resolve(tmpdir());
export async function temporary() {
  const dir = await mkdtemp(path.join(root, "hommik-device-test-"));
  return {
    dir,
    async cleanup() {
      if (!path.resolve(dir).startsWith(path.join(root, "hommik-device-test-")))
        throw new Error("Unsafe test cleanup");
      await rm(dir, { recursive: true, force: true });
    },
  };
}
export function config(dir) {
  return {
    dataDir: dir,
    backendUrl: "https://backend.example",
    port: 8787,
    host: "127.0.0.1",
    localToken: "a".repeat(64),
    frontendDir: path.join(dir, "frontend"),
    releaseRoot: path.join(dir, "releases"),
    currentLink: path.join(dir, "current"),
    updateHosts: ["updates.example"],
    allowInsecureLoopback: false,
    wifiInterface: "wlan0",
    hotspotInterface: "hommik-ap",
    hotspotAddress: "192.168.88.1",
    displayOutput: "DSI-1",
    touchDevice: "",
    labwcDir: path.join(dir, "labwc"),
    timezone: "Europe/Tallinn",
    agentVersion: "7.0.0",
    setupSecretFile: path.join(dir, "setup-secret"),
  };
}
export function tarBundle(version = "7.0.1", extra = []) {
  const files = [
      ["bundle.json", JSON.stringify({ version, format: 1 }), "0"],
      ["agent/server.mjs", 'export const version="' + version + '";', "0"],
      ["frontend/index.html", "<title>Isolated frontend fixture</title>", "0"],
      ...extra,
    ],
    chunks = [];
  for (const [name, content, type = "0"] of files) {
    const body = Buffer.from(content),
      h = Buffer.alloc(512),
      oct = (start, length, value) =>
        h.write(
          value.toString(8).padStart(length - 1, "0") + "\0",
          start,
          length,
        );
    h.write(name, 0, 100);
    oct(100, 8, 0o644);
    oct(108, 8, 0);
    oct(116, 8, 0);
    oct(124, 12, body.length);
    oct(136, 12, 0);
    h.fill(32, 148, 156);
    h.write(type, 156);
    h.write("ustar\0", 257);
    h.write("00", 263);
    h.write(
      [...h]
        .reduce((a, b) => a + b, 0)
        .toString(8)
        .padStart(6, "0") + "\0 ",
      148,
      8,
    );
    chunks.push(h, body, Buffer.alloc((512 - (body.length % 512)) % 512));
  }
  chunks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(chunks));
}
export async function release(dir, version) {
  const target = path.join(dir, "releases", version);
  await mkdir(target, { recursive: true });
  await writeFile(
    path.join(target, "bundle.json"),
    JSON.stringify({ version }),
  );
  return target;
}
export async function testLink(current, target) {
  await unlink(current).catch((e) => {
    if (e.code !== "ENOENT") throw e;
  });
  await symlink(
    target,
    current,
    process.platform === "win32" ? "junction" : "dir",
  );
}
