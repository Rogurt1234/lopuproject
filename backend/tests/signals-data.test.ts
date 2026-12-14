import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { writeCache } from '../src/services/cache.js';
import {
  parseEuriborXml,
  annuityPayment,
  referenceChange,
  euribor,
} from '../src/services/signals/euribor.js';
import { alignMacroSeries } from '../src/services/signals/macro.js';
import { parseCommoditySeries, commodityEuroPrice } from '../src/services/signals/commodities.js';
import { euriborSchema } from '../src/api/data-finalisation-types.js';
const viewer = authenticatedRequests(),
  stranger = authenticatedRequests(),
  app = createApp();
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-08T10:00:00Z'));
  await seed();
  await loadFixtures();
  await writeCache(
    'v4:euribor:daily:v38',
    [
      { date: '2026-12-07', tenorMonths: 3, ratePct: 2 },
      { date: '2026-12-07', tenorMonths: 6, ratePct: 2.2 },
      { date: '2026-12-07', tenorMonths: 12, ratePct: 2.4 },
    ],
    21600000,
  );
}, 60000);
afterAll(async () => {
  vi.useRealTimers();
  await db.$disconnect();
});
it('parses only named Euribor tenors, preserves a negative rate and never fills a missing value with zero', () => {
  const rows = parseEuriborXml(
    '<Report><data><period_Collection><period value="2026-12-03"><col_grp_currency_Collection><rate name="3 month (act/360)"><intr value="-0,100"/></rate><rate name="6 month (act/360)"><intr value="2.20"/></rate><rate name="12 month (act/360)"><intr value=""/></rate><rate name="Eonia (act/360)"><intr value="2.1"/></rate></col_grp_currency_Collection></period></period_Collection></data></Report>',
  );
  expect(rows).toEqual([
    { date: '2026-12-03', tenorMonths: 3, ratePct: -0.1 },
    { date: '2026-12-03', tenorMonths: 6, ratePct: 2.2 },
  ]);
  expect(() => parseEuriborXml('<!DOCTYPE Report><Report/>')).toThrow('Unsupported');
  expect(() => parseEuriborXml('<html>Maintenance</html>')).toThrow('No valid');
});
it('calculates equal annuities, including zero/negative rates, without an invented interest floor', () => {
  expect(annuityPayment(100000, 240, 3.6)).toBeCloseTo(585.11, 2);
  expect(annuityPayment(1000, 10, 0)).toBe(100);
  expect(annuityPayment(10000, 120, -1)).toBeLessThan(10000 / 120);
  expect(annuityPayment(0, 240, 3.6)).toBeNull();
});
it('uses a past business-day reference and refuses a rate more than seven days away', () => {
  const rows = [
    { date: '2025-12-03', ratePct: 2.3 },
    { date: '2026-11-01', ratePct: 2 },
    { date: '2026-12-03', ratePct: 2.1 },
  ];
  expect(referenceChange(rows, '2026-12-03', 1)).toBeCloseTo(0.1);
  expect(referenceChange(rows, '2026-12-03', 12)).toBeCloseTo(-0.2);
  expect(
    referenceChange([{ date: '2026-10-20', ratePct: 2 }, rows[2]!], '2026-12-03', 1),
  ).toBeNull();
});
it('aligns the last common EE/EU period instead of comparing different release months', () => {
  const value = {
    class: 'dataset',
    id: ['geo', 'time'],
    size: [2, 3],
    dimension: {
      geo: { category: { index: { EE: 0, EU27_2020: 1 } } },
      time: { category: { index: { '2026-09': 0, '2026-10': 1, '2026-11': 2 } } },
    },
    value: [3.2, 3.1, 3, 2.3, 2.2, null],
  };
  const result = alignMacroSeries(value);
  expect(result.latest).toMatchObject({ period: '2026-10', ee: 3.1, eu: 2.2 });
  expect(result.history.map((row) => row.period)).toEqual(['2026-09', '2026-10']);
});
it('preserves gaps in real commodity history and converts US cents before applying historical FX', () => {
  const time = Date.parse('2026-12-01T00:00:00Z') / 1000;
  const series = parseCommoditySeries({
    chart: {
      result: [
        {
          meta: { regularMarketPrice: 560, regularMarketTime: time, currency: 'USD' },
          timestamp: [time, time + 86400, time + 172800],
          indicators: { quote: [{ close: [550, null, 560] }] },
        },
      ],
    },
  });
  expect(series.history).toHaveLength(2);
  expect(series.history[1]).toEqual({ date: '2026-12-03', price: 560 });
  const rates = [
    { date: '2026-12-04', rate: 1.12 },
    { date: '2026-12-07', rate: 2 },
  ];
  expect(commodityEuroPrice('wheat', 'USD', 560, '2026-12-05', rates).priceEur).toBeCloseTo(5);
  expect(commodityEuroPrice('wheat', 'USD', 560, '2026-12-03', rates)).toEqual({
    priceEur: null,
    fxDate: null,
  });
  expect(commodityEuroPrice('gold', 'USD', 2800, '2026-12-15', rates)).toEqual({
    priceEur: null,
    fxDate: null,
  });
  expect(commodityEuroPrice('ttf', 'EUR', 40, '2026-12-05', [])).toEqual({
    priceEur: 40,
    fxDate: null,
  });
});
it('serves richer signal cards and keeps saved loan context private', async () => {
  const board = euriborSchema.parse(
    (await viewer(app).get('/api/v1/signals/euribor').expect(200)).body,
  );
  expect(board.rates).toHaveLength(3);
  expect(board.loan).toBeNull();
  await viewer(app)
    .put('/api/v1/me/loan')
    .send({
      enabled: true,
      tenorMonths: 6,
      marginPct: 1.5,
      balanceEur: 100000,
      remainingMonths: 240,
      previousRatePct: 2.5,
      nextResetDate: '2027-01-01',
    })
    .expect(200);
  const personal = euriborSchema.parse(
    (await viewer(app).get('/api/v1/signals/euribor').expect(200)).body,
  );
  expect(personal.loan!.paymentAtResetEstimateEur).toBeGreaterThan(0);
  expect(personal.loan!.estimateNotFutureFixing).toBe(true);
  expect((await stranger(app).get('/api/v1/signals/euribor').expect(200)).body.loan).toBeNull();
  const ee = await viewer(app).get('/api/v1/signals/macro?region=ee').expect(200),
    eu = await viewer(app).get('/api/v1/signals/macro?region=eu').expect(200);
  expect(ee.body.indicators[0].latest).toEqual(eu.body.indicators[0].latest);
  expect(ee.body.indicators[0].history).toHaveLength(24);
  const commodities = await viewer(app).get('/api/v1/signals/commodities').expect(200);
  expect(commodities.body.items[3].priceEur).toBeGreaterThan(0);
  expect(commodities.body.items[3].history.length).toBeGreaterThan(0);
});
it('does not contact EMMI sources or disclose cached values without commercial redistribution permission', async () => {
  const commercial = config.MARKET_DATA_COMMERCIAL,
    approved = config.EURIBOR_REDISPLAY_APPROVED;
  config.MARKET_DATA_COMMERCIAL = true;
  config.EURIBOR_REDISPLAY_APPROVED = false;
  const network = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new Error('No licensed network request allowed'));
  vi.stubGlobal('fetch', network);
  try {
    const result = await euribor();
    expect(result).toMatchObject({ available: false, reason: 'LICENSE_REQUIRED' });
    expect(result.rates.every((row) => row.ratePct === null && row.history.length === 0)).toBe(
      true,
    );
    expect(network).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    config.MARKET_DATA_COMMERCIAL = commercial;
    config.EURIBOR_REDISPLAY_APPROVED = approved;
  }
});
