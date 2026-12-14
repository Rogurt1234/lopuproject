import { readdir, stat, unlink, rmdir, utimes } from 'node:fs/promises';
import type { Stats } from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { displayVariant } from '../api/display-scenes.js';
import { displayImageDirectory, imageManifestPrefix } from './display-images.js';

const dayMs = 86400000;
const hash = /^[a-f0-9]{64}$/;
const thumbnail = /^[a-f0-9]{64}\.webp$/;
type Asset = { file: string; created: number; readAt: number; size: number };
type Group = { key?: string; directory?: string; assets: Asset[] };

async function directories(folder: string) {
  return readdir(folder, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
}

async function readAsset(file: string): Promise<Asset | null> {
  const info = await stat(file).catch(() => null);
  return info?.isFile()
    ? { file, created: info.mtimeMs, readAt: info.atimeMs, size: info.size }
    : null;
}

async function groups(): Promise<Group[]> {
  const directory = path.resolve(config.MEDIA_DIR),
    output: Group[] = [];
  for (const entry of await directories(directory)) {
    if (!entry.isFile() || !thumbnail.test(entry.name)) continue;
    const asset = await readAsset(path.join(directory, entry.name));
    if (asset) output.push({ assets: [asset] });
  }
  const wallDirectory = displayImageDirectory();
  for (const entry of await directories(wallDirectory)) {
    if (!entry.isDirectory() || !hash.test(entry.name)) continue;
    const folder = path.join(wallDirectory, entry.name);
    const assets: Asset[] = [];
    for (const item of await directories(folder)) {
      if (!item.isFile() || !displayVariant.safeParse(item.name).success) continue;
      const read = await readAsset(path.join(folder, item.name));
      if (read) assets.push(read);
    }
    if (assets.length)
      output.push({ key: imageManifestPrefix + entry.name, directory: folder, assets });
  }
  return output;
}

const bytes = (group: Group) => group.assets.reduce((sum, item) => sum + item.size, 0);
const last = (group: Group, key: 'created' | 'readAt') =>
  Math.max(...group.assets.map((item) => item[key]));
export const publisherImageBytes = async () =>
  (await groups()).reduce((sum, group) => sum + bytes(group), 0);

export async function touchMedia(file: string, before?: Stats) {
  const now = new Date();
  const details = before ?? (await stat(file).catch(() => null));
  if (details && +now - Number(details.atimeMs) >= 60000)
    await utimes(file, now, details.mtime).catch(() => undefined);
}

export async function prunePublisherImages(now = new Date(), cap = config.MEDIA_CACHE_MAX_BYTES) {
  const entries = await groups();
  const stale = await db.apiCache.findMany({
    where: {
      key: { startsWith: imageManifestPrefix },
      expiresAt: { lte: now },
    },
    select: { key: true },
  });
  const expired = new Set(stale.map(({ key }) => key));
  const tooOld = (group: Group) =>
    last(group, 'created') <= +now - 14 * dayMs || Boolean(group.key && expired.has(group.key));
  entries.sort(
    (a, b) => Number(tooOld(b)) - Number(tooOld(a)) || last(a, 'readAt') - last(b, 'readAt'),
  );
  const removed: string[] = [];
  let remaining = entries.reduce((sum, group) => sum + bytes(group), 0);
  for (const group of entries) {
    if (!tooOld(group) && remaining <= cap) break;
    for (const asset of group.assets) {
      const deleted = await unlink(asset.file).then(
        () => true,
        (error: NodeJS.ErrnoException) => error.code === 'ENOENT',
      );
      if (deleted) remaining -= asset.size;
    }
    if (group.key) removed.push(group.key);
    if (group.directory) await rmdir(group.directory).catch(() => undefined);
  }
  await db.apiCache.deleteMany({ where: { key: { in: [...expired, ...removed] } } });
  return { bytes: remaining, removedGroups: removed.length };
}
