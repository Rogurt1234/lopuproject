import { beforeAll, afterAll, afterEach, describe, it, expect, vi } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { currencyHistory } from '../src/services/currency-history.js';
import { weatherExtras } from '../src/services/weather-extras.js';
import { transportStops, transportDepartures } from '../src/services/transport.js';
import { marketQuotes, marketDetail } from '../src/services/market-data.js';
import { dailyPortfolioChange, portfolio } from '../src/services/portfolio.js';
import { buildDailyDigests } from '../src/services/digest.js';
import { updatePreferences } from '../src/services/preferences.js';
import { config } from '../src/config.js';
import { writeCache } from '../src/services/cache.js';
const mock = vi.fn<typeof fetch>();
const response = (data: unknown) => new Response(JSON.stringify(data));
beforeAll(async () => {
  await seed();
  await loadFixtures();
}, 60000);
afterEach(() => {
  vi.unstubAllGlobals();
  mock.mockReset();
});
afterAll(async () => {
  await db.$disconnect();
});
describe('cold and failed upstream behavior', () => {
  it('stores daily ECB series and falls back to persisted rows', async () => {
    const date = DateTime.now().toISODate()!;
    await db.apiCache.deleteMany({ where: { key: { startsWith: 'currency:history:USD:11:' } } });
    mock.mockResolvedValueOnce(response({ rates: { [date]: { USD: 1.2 } } }));
    vi.stubGlobal('fetch', mock);
    const fresh = await currencyHistory('USD', 11);
    expect(fresh.history.some((row) => row.date === date && row.rate === 1.2)).toBe(true);
    expect(fresh.stale).toBe(false);
    await db.apiCache.deleteMany({ where: { key: { startsWith: 'currency:history:USD:12:' } } });
    mock.mockRejectedValueOnce(new Error('offline'));
    expect((await currencyHistory('USD', 12)).stale).toBe(true);
  });
  it('maps air quality, UV and official XML warnings, retaining null pollen', async () => {
    const city = await db.city.findUniqueOrThrow({ where: { id: 'rapla' } });
    await db.apiCache.deleteMany({
      where: { key: { in: ['air:rapla', 'uv:rapla', 'warnings:en'] } },
    });
    mock.mockImplementation(async (input) =>
      String(input).includes('air-quality')
        ? response({
            current: {
              pm2_5: 4,
              pm10: 8,
              european_aqi: 20,
              alder_pollen: null,
              birch_pollen: null,
              grass_pollen: null,
            },
          })
        : String(input).includes('hoiatus')
          ? new Response(
              '<warnings><warning><area_est>Harjumaa</area_est><area_eng>Harju County</area_eng><content_est>Tuul</content_est><content_eng>Wind</content_eng></warning></warnings>',
            )
          : response({ daily: { uv_index_max: [2.1] } }),
    );
    vi.stubGlobal('fetch', mock);
    const result = await weatherExtras(city, 'en', {
      sunrise: '2026-11-29T08:00:00+02:00',
      sunset: '2026-11-29T16:00:00+02:00',
    });
    expect(result.sun.dayLengthMinutes).toBe(480);
    expect(result.sun.uvIndexMax).toBe(2.1);
    expect(result.warnings[0]!.title).toBe('Harju County');
    expect(result.airQuality.birchPollen).toBeNull();
  });
  it('imports GTFS stops and parses the live SIRI feed with a cached fallback', async () => {
    await db.apiCache.deleteMany({
      where: { key: { in: ['transport:stops', 'transport:departures:9876'] } },
    });
    const zip = zipSync({
      'stops.txt': strToU8(
        'stop_id,stop_code,stop_name,stop_lat,stop_lon,thoreb_id\n9876,10001,Õismäe,59.4,24.6,9876\n',
      ),
    });
    const now = DateTime.now().setZone('Europe/Tallinn'),
      clock = now.hour * 3600 + now.minute * 60 + now.second;
    mock.mockImplementation(async (input) =>
      String(input).endsWith('.zip')
        ? new Response(zip)
        : new Response(
            `Transport,RouteNum,ExpectedTimeInSeconds,ScheduleTimeInSeconds,${clock},version\nstop,9876\nbus,18,${clock + 300},${clock + 240},Viru\n`,
          ),
    );
    vi.stubGlobal('fetch', mock);
    expect((await transportStops('Õismäe')).stops[0]!.id).toBe('9876');
    expect((await transportDepartures('9876')).departures[0]!.delaySeconds).toBe(60);
    await db.apiCache.update({
      where: { key: 'transport:departures:9876' },
      data: { expiresAt: new Date(0) },
    });
    mock.mockRejectedValueOnce(new Error('offline'));
    expect((await transportDepartures('9876')).stale).toBe(true);
  });
  it('batches CoinGecko crypto quotes and persists independent chart history', async () => {
    await db.apiCache.deleteMany({
      where: {
        key: {
          in: [
            'markets:crypto',
            'market:v2:BTC',
            'market:v2:ETH',
            'history:NVDA:1M',
            'market:v2:NVDA',
          ],
        },
      },
    });
    mock.mockImplementation(async (input) =>
      String(input).includes('coingecko')
        ? response({
            bitcoin: { eur: 50000, eur_24h_change: 2 },
            ethereum: { eur: 2000, eur_24h_change: 1 },
          })
        : response({
            chart: {
              result: [
                {
                  meta: { regularMarketPrice: 120, currency: 'USD', chartPreviousClose: 50 },
                  timestamp: [1700000000, 1700086400],
                  indicators: {
                    quote: [
                      {
                        open: [100, 110],
                        high: [111, 121],
                        low: [99, 109],
                        close: [110, 120],
                        volume: [100, 200],
                      },
                    ],
                  },
                },
              ],
            },
          }),
    );
    vi.stubGlobal('fetch', mock);
    const crypto = await marketQuotes(['BTC', 'ETH']);
    expect(crypto.quotes).toHaveLength(2);
    expect(mock.mock.calls.filter((call) => String(call[0]).includes('coingecko'))).toHaveLength(1);
    const detail = await marketDetail('NVDA', '1M');
    expect(detail.history).toHaveLength(2);
    expect(detail.quote!.change).toBe(10);
    expect(
      await db.priceHistory.count({ where: { symbol: 'NVDA', interval: '1d' } }),
    ).toBeGreaterThan(0);
    await db.apiCache.deleteMany({ where: { key: 'history:NVDA:5Y' } });
    mock.mockRejectedValueOnce(new Error('offline'));
    const fallback = await marketDetail('NVDA', '5Y');
    expect(fallback.stale).toBe(true);
    await expect(marketDetail('UNKNOWN', '1M')).rejects.toMatchObject({ status: 404 });
  });
  it('values daily portfolio movement and builds materialized digests without SMTP', async () => {
    const user = await db.user.create({
      data: {
        email: 'provider-portfolio@example.com',
        displayName: 'Provider portfolio',
        passwordHash: 'test-only-non-login',
        preferences: {
          create: {
            cityId: 'tallinn',
            sources: [],
            topics: [],
            watchlist: ['AAPL'],
            layout: [],
            language: 'et',
          },
        },
      },
    });
    await db.holding.create({
      data: {
        userId: user.id,
        symbol: 'AAPL',
        quantity: 2,
        buyPrice: 100,
        currency: 'USD',
        boughtAt: '2026-01-01',
      },
    });
    const quote = {
      symbol: 'AAPL',
      name: 'Apple',
      exchange: 'NASDAQ',
      price: 150,
      currency: 'USD',
      change: 3,
      changePct: 2,
      sparkline: [150],
    };
    await writeCache('market:v2:AAPL', quote, 100000);
    const fx = await db.apiCache.findUniqueOrThrow({ where: { key: 'currency:EUR' } });
    const payload = fx.payload as { rates: { code: string; rate: number }[] };
    const rate = payload.rates.find((row) => row.code === 'USD')!.rate;
    expect((await dailyPortfolioChange(user.id)).changeEur).toBeCloseTo(6 / rate);
    expect((await portfolio(user.id)).partial).toBe(false);
    vi.stubGlobal('fetch', mock.mockRejectedValue(new Error('offline')));
    config.SMTP_HOST = '';
    await updatePreferences(user.id, {
      notifications: {
        digest: {
          enabled: true,
          time: DateTime.now().setZone('Europe/Tallinn').toFormat('HH:mm'),
          channel: 'in-app',
        },
      },
    });
    await buildDailyDigests();
    await buildDailyDigests();
    expect(await db.notification.count({ where: { userId: user.id, type: 'digest' } })).toBe(1);
    expect(
      await db.digest.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date: DateTime.now().setZone('Europe/Tallinn').toISODate()!,
          },
        },
      }),
    ).not.toBeNull();
  });
});
