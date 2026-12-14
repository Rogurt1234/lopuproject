import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { publicImage } from '../src/services/image-public.js';
import * as upstream from '../src/lib/public-url.js';
const limit = config.IMAGE_CACHE_MAX_ENTRIES,
  url = 'https://images.hommik.example/' + randomUUID() + '.png';
let key = '',
  payload: Record<string, unknown> = {},
  png: Uint8Array<ArrayBuffer>;
const imageResponse = () => new Response(png, { headers: { 'Content-Type': 'image/png' } });
beforeAll(async () => {
  png = Uint8Array.from(
    await sharp({
      create: { width: 96, height: 96, channels: 3, background: '#668866' },
    })
      .png()
      .toBuffer(),
  );
  const fetcher = vi.spyOn(upstream, 'publicFetch').mockImplementation(async () => imageResponse());
  try {
    await publicImage(url, { w: 64 });
  } finally {
    fetcher.mockRestore();
  }
  const rows = await db.apiCache.findMany({ where: { key: { startsWith: 'images:v35:real:' } } });
  const row = rows.find((row) => (row.payload as Record<string, unknown>).url === url)!;
  key = row.key;
  payload = row.payload as Record<string, unknown>;
  await db.apiCache.delete({ where: { key } });
});
afterEach(() => {
  vi.restoreAllMocks();
  config.IMAGE_CACHE_MAX_ENTRIES = limit;
});
afterAll(async () => {
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'images:v35:' } } });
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
  vi.spyOn(upstream, 'publicFetch').mockRejectedValue(new Error('Offline'));
  await expect(publicImage(url, { w: 64 })).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE' });
});
it('bounds persistent public variants to the configured entry count', async () => {
  config.IMAGE_CACHE_MAX_ENTRIES = 16;
  vi.spyOn(upstream, 'publicFetch').mockImplementation(async () => imageResponse());
  await Promise.all(
    Array.from({ length: 20 }, (_, i) => publicImage(url + '?variant=' + i, { w: 32 })),
  );
  expect(
    await db.apiCache.count({ where: { key: { startsWith: 'images:v35:real:' } } }),
  ).toBeLessThanOrEqual(16);
});
