import {
  mkdir,
  readFile,
  open,
  rename,
  unlink,
  readdir,
  lstat,
} from "node:fs/promises";
import path from "node:path";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const equal = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
export async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return fallback;
    throw e;
  }
}
export async function atomicWrite(file, data, mode = 0o600) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + "." + randomBytes(8).toString("hex") + ".tmp";
  try {
    const handle = await open(temp, "wx", mode);
    try {
      await handle.writeFile(data);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temp, file);
    if (process.platform !== "win32") {
      const directory = await open(path.dirname(file), "r");
      try {
        await directory.sync();
      } finally {
        await directory.close();
      }
    }
  } finally {
    await unlink(temp).catch(() => {});
  }
}
export const writeJson = (file, value) =>
  atomicWrite(file, JSON.stringify(value) + "\n");
export class StateStore {
  constructor(file, value) {
    this.file = file;
    this.value = value;
    this.pending = Promise.resolve();
  }
  static async open(file) {
    return new StateStore(file, await readJson(file, {}));
  }
  update(patch) {
    const save = async () => {
      const next = { ...this.value, ...patch };
      await writeJson(this.file, next);
      this.value = next;
      return this.value;
    };
    this.pending = this.pending.then(save, save);
    return this.pending;
  }
}
export async function clearDirectory(root) {
  const absolute = path.resolve(root);
  for (const name of await readdir(absolute).catch((e) => {
    if (e.code === "ENOENT") return [];
    throw e;
  })) {
    const target = path.resolve(absolute, name);
    if (path.dirname(target) !== absolute) throw new Error("Unsafe cache path");
    const info = await lstat(target);
    if (info.isDirectory() && !info.isSymbolicLink()) {
      await clearDirectory(target);
      const { rmdir } = await import("node:fs/promises");
      await rmdir(target);
    } else await unlink(target);
  }
}
