import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { afterEach, expect, it } from 'vitest';
import { z } from 'zod';
import { db } from '../src/db/client.js';
import { cached, writeCache } from '../src/services/cache.js';
import { config } from '../src/config.js';
import { forecastService } from '../src/services/forecast/service.js';
const schema = z.object({ value: z.number() });
const keys: string[] = [];
const key = () => {
  const value = 'outage-test:' + randomUUID();
  keys.push(value);
  return value;
};
afterEach(async () => {
  await db.apiCache.deleteMany({ where: { key: { in: keys.splice(0) } } });
});
it('preserves the persisted real observation when a real upstream is killed mid-request', async () => {
  const cacheKey = key(),
    fetchedAt = await writeCache(cacheKey, { value: 42 }, -1);
  const original = {
    FORECAST_SERVICE_URL: config.FORECAST_SERVICE_URL,
    FORECAST_SERVICE_TOKEN: config.FORECAST_SERVICE_TOKEN,
    FORECAST_ENABLED: config.FORECAST_ENABLED,
    MOCK_MODE: config.MOCK_MODE,
  };
  let requests = 0;
  const provider = createServer(() => {
    requests++;
    provider.closeAllConnections();
    provider.close();
  });
  provider.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => provider.once('listening', resolve));
  const address = provider.address();
  if (!address || typeof address === 'string') throw new Error('Test provider missing');
  Object.assign(config, {
    FORECAST_SERVICE_URL: `http://127.0.0.1:${address.port}`,
    FORECAST_SERVICE_TOKEN: 'isolated-fault-provider-token-over-32-characters',
    FORECAST_ENABLED: true,
    MOCK_MODE: false,
  });
  try {
    const result = await cached(cacheKey, 1000, schema.parse, () =>
      forecastService('/accuracy', schema.parse),
    );
    expect(requests).toBe(1);
    expect(result).toEqual({
      data: { value: 42 },
      updatedAt: fetchedAt.toISOString(),
      stale: true,
    });
    expect((await db.apiCache.findUniqueOrThrow({ where: { key: cacheKey } })).payload).toEqual({
      value: 42,
    });
  } finally {
    Object.assign(config, original);
    provider.closeAllConnections();
    await new Promise<void>((resolve) => provider.close(() => resolve()));
  }
});
it('refreshes corrupt persisted payloads instead of returning validation errors to the client', async () => {
  const cacheKey = key();
  await writeCache(cacheKey, { invalid: true }, 60000);
  expect((await cached(cacheKey, 60000, schema.parse, async () => ({ value: 7 }))).data).toEqual({
    value: 7,
  });
});
it('returns persisted stale data within three seconds even if refresh never completes', async () => {
  const cacheKey = key();
  await writeCache(cacheKey, { value: 9 }, -1);
  const started = performance.now();
  const result = await cached(cacheKey, 1000, schema.parse, () => new Promise<never>(() => {}));
  expect(result.stale).toBe(true);
  expect(result.data.value).toBe(9);
  expect(performance.now() - started).toBeLessThan(3000);
});
