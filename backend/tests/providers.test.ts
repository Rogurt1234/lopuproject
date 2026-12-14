import { afterAll, afterEach, beforeAll, describe, it, expect, vi } from 'vitest';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { getWeather } from '../src/services/weather.js';
import { getCurrency } from '../src/services/currency.js';
import { getElectricity } from '../src/services/electricity.js';
import { ingestFeed } from '../src/services/news.js';
import { parseBalticShares } from '../src/services/markets.js';
import { fetchText } from '../src/lib/http.js';
import { dayRange, ZONE } from '../src/lib/time.js';

const mock = vi.fn<typeof fetch>();
const json = (data: unknown) =>
  new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
beforeAll(async () => {
  await seed();
});
afterEach(() => {
  vi.unstubAllGlobals();
  mock.mockReset();
});
afterAll(async () => {
  await db.$disconnect();
});
describe('upstream adapters', () => {
  it('maps Open-Meteo SI units and Unix timestamps into the contract', async () => {
    const city = await db.city.findUniqueOrThrow({ where: { id: 'voru' } });
    await db.apiCache.deleteMany({ where: { key: `weather:${city.id}` } });
    const start = DateTime.now().setZone(ZONE).startOf('hour').toSeconds();
    const times = Array.from({ length: 30 }, (_, index) => start + index * 3600);
    const days = Array.from({ length: 7 }, (_, index) => start + index * 86400);
    mock.mockResolvedValueOnce(
      json({
        current: {
          temperature_2m: 5,
          apparent_temperature: 2,
          wind_speed_10m: 7,
          wind_direction_10m: 180,
          precipitation: 1,
          weather_code: 61,
        },
        hourly: {
          time: times,
          temperature_2m: times.map(() => 5),
          precipitation_probability: times.map(() => 40),
          weather_code: times.map(() => 61),
        },
        daily: {
          time: days,
          temperature_2m_min: days.map(() => -2),
          temperature_2m_max: days.map(() => 5),
          precipitation_sum: days.map(() => 2),
          weather_code: days.map(() => 61),
          sunrise: days,
          sunset: days.map((time) => time + 36000),
        },
      }),
    );
    vi.stubGlobal('fetch', mock);
    const result = await getWeather(city, 'en');
    expect(result.current).toEqual({
      tempC: 5,
      feelsLikeC: 2,
      windMs: 7,
      windDir: 180,
      precipMm: 1,
      code: 61,
      description: 'Slight rain',
    });
    expect(result.hourly).toHaveLength(24);
    expect(result.hourly[0]!.time).toBe(new Date(start * 1000).toISOString());
    expect(String(mock.mock.calls[0]![0])).toContain('timeformat=unixtime');
    expect(String(mock.mock.calls[0]![0])).toContain('wind_speed_unit=ms');
  });
  it('computes currency changes against the preceding available business date', async () => {
    await db.apiCache.deleteMany({ where: { key: 'currency:EUR' } });
    mock.mockResolvedValueOnce(
      json({
        base: 'EUR',
        date: '2026-11-30',
        rates: { USD: 1.1, GBP: 0.88, SEK: 11, NOK: 11, PLN: 4.4 },
      }),
    );
    mock.mockResolvedValueOnce(
      json({
        base: 'EUR',
        date: '2026-11-27',
        rates: { USD: 1, GBP: 0.8, SEK: 10, NOK: 10, PLN: 4 },
      }),
    );
    vi.stubGlobal('fetch', mock);
    const result = await getCurrency();
    expect(result.rates).toHaveLength(5);
    expect(result.rates[0]!.changePct).toBeCloseTo(10);
    expect(String(mock.mock.calls[1]![0])).toContain('/2026-11-29?');
  });
  it.each([15, 60])(
    'persists %i-minute electricity slots, deduplicates timestamps and preserves gaps',
    async (minutes) => {
      const { start, end } = dayRange('today'),
        key = `electricity:${start.toISOString()}`;
      await db.apiCache.deleteMany({ where: { key } });
      await db.electricityPrice.deleteMany({ where: { from: { gte: start, lt: end } } });
      const base = start.getTime() / 1000,
        step = minutes * 60;
      mock.mockResolvedValueOnce(
        json({
          success: true,
          data: {
            ee: [
              { timestamp: base, price: -10 },
              { timestamp: base, price: -5 },
              { timestamp: base + step, price: 10 },
              { timestamp: base + step * 3, price: 20 },
            ],
          },
        }),
      );
      vi.stubGlobal('fetch', mock);
      const result = await getElectricity('today');
      expect(result.prices).toHaveLength(3);
      expect(result.prices[0]!.price).toBe(-5);
      expect(result.resolutionMinutes).toBe(minutes);
      expect(result.cheapestWindow).toBeNull();
      expect(await db.electricityPrice.count({ where: { from: { gte: start, lt: end } } })).toBe(3);
    },
  );
  it('persists RSS items once across changed guids and tracking URLs', async () => {
    const source = await db.newsSource.upsert({
      where: { id: 'dedupe-test' },
      create: {
        id: 'dedupe-test',
        name: 'Dedupe test',
        feedUrl: 'https://example.com/test-feed',
        language: 'en',
        active: false,
      },
      update: {},
    });
    const xml = (guid: string, tracking: string) =>
      `<rss version="2.0"><channel><title>Feed</title><item><title>Headline</title><guid>${guid}</guid><link>https://example.com/dedupe${tracking}</link><pubDate>Sun, 29 Nov 2026 10:00:00 GMT</pubDate><description>First</description></item></channel></rss>`;
    mock
      .mockResolvedValueOnce(new Response(xml('one', '?utm_source=feed')))
      .mockResolvedValueOnce(new Response(xml('two', '')));
    vi.stubGlobal('fetch', mock);
    await ingestFeed(source);
    await db.apiCache.update({
      where: { key: 'rss:dedupe-test' },
      data: { expiresAt: new Date(0) },
    });
    await ingestFeed(source);
    expect(await db.article.count({ where: { sourceId: source.id } })).toBe(1);
  });
  it('extracts Nasdaq Baltic prices without inventing observations', () => {
    const html =
      '<table><tr>' +
      [
        '<a>Tallink Grupp</a>',
        'TAL1T',
        '0.60',
        '',
        '',
        '',
        '',
        '2',
        '500',
        '300',
        '0.50',
        'CON',
        'TRA',
        'TLN',
      ]
        .map((cell) => `<td>${cell}</td>`)
        .join('') +
      '</tr></table>';
    expect(parseBalticShares(html)).toEqual([
      {
        symbol: 'TAL1T',
        name: 'Tallink Grupp',
        exchange: 'TLN',
        currency: 'EUR',
        price: 0.6,
        change: expect.closeTo(0.1),
        changePct: expect.closeTo(20),
        sparkline: [],
      },
    ]);
    expect(() => parseBalticShares('<html>Unavailable</html>')).toThrow();
  });
  it('sets a timeout and hides upstream error bodies', async () => {
    mock.mockResolvedValueOnce(new Response('private provider diagnostic', { status: 500 }));
    vi.stubGlobal('fetch', mock);
    await expect(fetchText('https://example.com/data')).rejects.toThrow(
      'Upstream example.com failed (500)',
    );
    expect(mock.mock.calls[0]![1]!.signal).toBeInstanceOf(AbortSignal);
  });
});
