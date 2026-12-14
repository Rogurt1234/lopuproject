import { expect, it, beforeAll, afterAll, vi } from 'vitest';
import { DateTime } from 'luxon';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { config } from '../src/config.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { buildIndexHeatmap, indexHeatmap } from '../src/services/index-heatmaps.js';
import { indexReference, parseIndexComposition } from '../src/services/index-references.js';
import {
  indexCacheTtl,
  parseNasdaqIndexQuotes,
  parseSparkIndexQuotes,
} from '../src/services/index-quotes.js';
import { indexHeatmapSchema } from '../src/api/index-heatmap-types.js';
import { TwelveDataProvider } from '../src/services/twelvedata-provider.js';
import { licensedCacheKey } from '../src/services/market-policy.js';
const viewer = authenticatedRequests(),
  app = createApp();
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  await db.$disconnect();
});
it.each([
  ['sp500', 503],
  ['eurostoxx50', 50],
  ['omxt', 18],
] as const)('returns all %s constituents through the authenticated route', async (index, count) => {
  const value = indexHeatmapSchema.parse(
    (
      await viewer(app)
        .get('/api/v1/markets/heatmap?index=' + index)
        .expect(200)
    ).body,
  );
  expect(value.constituentCount).toBe(count);
  expect(value.sectors.flatMap((sector) => sector.symbols)).toHaveLength(count);
  expect(
    value.sectors.every((sector) => sector.symbols.every((row) => !row.live && row.delayed)),
  ).toBe(true);
});
it('ranks exactly100 only with complete caps and calculates others from the remaining securities', async () => {
  const reference = await indexReference('sp500'),
    rows = reference.constituents.map((r, i) => ({
      symbol: r.symbol,
      price: 10,
      changePct: i % 2 ? 2 : -1,
      marketCap: (503 - i) * 1000,
      observedAt: new Date().toISOString(),
      stale: false,
    }));
  const result = buildIndexHeatmap(reference, rows),
    others = result.sectors.flatMap((sector) => (sector.others ? [sector.others] : []));
  expect(result.top100Complete).toBe(true);
  expect(
    result.sectors.flatMap((sector) => sector.symbols).filter((row) => row.isTop100),
  ).toHaveLength(100);
  expect(others.reduce((sum, row) => sum + row.count, 0)).toBe(403);
  const rest = rows.slice(100),
    weighted =
      rest.reduce((sum, row) => sum + row.marketCap * row.changePct, 0) /
      rest.reduce((sum, row) => sum + row.marketCap, 0);
  expect(
    others.reduce((sum, row) => sum + row.marketCap! * row.changePct!, 0) /
      others.reduce((sum, row) => sum + row.marketCap!, 0),
  ).toBeCloseTo(weighted, 10);
  rows[0]!.marketCap = 0;
  const partial = buildIndexHeatmap(reference, rows);
  expect(partial.top100Complete).toBe(false);
  expect(
    partial.sectors.every(
      (sector) => sector.others === null && sector.symbols.every((row) => row.isTop100 === null),
    ),
  ).toBe(true);
});
it('does not make missing prices zero or remove their names', async () => {
  const value = buildIndexHeatmap(await indexReference('eurostoxx50'), []);
  expect(value.available).toBe(false);
  expect(value.constituentCount).toBe(50);
  expect(value.pricedCount).toBe(0);
  expect(value.sectors.flatMap((sector) => sector.symbols).every((row) => row.price === null)).toBe(
    true,
  );
});
it('parses one US batch including share-class aliases and no-data cells', () => {
  const rows = parseNasdaqIndexQuotes({
    data: {
      rows: [
        { symbol: 'BRK/B', lastsale: '$499.20', pctchange: '-0.5%', marketCap: '1000000' },
        { symbol: 'X', lastsale: 'N/A', pctchange: 'N/A', marketCap: null },
      ],
    },
  });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    symbol: 'BRK.B',
    price: 499.2,
    changePct: -0.5,
    marketCap: 1000000,
  });
});
it('parses EU spark batches without assuming a cap or exchange currency', () => {
  const rows = parseSparkIndexQuotes({
    spark: {
      result: [
        {
          symbol: 'ADS.DE',
          response: [
            {
              meta: {
                regularMarketPrice: 100,
                regularMarketTime: 1796401800,
                previousClose: 80,
                currency: 'EUR',
              },
            },
          ],
        },
        {
          symbol: 'BAD',
          response: [
            { meta: { regularMarketPrice: 100, regularMarketTime: 1796401800, currency: 'USD' } },
          ],
        },
      ],
    },
  });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ symbol: 'ADS.DE', price: 100, changePct: 25, marketCap: null });
});
it('uses minute caching during regular sessions and longer outside including DST offsets', () => {
  expect(indexCacheTtl('sp500', DateTime.fromISO('2026-03-09T14:00:00Z'))).toBe(60000);
  expect(indexCacheTtl('sp500', DateTime.fromISO('2026-03-07T14:00:00Z'))).toBe(900000);
  expect(indexCacheTtl('omxt', DateTime.fromISO('2026-10-26T08:30:00Z'))).toBe(60000);
});
it('refuses truncated or ambiguous constituent refreshes', async () => {
  expect(() =>
    parseIndexComposition(
      'sp500',
      'Symbol,Security,GICS Sector\nA,Only One,Technology',
      awaitedReference,
    ),
  ).toThrow();
  const previous = await indexReference('eurostoxx50');
  expect(() =>
    parseIndexComposition(
      'eurostoxx50',
      '<table><tr><th>Ticker</th><th>Name</th><th>Sector</th></tr></table>',
      previous,
    ),
  ).toThrow();
});
const awaitedReference = {
  id: 'sp500' as const,
  asOf: '2026-12-05',
  observedAt: '2026-12-05T00:00:00Z',
  sources: [],
  constituents: [],
};
it('does not expose personal-use cached quotes in commercial mode without a licence', async () => {
  const saved = {
    MOCK_MODE: config.MOCK_MODE,
    MARKET_DATA_COMMERCIAL: config.MARKET_DATA_COMMERCIAL,
    TWELVE_DATA_KEY: config.TWELVE_DATA_KEY,
  };
  const network = vi.fn<typeof fetch>().mockRejectedValue(new Error('No external access'));
  Object.assign(config, { MOCK_MODE: false, MARKET_DATA_COMMERCIAL: true, TWELVE_DATA_KEY: '' });
  vi.stubGlobal('fetch', network);
  try {
    const value = await indexHeatmap('sp500');
    expect(value.available).toBe(false);
    expect(value.reason).toBe('MARKET_KEY_REQUIRED');
    expect(value.pricedCount).toBe(0);
    expect(network).not.toHaveBeenCalled();
  } finally {
    Object.assign(config, saved);
    vi.unstubAllGlobals();
  }
});
it('fetches approved symbols in one batch and reuses their individual minute caches', async () => {
  const saved = {
    MOCK_MODE: config.MOCK_MODE,
    MARKET_DATA_COMMERCIAL: config.MARKET_DATA_COMMERCIAL,
    TWELVE_DATA_KEY: config.TWELVE_DATA_KEY,
    TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED: config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED,
    TWELVE_DATA_LICENSED_SYMBOLS: config.TWELVE_DATA_LICENSED_SYMBOLS,
    TWELVE_DATA_MIN_INTERVAL_MS: config.TWELVE_DATA_MIN_INTERVAL_MS,
  };
  Object.assign(config, {
    MOCK_MODE: false,
    MARKET_DATA_COMMERCIAL: true,
    TWELVE_DATA_KEY: 'isolated-batch-test-key',
    TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED: true,
    TWELVE_DATA_LICENSED_SYMBOLS: 'AAPL,MSFT',
    TWELVE_DATA_MIN_INTERVAL_MS: 0,
  });
  const raw = (symbol: string) => ({
    symbol,
    name: symbol,
    exchange: 'NASDAQ',
    currency: 'USD',
    close: '100',
    previous_close: '80',
    percent_change: '25',
  });
  const network = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(JSON.stringify({ AAPL: raw('AAPL'), MSFT: raw('MSFT') })));
  vi.stubGlobal('fetch', network);
  const keys = ['AAPL', 'MSFT'].map((symbol) => licensedCacheKey('quote', symbol));
  try {
    const instruments = await db.instrument.findMany({
      where: { symbol: { in: ['AAPL', 'MSFT'] } },
    });
    expect(instruments).toHaveLength(2);
    const provider = new TwelveDataProvider();
    await provider.quotes(instruments, 60000);
    await provider.quotes(instruments, 60000);
    expect(network).toHaveBeenCalledTimes(1);
    expect(new URL(String(network.mock.calls[0]![0])).searchParams.get('symbol')).toBe('AAPL,MSFT');
    expect(await db.apiCache.count({ where: { key: { in: keys }, origin: 'real' } })).toBe(2);
  } finally {
    await db.apiCache.deleteMany({ where: { key: { in: keys } } });
    Object.assign(config, saved);
    vi.unstubAllGlobals();
  }
});
