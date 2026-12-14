import { beforeAll, beforeEach, afterEach, afterAll, describe, it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadChart, marketCandles, marketObservation } from '../src/services/market-candles.js';
import { marketProfile, marketHeatmap, marketMovers } from '../src/services/market-insights.js';
import { historicalFx, whatIf } from '../src/services/investments.js';
import { backfillGeotags } from '../src/services/geotagging.js';
import { clusterStories } from '../src/services/stories.js';
import { synchronizeEvents, getEvents } from '../src/services/events.js';
import { ingestFeed } from '../src/services/news.js';
import { recordUpstream } from '../src/services/monitoring.js';
import { runBackgroundJob } from '../src/lib/job-context.js';
import {
  parseCapitalization,
  parseBalticDaily,
  parseTallinnSession,
  balticObservation,
} from '../src/services/baltic-data.js';
import { beforeTallinnOpen } from '../src/services/index-heatmaps.js';
const mock = vi.fn<typeof fetch>(),
  json = (value: unknown) =>
    new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
const now = Math.floor(Date.now() / 1000),
  start = now - 3600;
function chart(currency = 'USD', timestamps = [start, now]) {
  return {
    chart: {
      result: [
        {
          meta: {
            currency,
            regularMarketPrice: 110,
            regularMarketTime: now,
            previousClose: 100,
            regularMarketChangePercent: 10,
            regularMarketVolume: 300,
            fiftyTwoWeekLow: 60,
            fiftyTwoWeekHigh: 130,
            longName: 'Provider company',
          },
          timestamp: timestamps,
          indicators: {
            quote: [
              {
                open: [100, 105],
                high: [108, 112],
                low: [99, 104],
                close: [105, 110],
                volume: [100, 200],
              },
            ],
          },
          events: {
            dividends: { cash: { date: timestamps[1]!, amount: 2 } },
            splits: { split: { date: timestamps[0]!, numerator: 4, denominator: 1 } },
          },
        },
      ],
    },
  };
}
beforeAll(async () => {
  await seed();
});
beforeEach(async () => {
  mock.mockReset();
  vi.stubGlobal('fetch', mock);
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'v3:' } } });
  await db.marketCandle.deleteMany();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await db.$disconnect();
});
describe('verified real-provider adapters with deterministic wire responses', () => {
  it('stores valid empty country JSON when SQL inserts rely on the database default', async () => {
    const id = 'v3-sql-default',
      now = new Date();
    await db.$executeRaw`INSERT INTO "Article" ("id", "sourceId", "guid", "title", "summary", "url", "publishedAt", "fetchedAt") VALUES (${id}, ${'err-en'}, ${id}, ${'Reference test'}, ${'Database default'}, ${'https://example.invalid/v3-sql-default'}, ${now}, ${now})`;
    try {
      expect((await db.article.findUniqueOrThrow({ where: { id } })).countries).toEqual([]);
    } finally {
      await db.article.delete({ where: { id } });
    }
  });
  it('persists concurrent background feed and candle refreshes without competing SQLite writers', async () => {
    const sources = await db.newsSource.findMany({ where: { id: { in: ['err-en', 'bbc'] } } });
    await db.apiCache.deleteMany({
      where: { key: { in: sources.map((source) => `rss:${source.id}`) } },
    });
    const body = chart(),
      result = body.chart.result[0]!;
    result.timestamp = Array.from({ length: 120 }, (_, index) => now - (120 - index) * 60);
    result.indicators.quote = [
      {
        open: Array(120).fill(100) as number[],
        high: Array(120).fill(110) as number[],
        low: Array(120).fill(90) as number[],
        close: Array(120).fill(105) as number[],
        volume: Array(120).fill(20) as number[],
      },
    ];
    mock.mockImplementation(async (input) => {
      const source = sources.find((item) => item.feedUrl === String(input));
      if (!source) return json(body);
      const items = Array.from({ length: 120 }, (_, index) => {
        const title = createHash('sha256').update(String(index)).digest('hex');
        return `<item><guid>write-race-${source.id}-${index}</guid><title>Report ${title} analysis</title><description>Concurrent ingestion verification.</description><link>https://example.invalid/write-race/${source.id}/${index}</link><pubDate>${new Date().toUTCString()}</pubDate></item>`;
      }).join('');
      return new Response(
        `<rss version="2.0"><channel><title>Concurrency</title>${items}</channel></rss>`,
      );
    });
    try {
      const [feeds, candles] = await runBackgroundJob('provider-persistence-test', () =>
        Promise.all([
          Promise.all(sources.map(ingestFeed)),
          marketCandles('IBM', '1D'),
          recordUpstream('concurrent.test', true),
        ]),
      );
      expect(feeds.every((feed) => !feed.stale)).toBe(true);
      expect(candles.stale).toBe(false);
      expect(candles.candles).toHaveLength(120);
      expect(
        await db.article.count({
          where: { url: { startsWith: 'https://example.invalid/write-race/' } },
        }),
      ).toBe(240);
      for (const source of sources)
        expect(
          (
            await db.feedFetch.findFirst({
              where: { sourceId: source.id },
              orderBy: { startedAt: 'desc' },
            })
          )?.status,
        ).toBe('success');
    } finally {
      await db.article.deleteMany({
        where: { url: { startsWith: 'https://example.invalid/write-race/' } },
      });
    }
  });
  it('uses published Tallinn session changes and the local opening time', () => {
    const date = '2026-12-11';
    const row = (symbol: string, change: string) =>
      `<tr><td>Stock</td><td>${symbol}</td><td>0.602</td><td></td><td>${change}</td></tr>`;
    const report = (rows: string) =>
      `<input type="text" name="date" data-value="${date}"><table>${rows}</table>`;
    expect(parseTallinnSession(report(row('TAL1T', '')), date)).toBeNull();
    expect(parseTallinnSession(report(row('TAL1T', '-0.33')), '2026-12-14')).toBeNull();
    expect(
      parseTallinnSession(
        report(row('TAL1T', '-0.33') + row('LHV1T', '') + row('EFT1T', '0')),
        date,
      ),
    ).toEqual({
      date,
      rows: [
        { symbol: 'TAL1T', price: 0.602, changePct: -0.33 },
        { symbol: 'LHV1T', price: 0.602, changePct: null },
        { symbol: 'EFT1T', price: 0.602, changePct: 0 },
      ],
    });
    expect(beforeTallinnOpen(DateTime.fromISO('2026-12-14T07:59:59Z'))).toBe(true);
    expect(beforeTallinnOpen(DateTime.fromISO('2026-12-14T08:00:00Z'))).toBe(false);
    expect(beforeTallinnOpen(DateTime.fromISO('2026-07-06T07:00:00Z'))).toBe(false);
    expect(beforeTallinnOpen(DateTime.fromISO('2026-12-13T10:00:00Z'))).toBe(true);
  });
  it('parses real Baltic table layouts, supplies EUR caps and a dated poll fallback', async () => {
    const caps =
        '<table><th>2026-11-27 CAP. €</th><tr><td>Tallink Grupp TAL1T</td><td>TLN</td><td>453,000,000</td><td>454,512,715.95</td><td>+0.33</td></tr></table>',
      daily =
        '<table><tr><td>Tallink Grupp</td><td>TAL1T</td><td>0.607</td><td></td><td></td><td></td><td></td><td>1</td><td>100</td><td></td><td>0.605</td><td>CON</td></tr></table>';
    expect(parseCapitalization(caps)[0]!.marketCap).toBe(454512715.95);
    expect(parseBalticDaily(daily)[0]!.sector).toBe('Consumer Discretionary');
    expect(() => parseCapitalization('<table/>')).toThrow();
    expect(() => parseBalticDaily('<table/>')).toThrow();
    mock.mockImplementation(async (input) =>
      String(input).includes('capitalization')
        ? new Response(caps)
        : String(input).includes('/statistics/en/shares')
          ? new Response(daily)
          : new Response('{}', { status: 404 }),
    );
    const profile = await marketProfile('TAL1T');
    expect(profile.marketCap).toBe(454512715.95);
    expect(profile.currency).toBe('EUR');
    const observation = await balticObservation('TAL1T');
    expect(observation).toMatchObject({
      price: 0.607,
      live: false,
      time: '2026-11-27T00:00:00.000Z',
    });
    expect((await marketObservation('TAL1T')).provider).toBe('nasdaq-baltic-daily');
    await expect(balticObservation('MISSING')).rejects.toThrow();
  });
  it('maps and persists actual OHLC rather than backend quote buckets and reuses cache', async () => {
    mock.mockImplementation(async () => json(chart()));
    const data = await marketCandles('AAPL', '1D');
    expect(data.provider).toBe('yahoo');
    expect(data.candles).toHaveLength(2);
    expect(data.candles[0]).toMatchObject({
      open: 100,
      high: 108,
      low: 99,
      close: 105,
      volume: 100,
    });
    expect(await db.marketCandle.count({ where: { symbol: 'AAPL', origin: 'real' } })).toBe(2);
    await marketCandles('AAPL', '1D');
    expect(mock).toHaveBeenCalledTimes(1);
    expect((await marketObservation('AAPL')).live).toBe(false);
  });
  it('aggregates weekly bars from daily provider candles and preserves corporate actions', async () => {
    mock.mockImplementation(async () =>
      json(
        chart('USD', [
          Date.parse('2026-11-23T14:30:00Z') / 1000,
          Date.parse('2026-11-24T14:30:00Z') / 1000,
        ]),
      ),
    );
    const result = await loadChart('MSFT', '1Y', '1wk');
    expect(result.data.candles).toHaveLength(1);
    expect(result.data.candles[0]).toMatchObject({ open: 100, close: 110, volume: 300 });
    expect(result.data.dividendsAvailable).toBe(true);
    expect(result.data.splits[0]!.numerator).toBe(4);
    expect(String(mock.mock.calls[0]![0])).toContain('interval=1d');
  });
  it('uses stored real candles when a raw cache entry was evicted, and rejects fixture storage in real mode', async () => {
    mock.mockImplementation(async () => json(chart()));
    await marketCandles('IBM', '1D');
    await db.apiCache.deleteMany({ where: { key: { startsWith: 'v3:chart:IBM' } } });
    mock.mockRejectedValue(new Error('Provider offline'));
    expect((await marketCandles('IBM', '1D')).stale).toBe(true);
    const environment = config.NODE_ENV;
    config.NODE_ENV = 'production';
    try {
      await db.marketCandle.updateMany({ where: { symbol: 'IBM' }, data: { origin: 'fixture' } });
      await expect(marketCandles('IBM', '1D')).rejects.toMatchObject({ status: 503 });
    } finally {
      config.NODE_ENV = environment;
    }
  });
  it('keeps the last stored session available after market-closed days and API-cache eviction', async () => {
    const observedAt = DateTime.utc()
      .minus({ days: 3 })
      .startOf('day')
      .plus({ hours: 16 })
      .toSeconds();
    mock.mockResolvedValue(json(chart('USD', [observedAt, observedAt + 900])));
    await loadChart('GOOGL', '1D');
    await db.apiCache.deleteMany({ where: { key: { startsWith: 'v3:chart:GOOGL:' } } });
    mock.mockRejectedValue(new Error('Offline'));
    const result = await marketCandles('GOOGL', '1D');
    expect(result.stale).toBe(true);
    expect(result.candles).toHaveLength(2);
    expect(result.candles[0]!.time).toBe(new Date(observedAt * 1000).toISOString());
  });
  it('returns explicit unavailable/unknown errors rather than fabricating history', async () => {
    mock.mockRejectedValue(new Error('Offline'));
    await expect(marketCandles('META', '1M')).rejects.toMatchObject({ status: 503 });
    await expect(marketCandles('NOT-LISTED', '1M')).rejects.toMatchObject({ status: 404 });
  });
  it('combines free screener/summary fundamentals with chart metadata and correct yield units', async () => {
    mock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/chart/')) return json(chart());
      if (url.includes('api/screener'))
        return json({
          data: { rows: [{ symbol: 'AAPL', marketCap: '1000000', sector: 'Technology' }] },
        });
      if (url.includes('/summary'))
        return json({
          data: {
            summaryData: {
              Sector: { value: 'Technology' },
              MarketCap: { value: '1,100,000' },
              Yield: { value: '1.5%' },
            },
          },
        });
      return json({
        finance: {
          result: [
            {
              quotes: [{ symbol: 'AAPL', marketCap: 1000000, trailingPE: 22, dividendYield: 1.5 }],
            },
          ],
        },
      });
    });
    const profile = await marketProfile('AAPL');
    expect(profile.marketCap).toBe(1100000);
    expect(profile.peRatio).toBe(22);
    expect(profile.dividendYield).toBe(0.015);
    expect(profile.fiftyTwoWeekLow).toBe(60);
    expect(profile.provider).toBe('nasdaq+yahoo');
  });
  it('keeps nested provider fallback stale across profile cache hits without resetting its timestamp', async () => {
    mock.mockImplementation(async (input) =>
      String(input).includes('/chart/') ? json(chart('EUR')) : new Response('{}', { status: 403 }),
    );
    await loadChart('ASML.AS', '1D');
    const observedAt = new Date(Date.now() - 3600_000);
    await db.apiCache.update({
      where: { key: 'v3:chart:ASML.AS:1D:5m' },
      data: { expiresAt: new Date(0), fetchedAt: observedAt },
    });
    mock.mockRejectedValue(new Error('Offline'));
    const first = await marketProfile('ASML.AS');
    expect(first.stale).toBe(true);
    expect(first.updatedAt).toBe(observedAt.toISOString());
    expect(first).not.toHaveProperty('sourceStale');
    expect(first).not.toHaveProperty('sourceUpdatedAt');
    const calls = mock.mock.calls.length;
    expect(await marketProfile('ASML.AS')).toEqual(first);
    expect(mock.mock.calls).toHaveLength(calls);
  });
  it('retains real profile fallback and represents unavailable optional metrics as null', async () => {
    mock.mockImplementation(async (input) =>
      String(input).includes('/chart/') ? json(chart('EUR')) : new Response('{}', { status: 403 }),
    );
    const profile = await marketProfile('MC.PA');
    expect(profile.marketCap).toBeNull();
    expect(profile.peRatio).toBeNull();
    expect(profile.currency).toBe('EUR');
    expect(profile.sector).toBe('Consumer Discretionary');
    await db.apiCache.update({
      where: { key: 'v3:profile:MC.PA' },
      data: { expiresAt: new Date(0) },
    });
    await db.apiCache.deleteMany({ where: { key: { startsWith: 'v3:chart:MC.PA' } } });
    mock.mockRejectedValue(new Error('Offline'));
    expect((await marketProfile('MC.PA')).stale).toBe(true);
  });
  it('converts keyed Finnhub market capitalization in millions and supports missing financial metrics', async () => {
    const key = config.FINNHUB_KEY;
    config.FINNHUB_KEY = 'test-key';
    mock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/chart/')) return json(chart());
      if (url.includes('profile2'))
        return json({ currency: 'USD', marketCapitalization: 2.5, finnhubIndustry: 'Technology' });
      if (url.includes('/stock/metric'))
        return json({ metric: { peTTM: 15, dividendYieldIndicatedAnnual: 2 } });
      return new Response('{}', { status: 403 });
    });
    try {
      const result = await marketProfile('MSFT');
      expect(result.marketCap).toBe(2500000);
      expect(result.peRatio).toBe(15);
      expect(result.dividendYield).toBe(0.02);
      expect(result.provider).toBe('finnhub+yahoo');
    } finally {
      config.FINNHUB_KEY = key;
    }
  });
  it('handles universe snapshots, sector groups, loser/gainer ordering and most-active volume', async () => {
    mock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/chart/')) return json(chart('EUR'));
      if (url.includes('screener/stocks'))
        return json({
          data: { rows: [{ symbol: 'SAP', marketCap: '1000000', sector: 'Technology' }] },
        });
      if (url.includes('predefined')) return json({ finance: { result: [{ quotes: [] }] } });
      if (url.includes('frankfurter'))
        return json({
          base: 'EUR',
          date: '2026-11-27',
          rates: { USD: 2, GBP: 0.8, SEK: 11, NOK: 11, PLN: 4 },
        });
      return new Response('{}', { status: 403 });
    });
    const heatmap = await marketHeatmap('eu');
    expect(heatmap.sectors.length).toBeGreaterThan(0);
    const movers = await marketMovers('eu', 2);
    expect(movers.gainers).toHaveLength(2);
    expect(movers.losers).toEqual([]);
    expect(movers.mostActive).toHaveLength(2);
  });
  it('uses date-specific historical FX, rejects nonexistent historic data, and caches reference dates', async () => {
    const date = DateTime.utc().minus({ days: 10 }).toISODate()!;
    mock.mockImplementation(async () => json({ base: 'EUR', date, rates: { USD: 2 } }));
    const rate = await historicalFx('USD', date);
    expect(rate.rate).toBe(2);
    await historicalFx('USD', date);
    expect(mock).toHaveBeenCalledTimes(1);
    expect((await historicalFx('EUR', date)).rate).toBe(1);
    await expect(historicalFx('USD', '1980-01-01')).rejects.toMatchObject({ status: 422 });
  });
  it('calculates what-if from observed split-adjusted prices and individual cash-dividend FX rates', async () => {
    const purchase = DateTime.utc().minus({ days: 10 }).startOf('day'),
      valuation = DateTime.utc().minus({ days: 1 }).startOf('day'),
      date = purchase.toISODate()!,
      purchaseTime = purchase.toSeconds(),
      valuationTime = valuation.toSeconds();
    mock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/chart/')) return json(chart('USD', [purchaseTime, valuationTime]));
      const requested = /v1\/(\d{4}-\d{2}-\d{2})/.exec(url)?.[1] ?? date;
      return json({ base: 'EUR', date: requested, rates: { USD: requested === date ? 2 : 1 } });
    });
    const result = await whatIf('GOOGL', 1000, date);
    expect(result.shares).toBeCloseTo(2000 / 105);
    expect(result.finalValueEur).toBeCloseTo(result.shares * (110 + 2));
    expect(result.dividendsIncluded).toBe(true);
    expect(result.initialFxRate).toBe(2);
    expect(result.currentFxRate).toBe(1);
    await expect(whatIf('AAPL', 1000, '2099-01-01')).rejects.toMatchObject({ status: 400 });
  });
  it('bootstraps old coverage without claiming a fresh breaking arrival', async () => {
    await db.story.upsert({
      where: { id: 'backfill-old-event' },
      create: { id: 'backfill-old-event', title: 'Kyiv missile attack' },
      update: {},
    });
    for (const [index, sourceId] of ['err-en', 'bbc', 'npr'].entries()) {
      const id = `backfill-old-event-${index}`;
      await db.article.upsert({
        where: { id },
        create: {
          id,
          guid: id,
          url: `https://example.com/${id}`,
          sourceId,
          title: 'Tokyo emergency crews report earthquake damage',
          summary: 'Japan emergency crews respond.',
          publishedAt: new Date(Date.now() - 4 * 3600_000),
          firstSeenAt: new Date(),
          storyId: 'backfill-old-event',
          category: 'world',
          region: 'world',
        },
        update: {},
      });
    }
    await backfillGeotags();
    await clusterStories();
    await synchronizeEvents({ backfill: true });
    const events = await getEvents({ since: '2000-01-01T00:00:00Z' });
    const found = events.events.find((event) =>
      event.articles.some((article) => article.id === 'backfill-old-event-0'),
    )!;
    expect(found).toBeTruthy();
    expect(found.isBreaking).toBe(false);
    const observations = await db.eventOutlet.findMany({ where: { storyId: found.id } });
    expect(observations.every((row) => row.firstSeenAt.getTime() < Date.now() - 3 * 3600_000)).toBe(
      true,
    );
  });
});
