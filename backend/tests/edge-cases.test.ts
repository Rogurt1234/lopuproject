import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { DateTime } from 'luxon';
import { zipSync, strToU8 } from 'fflate';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { convertAmount, convertCurrency } from '../src/services/currency-history.js';
import { getCurrency } from '../src/services/currency.js';
import { hourlyAverages } from '../src/services/electricity-pricing.js';
import { costWindow, checkPriceAlerts } from '../src/services/electricity-tools.js';
import { valueHolding, portfolio, dailyPortfolioChange } from '../src/services/portfolio.js';
import {
  transportTime,
  parseDepartures,
  parseGtfsStops,
  transportDepartures,
} from '../src/services/transport.js';
import { parseWarnings } from '../src/services/weather-extras.js';
import { monitoredJob, healthStatus } from '../src/services/monitoring.js';
import { AppError } from '../src/lib/errors.js';
import { dayRange } from '../src/lib/time.js';
beforeAll(async () => {
  await seed();
  await loadFixtures();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockRejectedValue(new Error('Offline edge-case verification')),
  );
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  await db.$disconnect();
});
describe('edge conditions with financial and time consequences', () => {
  it('rejects missing or zero exchange rates instead of producing invalid money', async () => {
    expect(() => convertAmount(1, 0, 1)).toThrow();
    expect(() => convertAmount(1, 1, 0)).toThrow();
    await expect(convertCurrency('JPY', 'EUR', 1)).rejects.toMatchObject({
      code: 'UNSUPPORTED_CURRENCY',
    });
    expect(
      valueHolding(
        { quantity: 1, buyPrice: 5, currency: 'USD' },
        { price: 10, currency: 'EUR' },
        { EUR: 1 },
      ).costEur,
    ).toBeNull();
    expect(
      valueHolding(
        { quantity: 1, buyPrice: 0, currency: 'EUR' },
        { price: 10, currency: 'EUR' },
        { EUR: 1 },
      ).profitLossPct,
    ).toBeNull();
  });
  it('refuses incomplete, overlapping or zero-length price coverage', () => {
    const first = { from: '2026-11-29T00:00:00Z', to: '2026-11-29T00:15:00Z', price: 5 };
    expect(hourlyAverages([first])).toEqual([]);
    expect(hourlyAverages([first, first])).toEqual([]);
    expect(hourlyAverages([{ ...first, to: first.from }])).toEqual([]);
    expect(
      costWindow(
        [first, { from: '2026-11-29T00:30:00Z', to: '2026-11-29T01:00:00Z', price: 5 }],
        Date.parse(first.from),
        60,
        1,
      ),
    ).toBeNull();
  });
  it('handles explicit post-midnight hours exactly once and drops malformed/past departures', async () => {
    const now = DateTime.fromISO('2026-11-29T23:59:00', { zone: 'Europe/Tallinn' });
    expect(transportTime(86460, 86340, now)).toBe('2026-11-29T22:01:00.000Z');
    expect(
      transportTime(
        3 * 3600 + 30 * 60,
        3 * 3600,
        DateTime.fromISO('2026-10-25T03:15:00+03:00', { setZone: true }),
      ),
    ).toBe('2026-10-25T00:30:00.000Z');
    expect(() => parseDepartures('malformed', now)).toThrow();
    expect(
      parseDepartures(
        'Transport,Route,Expected,Schedule,86340,version\nbus,18,-1,0,Viru\nbus,18,broken,1,Viru\nbus,18,85000,85000,Viru\n',
        now,
      ),
    ).toEqual([]);
    expect(() => parseGtfsStops(zipSync({ 'other.txt': strToU8('not stops') }))).toThrow();
    expect(
      parseGtfsStops(
        zipSync({
          'stops.txt': strToU8('stop_id,stop_name,stop_lat,stop_lon,thoreb_id\n1,Parent,59,24,\n'),
        }),
      ),
    ).toEqual([]);
    await expect(transportDepartures('999999999')).rejects.toMatchObject({ status: 404 });
  });
  it('keeps delisted/unquoted portfolio positions explicit and daily movement partial', async () => {
    const user = await db.user.create({
      data: {
        email: 'edge-holdings@example.com',
        displayName: 'Edge',
        passwordHash: 'non-login-test-account',
      },
    });
    for (const symbol of ['AAPL', 'UNKNOWN'])
      await db.holding.create({
        data: {
          userId: user.id,
          symbol,
          quantity: 1,
          buyPrice: 100,
          currency: 'USD',
          boughtAt: '2026-01-01',
        },
      });
    const result = await portfolio(user.id);
    expect(result.partial).toBe(true);
    expect(result.stale).toBe(true);
    expect((await dailyPortfolioChange(user.id)).changeEur).toBeNull();
  });
  it('handles empty warnings and preserves typed job error codes without leaking text', async () => {
    expect(parseWarnings('<warnings/>', 'en')).toEqual([]);
    expect(() =>
      parseWarnings(
        '<warnings><warning><content_est>Missing area</content_est></warning></warnings>',
        'et',
      ),
    ).toThrow();
    await expect(
      monitoredJob('typed-failure', async () => {
        throw new AppError(503, 'PROVIDER_QUOTA', 'private diagnostic');
      }),
    ).rejects.toThrow();
    expect((await db.jobRun.findFirstOrThrow({ where: { name: 'typed-failure' } })).error).toBe(
      'PROVIDER_QUOTA',
    );
    await db.upstreamStatus.upsert({
      where: { name: 'aged-provider' },
      create: { name: 'aged-provider', status: 'ok', lastSuccessAt: new Date(0) },
      update: { status: 'ok', lastSuccessAt: new Date(0) },
    });
    expect(
      (await healthStatus()).upstreams.find((row) => row.name === 'aged-provider')!.status,
    ).toBe('stale');
  });
  it('does not notify above-threshold prices and deduplicates concurrent alert runs', async () => {
    const user = await db.user.create({
      data: {
        email: 'edge-alerts@example.com',
        displayName: 'Edge alerts',
        passwordHash: 'non-login-test-account',
      },
    });
    await db.priceAlert.create({ data: { userId: user.id, thresholdCentsKwhWithVat: -1000 } });
    await checkPriceAlerts();
    expect(await db.notification.count({ where: { userId: user.id } })).toBe(0);
    await db.priceAlert.create({ data: { userId: user.id, thresholdCentsKwhWithVat: 100 } });
    await Promise.all([checkPriceAlerts(), checkPriceAlerts()]);
    expect(await db.notification.count({ where: { userId: user.id } })).toBe(1);
    const { start, end } = dayRange('tomorrow');
    await db.electricityPrice.deleteMany({ where: { from: { gte: start, lt: end } } });
    await checkPriceAlerts();
  });
  it('keeps the last reference if an upstream repeats the same business day', async () => {
    await db.apiCache.update({ where: { key: 'currency:EUR' }, data: { expiresAt: new Date(0) } });
    const mock = vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            base: 'EUR',
            date: '2026-11-27',
            rates: { USD: 1.1, GBP: 0.8, SEK: 11, NOK: 10, PLN: 4 },
          }),
        ),
    );
    vi.stubGlobal('fetch', mock);
    const result = await getCurrency();
    expect(result.stale).toBe(true);
  });
});
