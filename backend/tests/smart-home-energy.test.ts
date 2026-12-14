import { beforeAll, afterAll, it, expect } from 'vitest';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { automationParamsSchema, homeEntitySchema } from '../src/api/home-types.js';
import { sampleHomeEnergy } from '../src/services/home-energy.js';
import { planAutomation } from '../src/services/automation-planner.js';
import { automationSavings } from '../src/services/automations.js';
const userId = 'energy-test-user',
  integrationId = 'energy-test-integration',
  ruleId = 'energy-test-rule',
  params = automationParamsSchema.parse({ hours: 2, powerKw: 1 });
let now = new Date('2026-12-01T10:01:00Z');
const entity = (extra: object = {}) =>
  homeEntitySchema.parse({
    integrationId,
    id: 'switch:0',
    name: 'Boiler',
    domain: 'switch',
    state: 'on',
    unit: null,
    deviceClass: null,
    temperatureC: null,
    targetC: null,
    minC: null,
    maxC: null,
    humidityPct: null,
    powerW: 1000,
    energyKwh: 100,
    available: true,
    updatedAt: now.toISOString(),
    stale: false,
    ...extra,
  });
beforeAll(async () => {
  await seed();
  await db.user.create({
    data: {
      id: userId,
      email: 'meter-tests@hommik.test',
      displayName: 'Meter tests',
      passwordHash: 'not-an-authentication-fixture',
    },
  });
  await db.homeIntegration.create({
    data: {
      id: integrationId,
      userId,
      key: integrationId,
      kind: 'shelly',
      name: 'Meter',
      transport: 'agent',
      url: 'http://192.168.1.5/',
      secret: 'unused-in-this-observation-test',
      config: {},
      origin: 'real',
    },
  });
  await db.automationRule.create({
    data: {
      id: ruleId,
      userId,
      integrationId,
      entityId: 'switch:0',
      name: 'Boiler',
      kind: 'cheapest_hours',
      params,
    },
  });
  const prices = Array.from({ length: 96 }, (_, i) => ({
      from: new Date(Date.parse('2026-11-30T22:00:00Z') + i * 900000).toISOString(),
      to: new Date(Date.parse('2026-11-30T22:00:00Z') + (i + 1) * 900000).toISOString(),
      finalCentsKwh: 10,
    })),
    data = planAutomation(
      { id: ruleId, kind: 'cheapest_hours', params },
      '2026-12-01',
      'Europe/Tallinn',
      prices,
    );
  await db.automationPlan.create({
    data: {
      ruleId,
      date: '2026-12-01',
      fingerprint: 'test',
      payload: { data, prices, baseline: 20 },
    },
  });
});
afterAll(async () => {
  await db.user.delete({ where: { id: userId } });
  await db.$disconnect();
});
async function observe(
  previous: ReturnType<typeof entity>,
  current: ReturnType<typeof entity>,
  elapsedMs = 60000,
) {
  const integration = await db.homeIntegration.findUniqueOrThrow({ where: { id: integrationId } }),
    key = { integrationId, entityId: 'switch:0' };
  await db.homeEntity.upsert({
    where: { integrationId_entityId: key },
    create: { ...key, data: previous, observedAt: new Date(+now - elapsedMs) },
    update: { data: previous, observedAt: new Date(+now - elapsedMs) },
  });
  await db.$transaction(async (tx) => {
    await sampleHomeEnergy(tx, integration, [current], now);
    await tx.homeEntity.update({
      where: { integrationId_entityId: key },
      data: { data: current, observedAt: now },
    });
  });
}
it('uses actual meter deltas and final prices for measured savings; duplicate observations add nothing', async () => {
  await observe(entity({ energyKwh: 99.98 }), entity());
  const day = await db.automationEnergyDay.findUniqueOrThrow({
    where: { ruleId_date: { ruleId, date: '2026-12-01' } },
  });
  expect(day.kwh).toBeCloseTo(0.02);
  expect(day.costEur).toBeCloseTo(0.002);
  expect(day.uniformCostEur).toBeCloseTo(0.004);
  expect(day.meterReadings).toBe(1);
  const integration = await db.homeIntegration.findUniqueOrThrow({ where: { id: integrationId } });
  await db.$transaction((tx) => sampleHomeEnergy(tx, integration, [entity()], now));
  expect(
    (
      await db.automationEnergyDay.findUniqueOrThrow({
        where: { ruleId_date: { ruleId, date: '2026-12-01' } },
      })
    ).kwh,
  ).toBeCloseTo(0.02);
  const savings = await automationSavings(userId, '2026-12');
  expect(savings.rules[0]?.savingsEur).toBeCloseTo(0.002);
  expect(savings.rules[0]?.measurement).toBe('meter');
  expect(
    (
      await db.automationRuntimeDay.findUniqueOrThrow({
        where: { ruleId_date: { ruleId, date: '2026-12-01' } },
      })
    ).minutes,
  ).toBeCloseTo(1);
});
it('ignores reset meters and integrates real power when no meter is provided', async () => {
  now = new Date(+now + 60000);
  await observe(entity(), entity({ energyKwh: 1 }));
  expect(
    (
      await db.automationEnergyDay.findUniqueOrThrow({
        where: { ruleId_date: { ruleId, date: '2026-12-01' } },
      })
    ).kwh,
  ).toBeCloseTo(0.02);
  now = new Date(+now + 60000);
  await observe(
    entity({ energyKwh: null, powerW: 1000 }),
    entity({ energyKwh: null, powerW: 3000 }),
  );
  const day = await db.automationEnergyDay.findUniqueOrThrow({
    where: { ruleId_date: { ruleId, date: '2026-12-01' } },
  });
  expect(day.kwh).toBeCloseTo(0.02 + 2 / 60);
  expect(day.powerReadings).toBe(1);
});
it('retains a real meter total across a gap without inventing hourly allocation or savings', async () => {
  now = new Date(+now + 600000);
  await observe(entity({ energyKwh: 100 }), entity({ energyKwh: 100.1 }), 600000);
  const day = await db.automationEnergyDay.findUniqueOrThrow({
    where: { ruleId_date: { ruleId, date: '2026-12-01' } },
  });
  expect(day.unpricedKwh).toBeCloseTo(0.1);
  const savings = await automationSavings(userId, '2026-12');
  expect(savings.rules[0]?.measuredKwh).toBeGreaterThan(0.1);
  expect(savings.rules[0]?.savingsEur).toBeNull();
});
it('assigns overnight runtime to the window start date across the spring DST jump', async () => {
  await db.automationRule.update({
    where: { id: ruleId },
    data: {
      params: automationParamsSchema.parse({ ...params, windowFrom: '22:00', windowTo: '07:00' }),
    },
  });
  now = new Date('2027-03-28T02:00:30Z');
  await observe(
    entity({ energyKwh: null, powerW: null }),
    entity({ energyKwh: null, powerW: null }),
  );
  const runtime = await db.automationRuntimeDay.findUniqueOrThrow({
    where: { ruleId_date: { ruleId, date: '2027-03-27' } },
  });
  expect(runtime.minutes).toBeCloseTo(1);
});
