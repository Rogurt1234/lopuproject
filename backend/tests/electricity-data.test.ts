import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { DateTime } from 'luxon';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import {
  weightedFinal,
  relativePriceLevel,
  proratedFixedCosts,
} from '../src/services/energy-data.js';
import {
  nowSummarySchema,
  electricityMonthSchema,
  electricityPlanSchema,
} from '../src/api/data-finalisation-types.js';
import { defaultEnergy, networkSchema } from '../src/api/energy-types.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { notifyElectricityPublication } from '../src/services/electricity-publication.js';
import { getElectricity } from '../src/services/electricity.js';
import { writeCache } from '../src/services/cache.js';
import { dayRange } from '../src/lib/time.js';
const viewer = authenticatedRequests(),
  app = createApp(),
  mode = config.MOCK_MODE;
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  config.MOCK_MODE = mode;
  await db.$disconnect();
});
it.each([
  [5, 10, 'cheap'],
  [15, 10, 'expensive'],
  [10, 10, 'normal'],
  [-5, 0, 'cheap'],
  [-1, 0, 'normal'],
  [-8, -3, 'cheap'],
  [-1, -3, 'expensive'],
] as const)('compares a final price %s against %s honestly', (price, reference, expected) => {
  expect(relativePriceLevel(price, reference)).toBe(expected);
});
it('does not classify a missing historical reference', () =>
  expect(relativePriceLevel(5, null)).toBeNull());
