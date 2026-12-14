import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { DateTime } from 'luxon';
import bcrypt from 'bcryptjs';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { loadForecastFixtures } from './mocks/v9-forecast.js';
import { mockOptimize } from './mocks/v9-optimizer.js';
import { createApp } from '../src/app.js';
import { automationScheduleSchema } from '../src/api/home-types.js';
import { buildAutomationPlan, automationSavings } from '../src/services/automations.js';
import { officialExecutionPrice } from '../src/services/forecast/execution.js';
import {
  evaluateForecastChanges,
  significantForecastChange,
} from '../src/services/forecast/notifications.js';
import { validSelection } from '../src/services/forecast/optimizer.js';
import { optimizationInput } from '../src/services/forecast/optimizer.js';
import { deadlineDate } from '../src/services/forecast/deadline-helpers.js';
import { forecastSettingsSchema } from '../src/api/forecast-types.js';
import * as solver from '../src/services/forecast/optimizer.js';
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173');
let userId = '',
  ruleId = '';
const serviceToken = config.FORECAST_SERVICE_TOKEN;
beforeAll(async () => {
  config.FORECAST_SERVICE_TOKEN = 'isolated-test-forecast-token-32-bytes';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: URL, options: RequestInit) => {
      if (url.pathname !== '/plan') throw new Error('No external network in automation tests');
      return Response.json(mockOptimize(optimizationInput.parse(JSON.parse(String(options.body)))));
    }),
  );
  await seed();
  await loadFixtures();
  await loadForecastFixtures();
  const credentials = { email: 'maps@hommik.example', password: 'Test-Forecast-Pine-9537!' };
  await db.user.update({
    where: { email: credentials.email },
    data: { passwordHash: await bcrypt.hash(credentials.password, 4) },
  });
  await owner.post('/api/v1/auth/login').send(credentials).expect(200);
  const user = await db.user.findUniqueOrThrow({ where: { email: 'maps@hommik.example' } });
  userId = user.id;
  ruleId = (await db.automationRule.findFirstOrThrow({ where: { userId } })).id;
}, 60000);
afterAll(async () => {
  config.FORECAST_SERVICE_TOKEN = serviceToken;
  if (userId) await db.forecastSettings.deleteMany({ where: { userId } });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('plans one remaining task across multiple forecast days and returns a date slice without duplicating its target', async () => {
  const deadline = DateTime.now()
    .setZone('Europe/Tallinn')
    .plus({ days: 3 })
    .startOf('hour')
    .toUTC()
    .toISO()!;
  await owner
    .patch('/api/v1/me/automations/' + ruleId)
    .send({
      params: {
        planning: 'deadline',
        deadline,
        allowForecast: true,
        hours: 1,
        minOnMinutesPerDay: 0,
        maxRuntimeMinutes: 60,
      },
    })
    .expect(200);
  const response = await owner.get('/api/v1/me/automations/' + ruleId + '/schedule').expect(200),
    plan = automationScheduleSchema.parse(response.body);
  expect(plan.status, JSON.stringify(plan)).toBe('planned');
  expect(plan.tentative).toBe(true);
  expect(
    plan.intervals.reduce((sum, row) => sum + Date.parse(row.to) - Date.parse(row.from), 0),
  ).toBe(3600000);
  expect(plan.deadline).toBe(deadline);
  const date = DateTime.fromISO(plan.intervals[0]!.from, { zone: 'Europe/Tallinn' }).toISODate()!,
    slice = automationScheduleSchema.parse(
      (await owner.get('/api/v1/me/automations/' + ruleId + '/schedule?date=' + date).expect(200))
        .body,
    );
  expect(slice.date).toBe(date);
  expect(
    slice.intervals.every(
      (row) => DateTime.fromISO(row.from, { zone: 'Europe/Tallinn' }).toISODate() === date,
    ),
  ).toBe(true);
});
it('keeps task progress on a name edit and resets it only for a new target/deadline', async () => {
  await db.automationRule.update({ where: { id: ruleId }, data: { taskCompletedMinutes: 30 } });
  const before = await db.automationRule.findUniqueOrThrow({ where: { id: ruleId } });
  await owner
    .patch('/api/v1/me/automations/' + ruleId)
    .send({ name: 'Charge by Friday' })
    .expect(200);
  const unchanged = await db.automationRule.findUniqueOrThrow({ where: { id: ruleId } });
  expect(unchanged.taskCompletedMinutes).toBe(30);
  expect(unchanged.taskStartedAt).toEqual(before.taskStartedAt);
  const plan = await buildAutomationPlan(unchanged);
  expect(
    plan.data.intervals.reduce((sum, row) => sum + Date.parse(row.to) - Date.parse(row.from), 0),
  ).toBe(1800000);
  await owner
    .patch('/api/v1/me/automations/' + ruleId)
    .send({ params: { hours: 1.5 } })
    .expect(200);
  expect(
    (await db.automationRule.findUniqueOrThrow({ where: { id: ruleId } })).taskCompletedMinutes,
  ).toBe(0);
});
it('checks every solver constraint again and rejects a spoofed or duplicate selection', () => {
  const input = {
    prices: [10, 5, 8, 2],
    groups: [0, 0, 1, 1],
    contiguous: [false, true, true, true],
    minimum: { '0': 1, '1': 1 },
    needed: 2,
    maxRun: 1,
    initialRun: 0,
  };
  expect(validSelection(input, [1, 3])).toBe(true);
  expect(validSelection(input, [1, 1])).toBe(false);
  expect(validSelection(input, [1, 2])).toBe(false);
  expect(validSelection(input, [0, 1])).toBe(false);
  expect(
    deadlineDate(
      { windowFrom: '22:00', windowTo: '07:00' },
      DateTime.fromISO('2026-03-29T04:30', { zone: 'Europe/Tallinn' }),
    ),
  ).toBe('2026-03-28');
});
it('adds a valid weekly-electricity scene to the paired mock display', async () => {
  const { deviceFeed } = await import('../src/services/device-feed.js'),
    { forecastSummarySchema } = await import('../src/api/forecast-types.js'),
    device = await db.device.findUniqueOrThrow({ where: { id: 'fixture-wall-display' } }),
    feed = await deviceFeed(device),
    scene = feed.scenes.find((item) => item.type === 'electricity-week');
  expect(scene).toBeDefined();
  expect(forecastSummarySchema.safeParse(scene!.data).success).toBe(true);
  const { invalidateElectricityPlans } = await import('../src/services/electricity-plans.js');
  await invalidateElectricityPlans();
  const refreshed = await deviceFeed(device);
  expect(refreshed.planId).not.toBe(feed.planId);
  expect(await db.devicePlan.findUnique({ where: { id: feed.planId } })).not.toBeNull();
});
it('never authorizes forecast or stale/corrected prices to start a load', async () => {
  expect(await officialExecutionPrice(userId, { source: 'forecast', finalCentsKwh: 1 })).toBe(
    false,
  );
  const { getElectricity } = await import('../src/services/electricity.js'),
    data = await getElectricity('today', userId),
    current = data.current!;
  expect(current).not.toBeNull();
  expect(
    await officialExecutionPrice(userId, {
      source: 'official',
      finalCentsKwh: current.finalCentsKwh,
    }),
  ).toBe(true);
  expect(
    await officialExecutionPrice(userId, {
      source: 'official',
      finalCentsKwh: current.finalCentsKwh + 1,
    }),
  ).toBe(false);
  const key =
      'electricity:' +
      DateTime.now().setZone('Europe/Tallinn').startOf('day').toJSDate().toISOString(),
    stamp = await db.apiCache.findUniqueOrThrow({ where: { key } });
  await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(0) } });
  expect(
    await officialExecutionPrice(userId, {
      source: 'official',
      finalCentsKwh: current.finalCentsKwh,
    }),
  ).toBe(false);
  await db.apiCache.update({ where: { key }, data: { expiresAt: stamp.expiresAt } });
});
it('does not present a forecast counterfactual as measured savings', async () => {
  const month = DateTime.now().setZone('Europe/Tallinn').toFormat('yyyy-MM'),
    date = month + '-01';
  await db.automationEnergyDay.upsert({
    where: { ruleId_date: { ruleId, date } },
    create: { ruleId, date, kwh: 2, costEur: 0.5, unbaselinedKwh: 2, meterReadings: 1 },
    update: { kwh: 2, costEur: 0.5, unpricedKwh: 0, unbaselinedKwh: 2, meterReadings: 1 },
  });
  const report = await automationSavings(userId, month),
    rule = report.rules.find((value) => value.ruleId === ruleId)!;
  expect(rule.actualCostEur).toBe(0.5);
  expect(rule.savingsEur).toBeNull();
  expect(rule.uniformCostEur).toBeNull();
});
it('applies both opt-in thresholds, including negative and near-zero prices', () => {
  const settings = forecastSettingsSchema.parse({
    notifyChanges: true,
    minChangeCentsKwh: 2,
    minChangePercent: 25,
  });
  expect(significantForecastChange(10, 11, settings).significant).toBe(false);
  expect(significantForecastChange(10, 13, settings).significant).toBe(true);
  expect(significantForecastChange(-3, -1, settings).significant).toBe(true);
  expect(Number.isFinite(significantForecastChange(0, 3, settings).percent)).toBe(true);
});
it('sends one private change notice per date/direction/day and never sends from stale data', async () => {
  await owner.put('/api/v1/me/forecast-settings').send({ notifyChanges: true }).expect(200);
  expect((await evaluateForecastChanges()).notified).toBe(0);
  const snapshot = await db.forecastSnapshot.findUniqueOrThrow({
      where: { id: 'fixture-forecast-snapshot' },
    }),
    payload = snapshot.payload as { slots: { p10: number; p50: number; p90: number }[] };
  for (const slot of payload.slots) {
    slot.p10 += 100;
    slot.p50 += 100;
    slot.p90 += 100;
  }
  await db.forecastSnapshot.update({ where: { id: snapshot.id }, data: { payload } });
  const changed = await evaluateForecastChanges();
  expect(changed.notified).toBeGreaterThan(0);
  expect((await evaluateForecastChanges()).notified).toBe(0);
  const notices = await db.notification.findMany({ where: { userId, type: 'forecast' } });
  expect(notices).toHaveLength(changed.notified);
  expect(
    await db.streamMessage.count({ where: { recipientUserId: userId, type: 'alert.triggered' } }),
  ).toBeGreaterThan(0);
  await db.forecastSnapshot.update({
    where: { id: snapshot.id },
    data: { expiresAt: new Date(0) },
  });
  expect((await evaluateForecastChanges()).notified).toBe(0);
});
it('reserves an official daily minimum if the optimizer fails, without claiming the whole task is planned', async () => {
  const window = DateTime.now().setZone('Europe/Tallinn').toFormat('HH:mm');
  await db.forecastSnapshot.update({
    where: { id: 'fixture-forecast-snapshot' },
    data: { expiresAt: new Date(Date.now() + 3600000) },
  });
  await owner
    .patch('/api/v1/me/automations/' + ruleId)
    .send({ params: { minOnMinutesPerDay: 15, windowFrom: window, windowTo: window } })
    .expect(200);
  const row = await db.automationRule.findUniqueOrThrow({ where: { id: ruleId } }),
    spy = vi.spyOn(solver, 'optimizeDeadline').mockRejectedValueOnce(new Error('Service down'));
  const plan = await buildAutomationPlan(row);
  expect(plan.data.status).toBe('partial');
  expect(plan.data.reason).toBe('OPTIMIZER_UNAVAILABLE_MINIMUM_ONLY');
  expect(
    plan.data.intervals.reduce((sum, slot) => sum + Date.parse(slot.to) - Date.parse(slot.from), 0),
  ).toBe(15 * 60000);
  expect(plan.prices.every((slot) => slot.source === 'official')).toBe(true);
  spy.mockRestore();
});
