import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import { DateTime } from 'luxon';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import {
  normalizeArticleUrl,
  normalizeTitle,
  titleSimilarity,
} from '../src/lib/news-normalization.js';
import { priceUnits, hourlyAverages } from '../src/services/electricity-pricing.js';
import { dayRange } from '../src/lib/time.js';
import { marketQuotes } from '../src/services/market-data.js';
import known from './fixtures/electricity-2026-11-27.json' with { type: 'json' };

const viewerRequest = authenticatedRequests();

const app = createApp();
beforeAll(async () => {
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  await db.$disconnect();
});
describe('phase 0 regressions', () => {
  it('normalizes tracking, mobile, AMP, protocol, Unicode titles and semantic queries', () => {
    expect(
      normalizeArticleUrl('http://m.example.com/story/amp/?utm_source=x&fbclid=y&id=7#top'),
    ).toBe('https://example.com/story?id=7');
    expect(normalizeArticleUrl('https://example.com/story/?gclid=1&ref=home')).toBe(
      'https://example.com/story',
    );
    expect(normalizeTitle('  ÕÄÖÜ: ŠŽ! ')).toBe('õäöü šž');
    expect(
      titleSimilarity(
        'Estonian parliament approves the new energy policy',
        'Estonian parliament approves the new energy policy!',
      ),
    ).toBe(1);
    expect(titleSimilarity('Energy prices fall', 'A football match in Spain')).toBeLessThan(0.85);
  });
  it('preserves negative prices and derives VAT only from the configured argument', () => {
    expect(priceUnits(-100, 0.24)).toEqual({
      priceEurMwh: -100,
      priceCentsKwh: -10,
      priceCentsKwhWithVat: -12.4,
    });
    expect(priceUnits(50, 0.2).priceCentsKwhWithVat).toBe(6);
  });
  it('matches manually checked dashboard export values and hourly average', () => {
    expect(known.slots).toHaveLength(96);
    expect(known.slots.slice(0, 4).map((slot) => slot.price)).toEqual([
      208.22, 188.09, 176.93, 167.9,
    ]);
    const slots = known.slots.map((slot) => ({
      from: new Date(slot.timestamp * 1000).toISOString(),
      to: new Date((slot.timestamp + 900) * 1000).toISOString(),
      price: slot.price,
    }));
    const hourly = hourlyAverages(slots);
    expect(hourly).toHaveLength(24);
    expect(hourly[0]!.priceEurMwh).toBeCloseTo(185.285);
    expect(hourly[0]!.priceCentsKwhWithVat).toBeCloseTo(22.97534);
    expect(known.slots.reduce((sum, item) => sum + item.price, 0) / 96).toBeCloseTo(208.725625);
  });
  it.each([
    ['2026-03-29', 23],
    ['2026-10-25', 25],
  ] as const)('keeps complete local hours over DST %s', (date, count) => {
    const { start, end } = dayRange('today', DateTime.fromISO(date, { zone: 'Europe/Tallinn' }));
    const slots = Array.from({ length: (end.getTime() - start.getTime()) / 900000 }, (_, i) => ({
      from: new Date(start.getTime() + i * 900000).toISOString(),
      to: new Date(start.getTime() + (i + 1) * 900000).toISOString(),
      price: i,
    }));
    expect(hourlyAverages(slots)).toHaveLength(count);
    expect(new Set(hourlyAverages(slots).map((hour) => hour.from)).size).toBe(count);
  });
  it('pages through 200 timestamp-tied articles with zero duplicate ids', async () => {
    await db.article.createMany({
      data: Array.from({ length: 200 }, (_, i) => ({
        id: `cursor-${i.toString().padStart(3, '0')}`,
        sourceId: 'err-et',
        guid: `cursor-${i}`,
        url: `https://example.com/cursor/${i}`,
        normalizedUrl: `https://example.com/cursor/${i}`,
        normalizedTitle: `pagination ${i}`,
        title: `Pagination ${i}`,
        summary: 'Test',
        publishedAt: new Date('2020-01-01'),
        region: 'ee',
        category: 'economy',
      })),
    });
    let cursor: string | null = null;
    const ids: string[] = [];
    do {
      const result = await viewerRequest(app)
        .get('/api/v1/news')
        .query({
          source: 'err-et',
          category: 'economy',
          sort: 'latest',
          limit: 19,
          ...(cursor ? { cursor } : {}),
        })
        .expect(200);
      ids.push(...result.body.items.map((item: { id: string }) => item.id));
      cursor = result.body.nextCursor as string | null;
    } while (cursor);
    expect(ids.filter((id) => id.startsWith('cursor-'))).toHaveLength(200);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('serves explicit world news and a broad searchable market catalog', async () => {
    const news = await viewerRequest(app)
      .get('/api/v1/news?region=world&limit=100&sort=latest')
      .expect(200);
    expect(news.body.items.length).toBeGreaterThan(5);
    expect(news.body.items.every((item: { region: string }) => item.region === 'world')).toBe(true);
    const search = await viewerRequest(app).get('/api/v1/markets/search?q=apple').expect(200);
    expect(search.body.instruments[0].symbol).toBe('AAPL');
    const defaults = await viewerRequest(app).get('/api/v1/dashboard').expect(200);
    expect(defaults.body.watchlist).toEqual([]);
    for (const range of ['intraday', '1M', '6M', '1Y', '5Y']) {
      const detail = await viewerRequest(app)
        .get(`/api/v1/markets/AAPL?range=${range}`)
        .expect(200);
      expect(detail.body.history.length).toBeGreaterThan(0);
    }
  });
  it('uses an independent chart provider after a primary failure', async () => {
    await db.apiCache.deleteMany({
      where: { key: { in: ['quote:TVE1T', 'market:v2:TVE1T', 'markets:baltic'] } },
    });
    const mock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      if (String(input).includes('nasdaqbaltic')) return new Response('limited', { status: 429 });
      return new Response(
        JSON.stringify({
          chart: {
            result: [
              {
                meta: { regularMarketPrice: 10, previousClose: 8, currency: 'EUR' },
                timestamp: [1700000000],
                indicators: {
                  quote: [{ close: [10], open: [9], high: [11], low: [8], volume: [100] }],
                },
              },
            ],
          },
        }),
      );
    });
    vi.stubGlobal('fetch', mock);
    const result = await marketQuotes(['TVE1T']);
    expect(result.quotes[0]!.price).toBe(10);
    expect(mock.mock.calls.some((call) => String(call[0]).includes('finance.yahoo'))).toBe(true);
  });
});
