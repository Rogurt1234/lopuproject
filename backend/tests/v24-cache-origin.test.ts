import { it, expect, afterEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../src/db/client.js';
import { cached } from '../src/services/cache.js';
import { config } from '../src/config.js';
const keys: string[] = [],
  original = config.MOCK_MODE,
  parse = z.object({ count: z.number() }).parse;
afterEach(async () => {
  config.MOCK_MODE = original;
  await db.apiCache.deleteMany({ where: { key: { in: keys.splice(0) } } });
});
it('separates strict and legacy in-flight reads of the same key', async () => {
  config.MOCK_MODE = false;
  const key = 'v24-origin-' + randomUUID();
  keys.push(key);
  await db.apiCache.create({
    data: {
      key,
      payload: { count: 900 },
      fetchedAt: new Date(),
      origin: 'fixture',
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  const [legacy, strict] = await Promise.all([
    cached(key, 60000, parse, async () => ({ count: 900 })),
    cached(key, 60000, parse, async () => ({ count: 7 }), { strictOrigin: true }),
  ]);
  expect(legacy.data.count).toBe(900);
  expect(strict.data.count).toBe(7);
  expect((await db.apiCache.findUniqueOrThrow({ where: { key } })).origin).toBe('real');
});
it('never accepts a fixture stale fallback under the strict policy', async () => {
  config.MOCK_MODE = false;
  const key = 'v24-origin-' + randomUUID();
  keys.push(key);
  await db.apiCache.create({
    data: {
      key,
      payload: { count: 900 },
      fetchedAt: new Date(),
      origin: 'fixture',
      expiresAt: new Date(0),
    },
  });
  await expect(
    cached(
      key,
      60000,
      parse,
      async () => {
        throw new Error('no real upstream');
      },
      { strictOrigin: true },
    ),
  ).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE' });
});
