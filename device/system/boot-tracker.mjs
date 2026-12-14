import { open, readFile, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import path from "node:path";

const resetWindowMs = 90000;
export function recordBoot(previous, bootId, now) {
  if (previous?.bootId === bootId) return previous;
  const restartAge = now - (previous?.firstBootMs ?? 0);
  const continuing = previous &&
    Number.isInteger(previous.count) && previous.count > 0 &&
    restartAge >= 0 && restartAge <= resetWindowMs;
  return {
    bootId,
    count: continuing ? previous.count + 1 : 1,
    firstBootMs: continuing ? previous.firstBootMs : now,
  };
}

async function writeState(file, value, mode) {
  const temp = file + "." + randomUUID();
  try {
    const handle = await open(temp, "wx", mode);
    try {
      await handle.writeFile(JSON.stringify(value) + "\n");
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temp, file);
    const directory = await open(path.dirname(file), "r");
    try {
      await directory.sync();
    } finally {
      await directory.close();
    }
  } finally {
    await unlink(temp).catch(() => {});
  }
}

async function main(action) {
  const base = "/var/lib/hommik";
  const history = path.join(base, "guard", "boot-history.json");
  if (action === "stable") {
    await unlink(history).catch((error) => { if (error.code !== "ENOENT") throw error; });
    return;
  }
  if (action !== "boot") throw new Error("Specify boot or stable");
  const bootId = (await readFile("/proc/sys/kernel/random/boot_id", "utf8")).trim();
  if (!/^[a-f0-9-]{36}$/.test(bootId)) throw new Error("Invalid kernel boot ID");
  const previous = await readFile(history, "utf8").then(JSON.parse, (error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  const current = recordBoot(previous, bootId, Date.now());
  if (current.count >= 3) {
    await writeState(path.join(base, "boot-reset.json"), { bootId }, 0o644);
    await writeState(history, { ...current, count: 0 }, 0o600);
  } else if (current !== previous) await writeState(history, current, 0o600);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  await main(process.argv[2]);
