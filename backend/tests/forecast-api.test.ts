import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { forecastEndpoints } from '../src/api/v9-schemas.js';
import { forecastFixtureDocument, loadForecastFixtures } from '../tests/mocks/v9-forecast.js';
import {
  forecastSchema,
  forecastAccuracySchema,
  forecastSummarySchema,
  forecastBestDaysSchema,
} from '../src/api/forecast-types.js';
import { assertDatabaseMode } from '../src/services/runtime.js';
import { getElectricityForecast } from '../src/services/forecast/read.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  other = request.agent(app).set('Origin', 'http://localhost:5173');
let ownerId = '';
beforeAll(async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('No external network in forecast contract tests')),
  );
  await seed();
  await loadFixtures();
  await loadForecastFixtures();
  ownerId = (
    await owner
      .post('/api/v1/auth/register')
      .send({
        email: 'forecast-owner@hommik.test',
        displayName: 'Forecast Owner',
        password: 'Forecast-Pine-9537!',
      })
      .expect(201)
  ).body.user.id as string;
  await other
    .post('/api/v1/auth/register')
    .send({
      email: 'forecast-other@hommik.test',
      displayName: 'Other',
      password: 'Forecast-Forest-2953!',
    })
    .expect(201);
}, 60000);
afterAll(async () => {
  if (ownerId) await db.forecastSettings.deleteMany({ where: { userId: ownerId } });
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('provides a strictly valid explicit fixture for every new v9 endpoint', () => {
  const document = forecastFixtureDocument as unknown as {
    endpointFixtures: Record<string, string>;
    responses: Record<string, unknown>;
  };
  for (const endpoint of forecastEndpoints) {
    const key = document.endpointFixtures[endpoint.method.toUpperCase() + ' ' + endpoint.path];
    expect(key).toBeTruthy();
    expect(endpoint.response!.safeParse(document.responses[key!]).success, endpoint.path).toBe(
      true,
    );
  }
});
it('provides complete v9 fixtures for changed automation and device-feed responses', async () => {
  const { endpoints } = await import('../src/api/schemas.js'),
    document = forecastFixtureDocument as unknown as {
      changedEndpointFixtures: Record<string, string>;
      responses: Record<string, unknown>;
    };
  for (const [operation, key] of Object.entries(document.changedEndpointFixtures)) {
    const [method, path] = operation.split(' '),
      endpoint = endpoints.find((row) => row.method === method!.toLowerCase() && row.path === path);
    expect(endpoint?.response?.safeParse(document.responses[key]).success, operation).toBe(true);
  }
});
it('returns a full week with official tomorrow replacing the model and personalized final prices', async () => {
  const response = await owner.get('/api/v1/electricity/forecast?days=7').expect(200),
    data = forecastSchema.parse(response.body);
  expect(data.missingDates).toEqual([]);
  expect(data.slots.some((row) => row.source === 'forecast')).toBe(true);
  expect(data.slots.some((row) => row.source === 'official')).toBe(true);
  expect(
    data.slots
      .filter((row) => row.source === 'official')
      .every(
        (row) =>
          row.p10 === row.p50 &&
          row.p50 === row.p90 &&
          row.modelVersion === null &&
          row.confidence === 'high',
      ),
  ).toBe(true);
  expect(data.slots.every((row) => Number.isFinite(row.finalCentsKwhP50))).toBe(true);
  await owner.put('/api/v1/me/energy-settings').send({ sellerMarginCentsKwh: 2 }).expect(200);
  const changed = forecastSchema.parse(
    (await owner.get('/api/v1/electricity/forecast?days=7').expect(200)).body,
  );
  expect(changed.slots[0]!.finalCentsKwhP50 - data.slots[0]!.finalCentsKwhP50).toBeCloseTo(
    2 * 1.24,
    8,
  );
});
it('reports missing accuracy until an evaluated model is active', async () => {
  const data = forecastAccuracySchema.parse(
    (await viewerRequest(app).get('/api/v1/electricity/forecast/accuracy').expect(200)).body,
  );
  expect(data.metrics).toHaveLength(7);
  expect(data.available).toBe(false);
  expect(data.metrics.every(({ mae, samples }) => mae === null && samples === 0)).toBe(true);
  expect(data.warnings).toContain('NO_COMPLETED_BACKTEST');
});
it('uses a received official interval even before the conservative historical publication cutoff', async () => {
  const { DateTime } = await import('luxon');
  const at = DateTime.now().setZone('Europe/Tallinn').startOf('day').plus({ days: 2 }).toUTC();
  const id = 'received-official-interval';
  await db.forecastObservation.create({
    data: {
      id,
      provider: 'elering-prices',
      kind: 'price',
      area: 'EE',
      pointId: '',
      validAt: at.toJSDate(),
      to: at.plus({ hours: 1 }).toJSDate(),
      availableAt: at.toJSDate(),
      provenance: 'historical-final',
      values: { price: -12 },
      origin: 'real',
    },
  });
  try {
    const data = await getElectricityForecast(7, undefined, false);
    const official = data.slots.find((slot) => Date.parse(slot.from) === +at)!;
    expect(official.source).toBe('official');
    expect([official.p10, official.p50, official.p90]).toEqual([-12, -12, -12]);
  } finally {
    await db.forecastObservation.delete({ where: { id } });
  }
});
it.each(['et', 'en'])('builds a complete numeric template summary in %s', async (language) => {
  const data = forecastSummarySchema.parse(
    (await owner.get('/api/v1/electricity/forecast/summary?language=' + language).expect(200)).body,
  );
  expect(data.days).toHaveLength(7);
  expect(data.language).toBe(language);
  expect(data.days.every((day) => day.text.length > 20)).toBe(true);
  if (language === 'ru') expect(data.days.some((day) => day.text.includes('прогноз'))).toBe(true);
});
it('selects quarter-hour task durations and preserves scenario cost ordering', async () => {
  const data = forecastBestDaysSchema.parse(
    (await owner.get('/api/v1/electricity/forecast/best-days?hours=0.25&kwh=2').expect(200)).body,
  );
  expect(data.windows).toHaveLength(7);
  for (const window of data.windows) {
    expect(Date.parse(window.to) - Date.parse(window.from)).toBe(900000);
    expect(window.costEurP50).toBeCloseTo((window.avgFinalCentsKwhP50 * 2) / 100);
    expect(window.costEurP10!).toBeLessThanOrEqual(window.costEurP50! + 1e-10);
    expect(window.costEurP90!).toBeGreaterThanOrEqual(window.costEurP50! - 1e-10);
  }
});
it('keeps notification settings private, off by default, partial and strictly validated', async () => {
  await request(app).get('/api/v1/me/forecast-settings').expect(401);
  expect(
    (await owner.get('/api/v1/me/forecast-settings').expect(200)).body.settings.notifyChanges,
  ).toBe(false);
  const changed = await owner
    .put('/api/v1/me/forecast-settings')
    .send({ notifyChanges: true, minChangePercent: 30 })
    .expect(200);
  expect(changed.body.settings).toEqual({
    notifyChanges: true,
    minChangeCentsKwh: 2,
    minChangePercent: 30,
  });
  expect(
    (await other.get('/api/v1/me/forecast-settings').expect(200)).body.settings.notifyChanges,
  ).toBe(false);
  await owner.put('/api/v1/me/forecast-settings').send({ minChangePercent: 0 }).expect(400);
  await owner.put('/api/v1/me/forecast-settings').send({ unknown: true }).expect(400);
});
it('requires a verified administrator and exposes no secret configuration', async () => {
  await request(app).get('/api/v1/admin/forecast').expect(401);
  await owner.get('/api/v1/admin/forecast').expect(403);
  await db.user.update({ where: { id: ownerId }, data: { role: 'admin', emailVerified: false } });
  await owner.get('/api/v1/admin/forecast').expect(403);
  await db.user.update({ where: { id: ownerId }, data: { emailVerified: true } });
  const response = await owner.get('/api/v1/admin/forecast').expect(200);
  expect(JSON.stringify(response.body)).not.toContain('FORECAST_SERVICE_TOKEN');
});
it('rejects invalid horizons, duration increments, languages and unknown query keys', async () => {
  for (const path of [
    '/electricity/forecast?days=8',
    '/electricity/forecast?days=0',
    '/electricity/forecast?extra=1',
    '/electricity/forecast/summary?language=de',
    '/electricity/forecast/best-days?hours=1.1',
    '/electricity/forecast/best-days?kwh=-1',
  ])
    await viewerRequest(app)
      .get('/api/v1' + path)
      .expect(400);
});
it('does not fall back to forecast fixtures in real mode and refuses a fixture database', async () => {
  const initial = { NODE_ENV: config.NODE_ENV };
  const fixtures = await db.forecastSnapshot.count({ where: { origin: 'fixture' } });
  expect(fixtures).toBeGreaterThan(0);
  try {
    config.NODE_ENV = 'production';
    await expect(loadForecastFixtures()).rejects.toThrow('isolated test runner');
    await expect(assertDatabaseMode()).rejects.toThrow('fixture-backed');
    const data = await getElectricityForecast(7, undefined, false);
    expect(data.slots.every((slot) => slot.source === 'official')).toBe(true);
    expect(data.warnings).toContain('NO_EVALUATED_FORECAST_AVAILABLE');
    const accuracy = forecastAccuracySchema.parse(
      (await viewerRequest(app).get('/api/v1/electricity/forecast/accuracy').expect(200)).body,
    );
    expect(accuracy.available).toBe(false);
    expect(accuracy.metrics.every((metric) => metric.mae === null)).toBe(true);
    expect(await db.forecastSnapshot.count({ where: { origin: 'fixture' } })).toBe(fixtures);
  } finally {
    Object.assign(config, initial);
  }
});
