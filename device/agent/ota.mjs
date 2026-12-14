import { createHash, randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";
import {
  mkdir,
  writeFile,
  readFile,
  rename,
  rm,
  lstat,
  statfs,
} from "node:fs/promises";
import path from "node:path";
import { writeJson, readJson } from "./storage.mjs";
const versionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
export function archiveEntries(buffer, maxBytes = 256 * 1024 * 1024) {
  const tar = gunzipSync(buffer, { maxOutputLength: maxBytes }),
    entries = [],
    seen = new Set();
  let offset = 0,
    total = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((b) => b === 0)) break;
    const field = (start, length) =>
        header
          .subarray(start, start + length)
          .toString("utf8")
          .replace(/\0.*$/s, "")
          .trim(),
      name = (field(345, 155) ? field(345, 155) + "/" : "") + field(0, 100),
      type = field(156, 1) || "0",
      size = parseInt(field(124, 12) || "0", 8),
      expected = parseInt(field(148, 8) || "0", 8),
      checksum = [...header].reduce(
        (s, b, i) => s + (i >= 148 && i < 156 ? 32 : b),
        0,
      );
    if (
      checksum !== expected ||
      !Number.isSafeInteger(size) ||
      size < 0 ||
      offset + 512 + size > tar.length
    )
      throw new Error("Invalid tar header");
    const clean = name.replace(/^\.\//, "").replace(/\/$/, "");
    if (!clean) {
      offset += 512 + Math.ceil(size / 512) * 512;
      continue;
    }
    if (
      name.includes("\\") ||
      name.startsWith("/") ||
      name.includes("\0") ||
      /^[A-Za-z]:/.test(name) ||
      clean.split("/").some((s) => s === ".." || s === "." || !s) ||
      !["0", "5"].includes(type) ||
      seen.has(clean) ||
      !(
        clean === "bundle.json" ||
        clean === "agent" ||
        clean.startsWith("agent/") ||
        clean === "frontend" ||
        clean.startsWith("frontend/")
      )
    )
      throw new Error("Unsafe archive entry");
    seen.add(clean);
    total += size;
    if (total > maxBytes || entries.length >= 10000)
      throw new Error("Archive exceeds extraction limit");
    entries.push({
      name: clean,
      directory: type === "5",
      data: tar.subarray(offset + 512, offset + 512 + size),
    });
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  if (
    !entries.some((e) => e.name === "bundle.json") ||
    !entries.some((e) => e.name === "agent/server.mjs") ||
    !entries.some((e) => e.name === "frontend/index.html")
  )
    throw new Error("Bundle must contain agent, frontend and manifest");
  return entries;
}
export class Updater {
  constructor(config, state, fetcher = fetch) {
    this.config = config;
    this.state = state;
    this.fetch = fetcher;
    this.release = null;
    this.installing = false;
  }
  async check(remote) {
    const response = await remote(
      `/api/v1/devices/${this.state.value.deviceId}/update?version=${encodeURIComponent(this.config.agentVersion)}&channel=stable`,
    );
    this.release = response.release;
    await this.state.update({ update: response });
    return { available: response.available, release: response.release };
  }
  allowed(value) {
    const url = new URL(value);
    if (
      !this.config.updateHosts.includes(url.hostname) ||
      url.username ||
      url.password ||
      (url.protocol !== "https:" &&
        !(
          this.config.allowInsecureLoopback &&
          url.protocol === "http:" &&
          ["127.0.0.1", "localhost"].includes(url.hostname)
        ))
    )
      throw new Error("Update host is not approved");
    return url;
  }
  async download(release) {
    let url = this.allowed(release.downloadUrl);
    for (let n = 0; n < 4; n++) {
      const response = await this.fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(60000),
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        url = this.allowed(
          new URL(response.headers.get("location") ?? "", url).href,
        );
        continue;
      }
      if (!response.ok) throw new Error("Update download failed");
      const chunks = [];
      let total = 0;
      for await (const chunk of response.body) {
        total += chunk.length;
        if (total > release.sizeBytes || total > 64 * 1024 * 1024)
          throw new Error("Update download exceeds limit");
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);
      if (
        total !== release.sizeBytes ||
        createHash("sha256").update(buffer).digest("hex") !== release.sha256
      )
        throw new Error("Update checksum/size mismatch");
      return buffer;
    }
    throw new Error("Too many update redirects");
  }
  async install(releaseId) {
    if (this.installing)
      throw Object.assign(new Error("Update already in progress"), {
        status: 409,
      });
    const release = this.release;
    if (
      !release ||
      release.id !== releaseId ||
      !versionPattern.test(release.version) ||
      !/^[a-f0-9]{64}$/.test(release.sha256) ||
      !Number.isInteger(release.sizeBytes) ||
      release.sizeBytes <= 0
    )
      throw Object.assign(
        new Error("Select an available server release first"),
        { status: 400 },
      );
    this.installing = true;
    let staging;
    try {
      const disk = await statfs(this.config.dataDir);
      if (
        Number(disk.bavail) * Number(disk.bsize) <
        release.sizeBytes * 3 + 10000000
      )
        throw new Error("Insufficient update space");
      let buffer;
      for (let attempt = 0; attempt < 2; attempt++)
        try {
          buffer = await this.download(release);
          break;
        } catch (e) {
          if (attempt) throw e;
          await new Promise((r) => setTimeout(r, 300));
        }
      const entries = archiveEntries(buffer),
        manifest = JSON.parse(
          entries.find((e) => e.name === "bundle.json").data.toString("utf8"),
        );
      if (manifest.version !== release.version)
        throw new Error("Bundle version mismatch");
      await mkdir(this.config.releaseRoot, { recursive: true });
      staging = path.join(
        this.config.releaseRoot,
        ".stage-" + randomBytes(8).toString("hex"),
      );
      await mkdir(staging, { mode: 0o700 });
      for (const entry of entries) {
        const file = path.resolve(staging, entry.name);
        if (!file.startsWith(staging + path.sep))
          throw new Error("Unsafe extraction path");
        if (entry.directory) await mkdir(file, { recursive: true });
        else {
          await mkdir(path.dirname(file), { recursive: true });
          await writeFile(file, entry.data, { flag: "wx", mode: 0o600 });
        }
      }
      const target = path.join(this.config.releaseRoot, release.version),
        exists = await lstat(target).then(
          () => true,
          () => false,
        );
      if (exists)
        throw new Error("Release already staged; use a distinct version");
      await writeFile(
        path.join(staging, ".hommik-sha256"),
        release.sha256 + "\n",
        { mode: 0o600 },
      );
      await rename(staging, target);
      staging = null;
      await writeJson(path.join(this.config.dataDir, "update-request.json"), {
        kind: "activate",
        version: release.version,
        requestedAt: new Date().toISOString(),
      });
      await this.state.update({
        update: { available: true, release, status: "awaiting-supervisor" },
      });
      return { accepted: true };
    } finally {
      this.installing = false;
      if (
        staging &&
        path.dirname(staging) === path.resolve(this.config.releaseRoot)
      )
        await rm(staging, { recursive: true, force: true });
    }
  }
  async healthy(version) {
    if (version !== this.config.agentVersion) return { confirmed: false };
    await writeJson(path.join(this.config.dataDir, "update-request.json"), {
      kind: "healthy",
      version,
      requestedAt: new Date().toISOString(),
    });
    return { confirmed: true };
  }
  async status() {
    return await readJson(
      path.join(this.config.dataDir, "update-status.json"),
      this.state.value.update ?? null,
    );
  }
}
