import path from "node:path";
import { readJson, atomicWrite } from "./storage.mjs";
import { randomBytes } from "node:crypto";
export async function loadConfig(
  file = process.env.HOMMIK_CONFIG ?? "/var/lib/hommik/config.json",
) {
  const input = await readJson(file, {}),
    dataDir = path.resolve(input.dataDir ?? "/var/lib/hommik"),
    backend = new URL(input.backendUrl ?? "https://hommik.ee"),
    port = input.port ?? 8787;
  if (
    !["https:", "http:"].includes(backend.protocol) ||
    backend.username ||
    backend.password ||
    (backend.protocol === "http:" &&
      !(
        input.allowInsecureLoopback === true &&
        ["127.0.0.1", "localhost"].includes(backend.hostname)
      ))
  )
    throw new Error("Configure an HTTPS backend URL");
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw new Error("Invalid loopback port");
  const tokenFile = path.join(dataDir, "local-token");
  let localToken;
  try {
    const { readFile } = await import("node:fs/promises");
    localToken = (await readFile(tokenFile, "utf8")).trim();
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    localToken = randomBytes(32).toString("hex");
    await atomicWrite(tokenFile, localToken + "\n");
  }
  if (!/^[a-f0-9]{64}$/.test(localToken))
    throw new Error("Invalid local token");
  return {
    dataDir,
    backendUrl: backend.origin,
    port,
    host: "127.0.0.1",
    localToken,
    frontendDir: path.resolve(
      input.frontendDir ?? path.join(dataDir, "current/frontend"),
    ),
    releaseRoot: path.join(dataDir, "releases"),
    currentLink: path.join(dataDir, "current"),
    updateHosts: input.updateHosts ?? [backend.hostname],
    allowInsecureLoopback: input.allowInsecureLoopback === true,
    wifiInterface: input.wifiInterface ?? "wlan0",
    hotspotAddress: "192.168.88.1",
    displayOutput: input.displayOutput ?? "DSI-1",
    touchDevice: input.touchDevice ?? "",
    labwcDir: path.resolve(input.labwcDir ?? "/home/hommik/.config/labwc"),
    timezone: input.timezone ?? "Europe/Tallinn",
    agentVersion: (await readJson(new URL("../bundle.json", import.meta.url)))
      .version,
    nightlyRestart: true,
  };
}
