import { beforeAll, beforeEach, afterEach, it, expect, vi } from 'vitest';
import * as fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { config } from '../src/config.js';
import { cleanupSpeechFiles } from '../src/services/narration/store.js';
const hooks = vi.hoisted(() => ({
  stat: null as ((target: string) => Promise<void>) | null,
  unlink: null as ((target: string) => Promise<void>) | null,
}));
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    lstat: vi.fn(async (...args: Parameters<typeof actual.lstat>) => {
      await hooks.stat?.(String(args[0]));
      return actual.lstat(...args);
    }),
    unlink: vi.fn(async (...args: Parameters<typeof actual.unlink>) => {
      await hooks.unlink?.(String(args[0]));
      return actual.unlink(...args);
    }),
  };
});
const original = { NARRATION_DIR: config.NARRATION_DIR, MOCK_MODE: config.MOCK_MODE },
  id = 'a'.repeat(64);
let directory = '',
  real: typeof fs,
  bytes: Buffer;
beforeAll(async () => {
  await fs.mkdir(path.resolve('.verification-tools'), { recursive: true });
  real = await vi.importActual<typeof fs>('node:fs/promises');
  bytes = await fs.readFile(new URL('../tests/mocks/data/audio/v21-example.wav', import.meta.url));
});
beforeEach(async () => {
  directory = await fs.mkdtemp(path.resolve('.verification-tools/speech-cleanup-race-'));
  config.NARRATION_DIR = directory;
  config.MOCK_MODE = false;
  await fs.mkdir(path.join(directory, 'real'));
});
afterEach(async () => {
  hooks.stat = null;
  hooks.unlink = null;
  Object.assign(config, original);
  if (
    !directory.startsWith(path.resolve('.verification-tools') + path.sep) ||
    !/^speech-cleanup-race-[A-Za-z0-9]+$/.test(path.basename(directory))
  )
    throw new Error('Unexpected owned test directory');
  await fs.rm(directory, { recursive: true, force: true });
});
it('tolerates an atomic writer renaming a listed temporary file before inspection', async () => {
  const temporary = path.join(directory, 'real', id + '.' + randomUUID() + '.tmp'),
    target = path.join(directory, 'real', id + '.wav');
  await fs.writeFile(temporary, bytes);
  let moved = false;
  hooks.stat = async (value) => {
    if (value === temporary && !moved) {
      moved = true;
      await fs.rename(temporary, target);
    }
  };
  await expect(cleanupSpeechFiles()).resolves.toMatchObject({ removed: 0 });
  expect(moved).toBe(true);
  expect(await fs.readFile(target)).toEqual(bytes);
});
it('tolerates another cleaner deleting an expired file after inspection', async () => {
  const target = path.join(directory, 'real', id + '.wav'),
    old = new Date(Date.now() - 15 * 86400000);
  await fs.writeFile(target, bytes);
  await fs.utimes(target, old, old);
  let removed = false;
  hooks.unlink = async (value) => {
    if (value === target && !removed) {
      removed = true;
      await real.unlink(target);
    }
  };
  expect(await cleanupSpeechFiles()).toEqual({ removed: 0, bytes: 0 });
  expect(removed).toBe(true);
  await expect(fs.readFile(target)).rejects.toMatchObject({ code: 'ENOENT' });
});
it('preserves real inspection failures instead of treating them as vanished files', async () => {
  const target = path.join(directory, 'real', id + '.wav'),
    denied = Object.assign(new Error('denied'), { code: 'EACCES' });
  await fs.writeFile(target, bytes);
  hooks.stat = async (value) => {
    if (value === target) throw denied;
  };
  await expect(cleanupSpeechFiles()).rejects.toBe(denied);
  expect(await fs.readFile(target)).toEqual(bytes);
});
it('preserves deletion permission failures and the original expired file', async () => {
  const target = path.join(directory, 'real', id + '.wav'),
    old = new Date(Date.now() - 15 * 86400000),
    denied = Object.assign(new Error('denied'), { code: 'EACCES' });
  await fs.writeFile(target, bytes);
  await fs.utimes(target, old, old);
  hooks.unlink = async (value) => {
    if (value === target) throw denied;
  };
  await expect(cleanupSpeechFiles()).rejects.toBe(denied);
  expect(await fs.readFile(target)).toEqual(bytes);
});
