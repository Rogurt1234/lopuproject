import { readFile, unlink, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  hash,
  readJson,
  writeJson,
  clearDirectory,
  atomicWrite,
} from "./storage.mjs";
export class OfflineCache {
  constructor(dir, state, clock = Date.now) {
    this.dir = path.resolve(dir);
    this.state = state;
    this.clock = clock;
    this.epoch = 0;
    this.householdEpoch = 0;
    this.feedSession = randomUUID();
    this.feedWrites = Promise.resolve();
  }
  async purge() {
    this.epoch++;
    this.householdEpoch++;
    await this.state.update({
      paired: false,
      ownerLeaseExpiresAt: null,
      generation: null,
    });
    await clearDirectory(this.dir);
  }
  valid() {
    const s = this.state.value;
    return (
      s.paired === true &&
      s.ownerLeaseExpiresAt &&
      Date.parse(s.ownerLeaseExpiresAt) > this.clock()
    );
  }
  async claim(feed) {
    const now = this.clock(),
      lease = Math.min(Date.parse(feed.ownerLeaseExpiresAt), now + 86400000);
    if (
      !Number.isFinite(lease) ||
      lease <= now ||
      !Number.isInteger(feed.generation)
    )
      throw new Error("Invalid owner lease");
    if (
      this.state.value.generation !== null &&
      this.state.value.generation !== undefined &&
      this.state.value.generation !== feed.generation
    )
      await this.purge();
    await this.state.update({
      paired: true,
      generation: feed.generation,
      ownerLeaseExpiresAt: new Date(lease).toISOString(),
    });
  }
  async put(key, body, headers = {}, asOf, feedRevision) {
    const context = { epoch: this.epoch, householdEpoch: this.householdEpoch };
    if (feedRevision === undefined)
      return this.putEntry(key, body, headers, asOf, undefined, context);
    const write = () =>
        this.putEntry(key, body, headers, asOf, feedRevision, context),
      pending = this.feedWrites.then(write, write);
    this.feedWrites = pending.catch(() => {});
    return pending;
  }
  async putEntry(key, body, headers, asOf, feedRevision, context) {
    if (
      !this.valid() ||
      context.epoch !== this.epoch ||
      (this.privateKey(key) && context.householdEpoch !== this.householdEpoch)
    )
      return false;
    const epoch = context.epoch,
      householdEpoch = context.householdEpoch;
    const file = path.join(this.dir, hash(key) + ".json");
    if (feedRevision !== undefined) {
      const current = await readJson(file);
      if (
        current?.feedSession === this.feedSession &&
        current.feedRevision > feedRevision
      )
        return false;
    }
    if (epoch !== this.epoch || !this.valid()) return false;
    const entry = {
      key,
      body,
      headers,
      asOf:
        asOf ??
        body?.updatedAt ??
        body?.generatedAt ??
        new Date(this.clock()).toISOString(),
      generation: this.state.value.generation,
      deviceId: this.state.value.deviceId,
      ...(feedRevision === undefined
        ? {}
        : { feedSession: this.feedSession, feedRevision }),
    };
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    await writeJson(file, entry);
    await this.trim(".json", 32 * 1024 * 1024, 64);
    if (
      epoch !== this.epoch ||
      (this.privateKey(key) && householdEpoch !== this.householdEpoch)
    )
      await unlink(file).catch(() => {});
    return true;
  }
  async get(key) {
    const householdEpoch = this.householdEpoch;
    if (!this.valid()) {
      await this.purge();
      return null;
    }
    const entry = await readJson(path.join(this.dir, hash(key) + ".json"));
    return entry &&
      (!this.privateKey(key) || householdEpoch === this.householdEpoch) &&
      entry.generation === this.state.value.generation &&
      entry.deviceId === this.state.value.deviceId
      ? entry
      : null;
  }
  privateKey(key) {
    return /^\/api\/v1\/devices\/[^/]+\/(?:household|agenda|feed)(?:\?|$)/.test(key);
  }
  async invalidateHousehold() {
    this.householdEpoch++;
    const names = await readdir(this.dir).catch((e) => {
      if (e.code === "ENOENT") return [];
      throw e;
    });
    for (const name of names.filter((n) => /^[a-f0-9]{64}\.json$/.test(n))) {
      const file = path.join(this.dir, name),
        entry = await readJson(file);
      if (typeof entry?.key === "string" && this.privateKey(entry.key))
        await unlink(file).catch((e) => {
          if (e.code !== "ENOENT") throw e;
        });
    }
  }
  async putImage(key, buffer) {
    if (
      !this.valid() ||
      !/^[a-f0-9]{64}$/.test(key) ||
      buffer.length > 2 * 1024 * 1024
    )
      return;
    const epoch = this.epoch;
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    const file = path.join(this.dir, key + ".webp");
    await atomicWrite(file, buffer);
    await this.trim(".webp", 128 * 1024 * 1024, 300);
    if (epoch !== this.epoch) await unlink(file).catch(() => {});
  }
  async image(key) {
    if (!this.valid() || !/^[a-f0-9]{64}$/.test(key)) return null;
    try {
      return await readFile(path.join(this.dir, key + ".webp"));
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  async trim(extension, budget, cap) {
    const names = (await readdir(this.dir)).filter(
        (n) => n.endsWith(extension) && /^[a-f0-9]{64}\.(?:json|webp)$/.test(n),
      ),
      files = (
        await Promise.all(
          names.map(async (name) => {
            const file = path.join(this.dir, name),
              info = await stat(file).catch(() => null);
            return info ? { file, bytes: info.size, time: info.mtimeMs } : null;
          }),
        )
      )
        .filter(Boolean)
        .sort((a, b) => a.time - b.time);
    let bytes = files.reduce((s, f) => s + f.bytes, 0),
      count = files.length;
    for (const f of files) {
      if (bytes <= budget && count <= cap) break;
      await unlink(f.file).catch(() => {});
      bytes -= f.bytes;
      count--;
    }
  }
}
