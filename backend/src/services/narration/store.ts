import { mkdir, lstat, open, rename, unlink, readdir, statfs } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import { constants, type Stats } from 'node:fs';
import path from 'node:path';
import { config } from '../../config.js';
import { narrationId } from '../../api/narration-types.js';
import { parseWav } from './wav.js';
import { narrationOrigin } from './policy.js';
const capacity = 64 * 1024 * 1024;
const missing = (error: unknown) =>
  !!error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT';
async function root() {
  const directory = path.resolve(config.NARRATION_DIR, narrationOrigin());
  for (const candidate of [path.dirname(directory), directory]) {
    try {
      if ((await lstat(candidate)).isSymbolicLink()) throw new Error('NARRATION_PATH_REJECTED');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      await mkdir(candidate, { recursive: true });
    }
  }
  return directory;
}
async function file(id: string) {
  const directory = await root(),
    target = path.resolve(directory, narrationId.parse(id) + '.wav');
  if (path.dirname(target) !== directory) throw new Error('NARRATION_PATH_REJECTED');
  return target;
}
export async function readSpeechFile(id: string, hash: string) {
  const target = await file(id),
    info = await lstat(target);
  if (info.isSymbolicLink() || !info.isFile() || info.size > 16 * 1024 * 1024)
    throw new Error('NARRATION_PATH_REJECTED');
  const handle = await open(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const opened = await handle.stat();
    if (opened.ino !== info.ino || opened.dev !== info.dev || opened.size !== info.size)
      throw new Error('NARRATION_PATH_REJECTED');
    const bytes = await handle.readFile();
    if (createHash('sha256').update(bytes).digest('hex') !== hash)
      throw new Error('NARRATION_HASH_MISMATCH');
    parseWav(bytes);
    return bytes;
  } finally {
    await handle.close();
  }
}
export async function cleanupSpeechFiles(now = new Date(), reserve = 0) {
  const directory = await root(),
    entries = await readdir(directory);
  if (entries.length > 2000) throw new Error('CAPACITY_EXCEEDED');
  const files = [];
  for (const name of entries) {
    const temporary =
      /^[a-f0-9]{64}\.[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.tmp$/.test(
        name,
      );
    if (!temporary && !/^[a-f0-9]{64}\.wav$/.test(name)) continue;
    const target = path.resolve(directory, name);
    if (path.dirname(target) !== directory) throw new Error('NARRATION_PATH_REJECTED');
    let info: Stats;
    try {
      info = await lstat(target);
    } catch (error) {
      if (missing(error)) continue;
      throw error;
    }
    if (info.isSymbolicLink() || !info.isFile()) continue;
    files.push({ target, size: info.size, time: info.mtimeMs, temporary });
  }
  files.sort((a, b) => a.time - b.time);
  let total = files.reduce((sum, row) => sum + row.size, 0),
    removed = 0;
  for (const row of files)
    if (
      row.temporary
        ? row.time < +now - 3600000
        : row.time < +now - 14 * 86400000 || total + reserve > capacity
    ) {
      try {
        await unlink(row.target);
        removed++;
      } catch (error) {
        if (!missing(error)) throw error;
      }
      total -= row.size;
    }
  if (total + reserve > capacity) throw new Error('CAPACITY_EXCEEDED');
  return { removed, bytes: total };
}
export async function writeSpeechFile(id: string, bytes: Buffer) {
  parseWav(bytes);
  await cleanupSpeechFiles(new Date(), bytes.length);
  const directory = await root(),
    disk = await statfs(directory);
  if (disk.bavail * disk.bsize < 100 * 1024 * 1024 + bytes.length) throw new Error('DISK_LOW');
  const target = await file(id),
    temporary = path.resolve(directory, id + '.' + randomUUID() + '.tmp');
  if (path.dirname(temporary) !== directory) throw new Error('NARRATION_PATH_REJECTED');
  try {
    const handle = await open(temporary, 'wx', 0o600);
    try {
      await handle.writeFile(bytes);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temporary, target);
  } finally {
    await unlink(temporary).catch((error) => {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    });
  }
}