it('weights actual durations and clips partial delivered intervals instead of treating gaps as zero', () => {
  const start = Date.parse('2026-12-01T00:00:00Z');
  const rows = [
    {
      from: new Date(start).toISOString(),
      to: new Date(start + 3600000).toISOString(),
      finalCentsKwh: 10,
    },
    {
      from: new Date(start + 3600000).toISOString(),
      to: new Date(start + 10800000).toISOString(),
      finalCentsKwh: 20,
    },
  ];
  expect(weightedFinal(rows, start, start + 10800000)).toEqual({ average: 50 / 3, hours: 3 });
  expect(weightedFinal(rows, start, start + 5400000)).toEqual({ average: 40 / 3, hours: 1.5 });
  expect(weightedFinal([], start, start + 3600000)).toEqual({ average: null, hours: 0 });
});
it('serves a current verdict and estimates only observed monthly prices', async () => {
  const now = nowSummarySchema.parse(
    (await viewer(app).get('/api/v1/electricity/now-summary').expect(200)).body,
  );
  expect(now.package.displayName).toBe('Elektrilevi Võrk 2');
  expect(now.current).not.toBeNull();
  expect(now.tomorrow.minutesUntilExpected).toBeGreaterThanOrEqual(0);
  expect(now.comparison.today.coveredHours).toBeLessThanOrEqual(now.comparison.today.expectedHours);
  await viewer(app)
    .put('/api/v1/me/preferences')
    .send({ energy: { monthlyConsumptionKwh: 150, fixedPriceCentsKwh: 7 } })
    .expect(200);
  const month = electricityMonthSchema.parse(
    (await viewer(app).get('/api/v1/electricity/month').expect(200)).body,
  );
  expect(month.averageFinalCentsKwh).not.toBeNull();
  expect(month.comparison).not.toBeNull();
  expect(month.estimatedBillEur).toBeCloseTo(month.variableCostsEur! + month.fixedCostsEur!, 1);
  expect(month.comparison!.savingsWithSpotEur).toBeCloseTo(
    month.comparison!.fixedBillEur! - month.comparison!.spotBillEur!,
    2,
  );
});
it('plans future slots with fees and cost bounds and keeps official prices when forecasting is disabled', async () => {
  const profile = await viewer(app).get('/api/v1/auth/me').expect(200),
    userId = String(profile.body.user.id);
  const flag = await db.featureFlag.create({
    data: {
      key: 'integration.forecast',
      environment: '*',
      scopeType: 'user',
      scopeId: userId,
      enabled: false,
    },
  });
  await invalidateFeatureRules();
  try {
    const forecast = await viewer(app).get('/api/v1/electricity/forecast').expect(200);
    expect(forecast.body.forecastAvailable).toBe(false);
    expect(forecast.body.available).toBe(true);
    expect(forecast.body.slots.every((row: { source: string }) => row.source === 'official')).toBe(
      true,
    );
    const plan = electricityPlanSchema.parse(
      (await viewer(app).get('/api/v1/electricity/plan?hours=3&kwh=2&days=7').expect(200)).body,
    );
    expect(plan.forecastAvailable).toBe(false);
    expect(plan.best).not.toBeNull();
    for (const window of plan.windows) {
      expect(Date.parse(window.from)).toBeGreaterThanOrEqual(Date.parse(plan.from));
      expect(window.costEurP50).toBeCloseTo((window.avgFinalCentsKwhP50 * 2) / 100, 8);
    }
  } finally {
    await db.featureFlag.delete({ where: { id: flag.id } });
    await invalidateFeatureRules();
  }
});
it('prorates a changed monthly fee over real DST-month hours', async () => {
  const operator = 'test-' + randomUUID(),
    base = await db.networkTariff.findFirstOrThrow({
      where: { operator: defaultEnergy.operator, package: defaultEnergy.package },
    });
  const start = DateTime.fromISO('2026-03-01', { zone: 'Europe/Tallinn' }),
    change = start.plus({ days: 14 }),
    to = start.plus({ days: 15 }),
    end = start.plus({ months: 1 });
  const { id: _, ...network } = base;
  for (const [from, validTo, fee] of [
    [start, change, 10],
    [change, end, 20],
  ] as const)
    await db.networkTariff.create({
      data: {
        ...network,
        rules: networkSchema.shape.rules.parse(network.rules),
        operator,
        validFrom: from.toJSDate(),
        validTo: validTo.toJSDate(),
        monthlyFee: [{ phaseCount: 3, fromAmps: 0, toAmps: 1000, fixedEur: fee, perAmpEur: 0 }],
      },
    });
  try {
    expect((+end - +start) / 3600000).toBe(743);
    const result = await proratedFixedCosts({ ...defaultEnergy, operator }, start, to, end);
    expect(result).toBeCloseTo(((10 * 14 * 24 + 20 * 24) / 743) * 1.24, 8);
  } finally {
    await db.networkTariff.deleteMany({ where: { operator } });
  }
});
it('creates one official-price publication notice per opted-in user and delivery day', async () => {
  const profile = await viewer(app).get('/api/v1/auth/me').expect(200),
    userId = String(profile.body.user.id);
  const alert = await db.priceAlert.create({
    data: { userId, thresholdCentsKwhWithVat: 2, enabled: true },
  });
  try {
    await notifyElectricityPublication();
    await notifyElectricityPublication();
    const notices = await db.notification.findMany({
      where: { userId, type: 'electricity-published' },
    });
    expect(notices).toHaveLength(1);
    expect(notices[0]!.data).toMatchObject({ source: 'official' });
  } finally {
    await db.priceAlert.delete({ where: { id: alert.id } });
  }
});
it('serves stored official delivery slots stale when the JSON cache is missing and the upstream fails', async () => {
  const key = 'electricity:' + dayRange('today').start.toISOString(),
    original = await db.apiCache.findUnique({ where: { key } });
  await db.apiCache.deleteMany({ where: { key } });
  config.MOCK_MODE = false;
  const network = vi.fn<typeof fetch>().mockRejectedValue(new Error('Offline upstream'));
  vi.stubGlobal('fetch', network);
  try {
    const response = await getElectricity('today');
    expect(response.stale).toBe(true);
    expect(response.prices.length).toBeGreaterThan(0);
    expect(network).toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    config.MOCK_MODE = true;
    if (original) await writeCache(key, original.payload, 3600000, 'fixture');
  }
});
