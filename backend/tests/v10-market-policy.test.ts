import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, beforeEach, afterAll, it, expect, vi } from 'vitest';
import fixture from './fixtures/twelvedata-format.json' with { type: 'json' };
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { marketQuotes, legacyQuoteFor, marketDetail } from '../src/services/market-data.js';
import {
  marketCandles,
  loadChart,
  legacyLoadChart,
  chartPayloadSchema,
} from '../src/services/market-candles.js';
import { marketProfile, legacyMarketProfile } from '../src/services/market-insights.js';
import { marketProvider } from '../src/services/market-provider.js';
import {
  approvedMarketSamples,
  licensedCacheKey,
  marketPolicyId,
  permittedPriceTick,
  marketSafeDigest,
  marketSafeNotification,
  purgeLicensedMarketData,
} from '../src/services/market-policy.js';
import { commodities } from '../src/services/signals/commodities.js';
import { featureCatalog } from '../src/services/catalogs.js';
import { publishPriceTick } from '../src/services/stream.js';
import { LiveMarketService } from '../src/services/market-live.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  network = vi.fn<typeof fetch>();
const saved = {
  MOCK_MODE: config.MOCK_MODE,
  MARKET_DATA_PROVIDER: config.MARKET_DATA_PROVIDER,
  MARKET_DATA_COMMERCIAL: config.MARKET_DATA_COMMERCIAL,
  TWELVE_DATA_KEY: config.TWELVE_DATA_KEY,
  TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED: config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED,
  TWELVE_DATA_LICENSED_SYMBOLS: config.TWELVE_DATA_LICENSED_SYMBOLS,
  TWELVE_DATA_MIN_INTERVAL_MS: config.TWELVE_DATA_MIN_INTERVAL_MS,
};
const record = (endpoint: string) => fixture.records.find((r) => r.endpoint === endpoint)!.data;
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal('fetch', network.mockRejectedValue(new Error('No external network')));
  await seed();
  await loadFixtures();
}, 60000);
beforeEach(() => {
  Object.assign(config, {
    MOCK_MODE: false,
    MARKET_DATA_COMMERCIAL: true,
    MARKET_DATA_PROVIDER: 'legacy',
    TWELVE_DATA_KEY: 'test-display-contract-key',
    TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED: true,
    TWELVE_DATA_LICENSED_SYMBOLS: 'AAPL',
    TWELVE_DATA_MIN_INTERVAL_MS: 0,
  });
  network.mockReset().mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    expect(url.hostname).toBe('api.twelvedata.com');
    expect(new Headers(init?.headers).get('authorization')).toBe(
      'apikey test-display-contract-key',
    );
    const data = structuredClone(record(url.pathname.slice(1)));
    if (!data) throw new Error('Unverified endpoint');
    if ('values' in data && Array.isArray(data.values)) {
      let day = new Date();
      data.values = data.values.map((row) => {
        while ([0, 6].includes(day.getUTCDay())) day = new Date(+day - 86400000);
        const value = { ...row, datetime: day.toISOString().slice(0, 10) };
        day = new Date(+day - 86400000);
        return value;
      });
    }
    return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
  });
});
afterAll(async () => {
  Object.assign(config, saved);
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('blocks restricted providers, legacy caches and commodity caches when permission is missing', async () => {
  config.TWELVE_DATA_KEY = '';
  for (const path of [
    '/markets?symbols=AAPL',
    '/markets/AAPL/profile',
    '/markets/AAPL/candles?range=1M',
    '/markets/AAPL?range=1M',
  ])
    await viewerRequest(app)
      .get('/api/v1' + path)
      .expect(503);
  expect((await featureCatalog()).features.find((f) => f.id === 'markets')!.sample).toBeNull();
  const data = await commodities();
  expect(data.items.every((i) => i.price === null && !i.available)).toBe(true);
  expect(network).not.toHaveBeenCalled();
});
it('requires written display approval and a symbol allowlist; a demo key never qualifies', async () => {
  config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED = false;
  await expect(marketProfile('AAPL')).rejects.toMatchObject({
    code: 'MARKET_DISPLAY_LICENSE_REQUIRED',
  });
  config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED = true;
  config.TWELVE_DATA_LICENSED_SYMBOLS = '';
  await expect(marketProfile('AAPL')).rejects.toMatchObject({
    code: 'MARKET_DISPLAY_LICENSE_REQUIRED',
  });
  config.TWELVE_DATA_LICENSED_SYMBOLS = 'AAPL';
  config.TWELVE_DATA_KEY = 'demo';
  await expect(marketProfile('AAPL')).rejects.toMatchObject({ code: 'MARKET_KEY_REQUIRED' });
  expect(network).not.toHaveBeenCalled();
});
it('normalizes the verified provider formats, stores candles with entitlement provenance and never uses Yahoo', async () => {
  expect(marketProvider().id).toBe('twelvedata');
  const quotes = await marketQuotes(['AAPL']);
  expect(quotes.quotes[0]!.price).toBe(100.5);
  const chart = await loadChart('AAPL', '1M', '1d');
  expect(chartPayloadSchema.parse(chart.data).candles).toHaveLength(5);
  expect(chart.data.provider).toBe('twelvedata');
  expect(chart.data.dividendsAvailable).toBe(false);
  const stored = await db.marketCandle.findMany({
    where: { symbol: 'AAPL', provider: 'twelvedata:' + marketPolicyId() },
  });
  expect(stored).toHaveLength(5);
  const profile = await marketProfile('AAPL', 'et');
  expect(profile.provider).toBe('twelvedata');
  expect(profile.sector).toBe('Tehnoloogia');
  expect(profile.marketCap).toBe(1000000000);
  expect(profile.peRatio).toBe(20);
  expect(profile.dividendYield).toBeCloseTo(0.02);
  expect((await approvedMarketSamples(['AAPL']))[0]!.payload).toMatchObject({
    symbol: 'AAPL',
    price: 100.5,
  });
  await expect(marketCandles('LHV1T', '1M')).rejects.toMatchObject({
    code: 'MARKET_SYMBOL_NOT_LICENSED',
  });
  expect(
    network.mock.calls.every(([input]) => new URL(String(input)).hostname === 'api.twelvedata.com'),
  ).toBe(true);
});
it('guards direct legacy entry points and disables the free trade websocket', async () => {
  await expect(legacyQuoteFor('AAPL')).rejects.toMatchObject({ code: 'MARKET_PROVIDER_DISABLED' });
  await expect(legacyLoadChart('AAPL', '1D')).rejects.toMatchObject({
    code: 'MARKET_PROVIDER_DISABLED',
  });
  await expect(legacyMarketProfile('AAPL')).rejects.toMatchObject({
    code: 'MARKET_PROVIDER_DISABLED',
  });
  const factory = vi.fn(() => {
      throw new Error('Free websocket must stay disabled');
    }),
    service = new LiveMarketService(factory);
  try {
    await service.start({ poll: false });
    expect(factory).not.toHaveBeenCalled();
  } finally {
    service.stop();
  }
  expect(network).not.toHaveBeenCalled();
});
it('filters old price stream records and hides portfolio values from an incompatible digest policy', async () => {
  const tick = {
    symbol: 'AAPL',
    price: 350,
    currency: 'USD',
    time: new Date().toISOString(),
    live: false,
    provider: 'yahoo',
    updatedAt: new Date().toISOString(),
    stale: false,
  };
  expect(permittedPriceTick(tick)).toBe(false);
  expect(permittedPriceTick({ ...tick, provider: 'twelvedata' })).toBe(true);
  expect(permittedPriceTick({ ...tick, provider: 'twelvedata', symbol: 'LHV1T' })).toBe(false);
  const before = await db.streamMessage.count();
  expect(await publishPriceTick(tick)).toBeNull();
  expect(await db.streamMessage.count()).toBe(before);
  const content = { portfolioChangeEur: 100, unavailable: [] };
  expect(marketSafeDigest(content, 'legacy')).toEqual({
    portfolioChangeEur: null,
    unavailable: ['portfolio'],
  });
  expect(marketSafeDigest(content, marketPolicyId())).toEqual(content);
  const notification = {
    type: 'price',
    title: 'AAPL 100 USD',
    body: 'above 90',
    data: { symbol: 'AAPL', price: 100, currency: 'USD', observedAt: new Date().toISOString() },
  };
  expect(marketSafeNotification(notification)).toMatchObject({
    title: 'Turuandmed pole saadaval / Market data unavailable',
    body: '',
    data: { symbol: 'AAPL', unavailable: true },
  });
  const approved = {
    ...notification,
    data: { ...notification.data, provider: 'twelvedata', marketDataPolicy: marketPolicyId() },
  };
  expect(marketSafeNotification(approved)).toEqual(approved);
  expect(marketSafeNotification({ ...notification, data: { finalCentsKwh: 20 } })).toEqual({
    ...notification,
    data: { finalCentsKwh: 20 },
  });
});
it('uses only bounded approved stale data and isolates changed credentials/entitlements', async () => {
  const key = licensedCacheKey('quote', 'AAPL');
  await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(0) } });
  network.mockRejectedValue(new Error('Provider failed'));
  const cached = await marketQuotes(['AAPL']);
  expect(cached.stale).toBe(true);
  expect(cached.quotes[0]!.price).toBe(100.5);
  await db.apiCache.update({
    where: { key },
    data: { fetchedAt: new Date(Date.now() - 2 * 86400000) },
  });
  await expect(marketQuotes(['AAPL'])).rejects.toMatchObject({ status: 503 });
  config.TWELVE_DATA_KEY = 'changed-key';
  expect(licensedCacheKey('quote', 'AAPL')).not.toBe(key);
  expect(await approvedMarketSamples(['AAPL'])).toEqual([]);
  await expect(marketCandles('AAPL', '1M')).rejects.toMatchObject({ status: 503 });
  await expect(marketDetail('AAPL', '1M')).rejects.toMatchObject({ status: 503 });
});
it('purges expired licensed caches without deleting unrelated development caches', async () => {
  const key = 'market:licensed:expired-policy:quote:AAPL',
    fetchedAt = new Date(Date.now() - 2 * 86400000);
  await db.apiCache.create({
    data: { key, payload: { price: 1 }, fetchedAt, expiresAt: fetchedAt, origin: 'real' },
  });
  const normal = await db.apiCache.count({ where: { key: { startsWith: 'market:v2:' } } });
  expect((await purgeLicensedMarketData()).caches).toBeGreaterThan(0);
  expect(await db.apiCache.findUnique({ where: { key } })).toBeNull();
  expect(await db.apiCache.count({ where: { key: { startsWith: 'market:v2:' } } })).toBe(normal);
});
it('honours HTTP rate-limit cooldowns without retrying or contacting a fallback provider', async () => {
  config.TWELVE_DATA_KEY = 'rate-limit-test-key';
  network.mockResolvedValue(new Response('', { status: 429, headers: { 'retry-after': '120' } }));
  await expect(marketQuotes(['AAPL'])).rejects.toMatchObject({ status: 503 });
  expect(network).toHaveBeenCalledTimes(1);
  await expect(marketProfile('AAPL')).rejects.toMatchObject({ status: 503 });
  expect(network).toHaveBeenCalledTimes(1);
});
