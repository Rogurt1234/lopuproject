import {
  readFile,
  mkdir,
  writeFile,
  lstat,
  symlink,
  realpath,
} from "node:fs/promises";
import path from "node:path";
import { archiveEntries } from "../agent/ota.mjs";
import { readJson, writeJson } from "../agent/storage.mjs";
const [bundle, dataDir, backendUrl] = process.argv.slice(2),
  entries = archiveEntries(await readFile(bundle)),
  manifest = JSON.parse(entries.find((e) => e.name === "bundle.json").data),
  url = new URL(backendUrl);
if (
  url.protocol !== "https:" ||
  url.username ||
  url.password ||
  !/^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/.test(manifest.version)
)
  throw new Error("Invalid production backend/bundle");
const target = path.resolve(dataDir, "releases", manifest.version);
if (
  !(await lstat(target).then(
    () => true,
    () => false,
  ))
) {
  await mkdir(target, { recursive: true });
  for (const entry of entries) {
    const file = path.resolve(target, entry.name);
    if (!file.startsWith(target + path.sep))
      throw new Error("Unsafe bundle file");
    if (entry.directory) await mkdir(file, { recursive: true });
    else {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, entry.data, { mode: 0o644 });
    }
  }
}
const current = path.join(dataDir, "current");
if (
  !(await lstat(current).then(
    () => true,
    () => false,
  ))
)
  await symlink(target, current, "dir");
const existing = await readJson(path.join(dataDir, "config.json"));
if (!existing)
  await writeJson(path.join(dataDir, "config.json"), {
    backendUrl: url.origin,
    dataDir,
    frontendDir: path.join(dataDir, "current/frontend"),
    updateHosts: [url.hostname],
    wifiInterface: "wlan0",
    displayOutput: "DSI-1",
    touchDevice: "",
    timezone: "Europe/Tallinn",
  });
await writeJson(path.join(dataDir, "guard", "state.json"), {
  healthyVersion: path.basename(await realpath(current)),
  pendingVersion: null,
  status: "healthy",
});
