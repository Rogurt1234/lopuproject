import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { publicImage } from '../src/services/image-public.js';
import * as upstream from '../src/lib/public-url.js';
const mock = config.MOCK_MODE,
  limit = config.IMAGE_CACHE_MAX_ENTRIES,
  url = 'https://images.hommik.example/' + randomUUID() + '.png';
let key = '',
  payload: Record<string, unknown> = {};
beforeAll(async () => {
  config.MOCK_MODE = true;
  await publicImage(url, { w: 64 });
  const rows = await db.apiCache.findMany({ where: { key: { startsWith: 'images:v35:mock:' } } });
  const row = rows.find((row) => (row.payload as Record<string, unknown>).url === url)!;
  key = row.key.replace(':mock:', ':real:');
  payload = { ...(row.payload as Record<string, unknown>), mode: 'real' };
});
afterEach(() => {
  vi.restoreAllMocks();
  config.MOCK_MODE = true;
  config.IMAGE_CACHE_MAX_ENTRIES = limit;
});
afterAll(async () => {
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'images:v35:' } } });
  config.MOCK_MODE = mock;
  await db.$disconnect();
});
it('uses only recent validated real bytes when an upstream refresh fails', async () => {
  const at = new Date(Date.now() - 86400000);
  await db.apiCache.create({
    data: {
      key,
      payload: { ...payload, created: at.getTime() },
      origin: 'real',
      fetchedAt: at,
      expiresAt: at,
    },
  });
  config.MOCK_MODE = false;
  const network = vi.spyOn(upstream, 'publicFetch').mockRejectedValue(new Error('Offline'));
  const result = await publicImage(url, { w: 64 });
  expect(result.info).toMatchObject({
    stale: true,
    source: { type: 'derived' },
    image: { width: 64, private: false },
  });
  expect(network).toHaveBeenCalledTimes(2);
});
it('refuses real cache bytes older than seven days', async () => {
  const at = new Date(Date.now() - 8 * 86400000);
  await db.apiCache.update({
    where: { key },
    data: { payload: { ...payload, created: at.getTime() }, fetchedAt: at, expiresAt: at },
  });
  config.MOCK_MODE = false;
  vi.spyOn(upstream, 'publicFetch').mockRejectedValue(new Error('Offline'));
  await expect(publicImage(url, { w: 64 })).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE' });
});
it('bounds persistent public variants to the configured entry count', async () => {
  config.IMAGE_CACHE_MAX_ENTRIES = 16;
  await Promise.all(
    Array.from({ length: 20 }, (_, i) => publicImage(url + '?variant=' + i, { w: 32 })),
  );
  expect(
    await db.apiCache.count({ where: { key: { startsWith: 'images:v35:mock:' } } }),
  ).toBeLessThanOrEqual(16);
});
