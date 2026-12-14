import { beforeAll, beforeEach, afterEach, afterAll, it, expect, vi } from 'vitest';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../src/config.js';
import { readEnvironment } from '../src/env-schema.js';
import { writeSpeechFile, cleanupSpeechFiles } from '../src/services/narration/store.js';
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return { ...actual, open: vi.fn(actual.open), statfs: vi.fn(actual.statfs) };
});
const previous = { NARRATION_DIR: config.NARRATION_DIR, MOCK_MODE: config.MOCK_MODE },
  wav = await fs.readFile(new URL('../tests/mocks/data/audio/v21-example.wav', import.meta.url));
let directory = '';
beforeAll(async () => {
  await fs.mkdir(path.resolve('.verification-tools'), { recursive: true });
  directory = await fs.mkdtemp(path.resolve('.verification-tools/narration-storage-'));
});
beforeEach(() => Object.assign(config, { NARRATION_DIR: directory, MOCK_MODE: false }));
afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(config, previous);
});
afterAll(async () => {
  if (
    path.dirname(directory) !== path.resolve('.verification-tools') ||
    !path.basename(directory).startsWith('narration-storage-')
  )
    throw new Error('Invalid owned storage test directory');
  await fs.rm(directory, { recursive: true, force: true });
});
it('removes partial temporary bytes when a write runs out of disk space', async () => {
  const native = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
  const stats = await native.statfs(directory);
  vi.spyOn(fs, 'statfs').mockResolvedValue({ ...stats, bavail: Math.ceil(1024 ** 3 / stats.bsize) });
  vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
    const handle = await native.open(...args);
    if (String(args[0]).endsWith('.tmp'))
      vi.spyOn(handle, 'writeFile').mockImplementationOnce(async () => {
        await handle.write(Buffer.alloc(1024));
        throw Object.assign(new Error('Simulated full disk'), { code: 'ENOSPC' });
      });
    return handle;
  });
  await expect(writeSpeechFile('e'.repeat(64), wav)).rejects.toMatchObject({ code: 'ENOSPC' });
  expect(
    (await fs.readdir(path.resolve(directory, 'real'))).filter((name) => name.endsWith('.tmp')),
  ).toEqual([]);
});
it('purges old generated crash leftovers while preserving active temporary files', async () => {
  const root = path.resolve(directory, 'real');
  await fs.mkdir(root, { recursive: true });
  const old = path.resolve(root, 'c'.repeat(64) + '.' + randomUUID() + '.tmp'),
    active = path.resolve(root, 'd'.repeat(64) + '.' + randomUUID() + '.tmp');
  await fs.writeFile(old, 'old partial');
  await fs.writeFile(active, 'active partial');
  const expired = new Date(Date.now() - 2 * 3600000);
  await fs.utimes(old, expired, expired);
  const result = await cleanupSpeechFiles();
  expect(result.removed).toBeGreaterThanOrEqual(1);
  await expect(fs.stat(old)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await fs.readFile(active, 'utf8')).toBe('active partial');
});
it('disables invalid optional narration paths without breaking core startup', () => {
  const result = readEnvironment({
    SESSION_SECRET: 'isolated-test-secret-over-thirty-two-characters',
    DATABASE_URL: 'postgresql://test@localhost/hommik_test',
    NARRATION_DIR: '   ',
    TARTU_TTS_USE_APPROVED: 'true',
  });
  expect(result.result.success).toBe(true);
  if (!result.result.success) throw result.result.error;
  expect(result.result.data).toMatchObject({
    NARRATION_DIR: './var/narration',
    TARTU_TTS_ENABLED: false,
    TARTU_TTS_USE_APPROVED: false,
  });
  expect(result.warnings.map((value) => value.key)).toContain('NARRATION_DIR');
});
