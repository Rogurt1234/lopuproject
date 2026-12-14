import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, beforeEach, afterEach, afterAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { qualityEndpoints } from '../src/api/v13-quality.js';
import { checkDataQuality, backfillQuality } from '../src/services/quality/report.js';
import { recordQuality, observeSource } from '../src/services/quality/observe.js';
import { cached, writeCache } from '../src/services/cache.js';
import { z } from 'zod';
import { dayRange } from '../src/lib/time.js';
import { AppError } from '../src/lib/errors.js';
import { invalidateReadSnapshots } from '../src/services/read-snapshots.js';

const viewerRequest = authenticatedRequests();

const app = createApp(),
  origin = 'http://localhost:5173',
  admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin);
const prefix = 'quality-' + randomUUID(),
  sourceId = prefix;
const original = { JOBS_ENABLED: config.JOBS_ENABLED, MOCK_MODE: config.MOCK_MODE };
let adminId = '',
  userId = '';
beforeAll(async () => {
  await seed();
  await loadFixtures();
  for (const [agent, name] of [
    [admin, 'admin'],
    [user, 'user'],
  ] as const) {
    const result = await agent
      .post('/api/v1/auth/register')
      .send({
        email: prefix + name + '@hommik.test',
        displayName: name,
        password: 'Delta_River!Cedar_53169',
      })
      .expect(201);
    if (name === 'admin') adminId = String(result.body.user.id);
    else userId = String(result.body.user.id);
  }
  await db.user.update({ where: { id: adminId }, data: { role: 'admin', emailVerified: true } });
  await db.newsSource.create({
    data: {
      id: sourceId,
      name: 'Quality test source',
      feedUrl: 'https://hommik.invalid/quality-test',
      language: 'et',
    },
  });
}, 60000);
beforeEach(async () => {
  invalidateReadSnapshots(adminId);
  config.MOCK_MODE = false;
  config.JOBS_ENABLED = true;
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'quality:summary:' } } });
  await db.sourceQualitySample.deleteMany({ where: { sourceId } });
  await db.sourceQualityAlert.deleteMany({ where: { sourceId } });
});
afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(config, original);
});
afterAll(async () => {
  await db.sourceQualitySample.deleteMany({ where: { sourceId } });
  await db.sourceQualityAlert.deleteMany({ where: { sourceId } });
  await db.newsSource.delete({ where: { id: sourceId } });
  await db.user.deleteMany({ where: { id: { in: [adminId, userId] } } });
  await db.$disconnect();
});
it('enforces enabled verified administration and validates every new endpoint', async () => {
  await request(app).get('/api/v1/admin/data-quality').expect(401);
  await user.get('/api/v1/admin/data-quality').expect(403);
  const result = await admin.get('/api/v1/admin/data-quality?sourceId=' + sourceId).expect(200);
  qualityEndpoints[0]!.response!.parse(result.body);
  expect(result.body.sources).toHaveLength(1);
  expect(result.body.sources[0].state).toBe('unobserved');
  await admin.get('/api/v1/admin/data-quality?hours=0').expect(400);
  await admin.get('/api/v1/admin/data-quality/alerts?cursor=unknown').expect(400);
});
it('opens one incident, acknowledges idempotently, resolves and reopens without sending messages', async () => {
  const now = new Date();
  await recordQuality({
    sourceId,
    itemCount: 0,
    success: false,
    implausible: true,
    observedAt: new Date(+now - 1000),
  });
  await checkDataQuality(now);
  await checkDataQuality(now);
  let incidents = await db.sourceQualityAlert.findMany({ where: { sourceId } });
  expect(incidents).toHaveLength(1);
  const id = incidents[0]!.id;
  const listed = await admin.get('/api/v1/admin/data-quality/alerts?status=open').expect(200);
  qualityEndpoints[1]!.response!.parse(listed.body);
  expect(listed.body.alerts.some((v: { id: string }) => v.id === id)).toBe(true);
  const first = await admin
    .post('/api/v1/admin/data-quality/alerts/' + id + '/ack')
    .send({})
    .expect(200);
  qualityEndpoints[2]!.response!.parse(first.body);
  const second = await admin
    .post('/api/v1/admin/data-quality/alerts/' + id + '/ack')
    .send({})
    .expect(200);
  expect(second.body.alert.acknowledgedAt).toBe(first.body.alert.acknowledgedAt);
  expect(
    await db.adminAudit.count({
      where: { actorId: adminId, action: 'POST /admin/data-quality/alerts/:id/ack', status: 200 },
    }),
  ).toBe(2);
  await recordQuality({ sourceId, itemCount: 1, success: true, observedAt: new Date(+now + 1000) });
  await checkDataQuality(new Date(+now + 2000));
  expect(
    (await db.sourceQualityAlert.findUniqueOrThrow({ where: { id } })).resolvedAt,
  ).not.toBeNull();
  await recordQuality({
    sourceId,
    itemCount: 0,
    success: false,
    implausible: true,
    observedAt: new Date(+now + 3000),
  });
  await checkDataQuality(new Date(+now + 4000));
  incidents = await db.sourceQualityAlert.findMany({ where: { sourceId } });
  expect(incidents).toHaveLength(1);
  expect(incidents[0]).toMatchObject({ acknowledgedAt: null, resolvedAt: null });
});
it('backfills historical counts once without inventing unknown parse/duplicate outcomes', async () => {
  const fetch = await db.feedFetch.create({
    data: {
      sourceId,
      status: 'success',
      createdCount: 7,
      finishedAt: new Date(Date.now() - 3600000),
    },
  });
  await backfillQuality();
  await backfillQuality();
  const rows = await db.sourceQualitySample.findMany({ where: { id: 'feed:' + fetch.id } });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ itemCount: 7, parseError: null, duplicateCount: null });
  await recordQuality({
    id: 'feed:' + fetch.id,
    sourceId,
    itemCount: 7,
    success: true,
    inputCount: 30,
    invalidCount: 0,
    duplicateCount: 1,
    parseError: false,
  });
  expect(
    (await db.sourceQualitySample.findUniqueOrThrow({ where: { id: 'feed:' + fetch.id } }))
      .duplicateCount,
  ).toBe(1);
});
it('records only refreshes and preserves a real cached value after rejecting bad input', async () => {
  const key = 'weather:' + prefix;
  const good = z.object({ temperature: z.number() });
  const loader = vi.fn(async () => ({ temperature: 5 }));
  const start = await db.sourceQualitySample.count({ where: { sourceId: 'weather' } });
  await cached(key, 60000, good.parse, loader);
  await cached(key, 60000, good.parse, loader);
  expect(loader).toHaveBeenCalledTimes(1);
  expect(await db.sourceQualitySample.count({ where: { sourceId: 'weather' } })).toBe(start + 1);
  await writeCache(key, { temperature: 5 }, -1, 'real');
  const result = await cached(
    key,
    60000,
    good.parse,
    async () => ({ temperature: 'invalid' }) as unknown as { temperature: number },
  );
  expect(result).toMatchObject({ data: { temperature: 5 }, stale: true });
  expect((await db.apiCache.findUniqueOrThrow({ where: { key } })).payload).toEqual({
    temperature: 5,
  });
  await db.apiCache.delete({ where: { key } });
});
it('quarantines impossible real weather before replacing cache and returns stale existing data', async () => {
  const prior = await db.apiCache.findUniqueOrThrow({ where: { key: 'weather:tallinn' } });
  await writeCache('weather:tallinn', prior.payload, -1, 'real');
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({
        current: {
          temperature_2m: 200,
          apparent_temperature: 5,
          wind_speed_10m: 5,
          wind_direction_10m: 90,
          precipitation: 0,
          weather_code: 3,
        },
        hourly: {
          time: [Math.floor(Date.now() / 1000)],
          temperature_2m: [5],
          precipitation_probability: [0],
          weather_code: [3],
        },
        daily: {
          time: [Math.floor(Date.now() / 1000)],
          temperature_2m_min: [0],
          temperature_2m_max: [10],
          precipitation_sum: [0],
          weather_code: [3],
          sunrise: [1],
          sunset: [2],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ),
  );
  const result = await viewerRequest(app).get('/api/v1/weather?city=tallinn').expect(200);
  expect(result.body.stale).toBe(true);
  expect(result.body.current.tempC).not.toBe(200);
  expect(
    (await db.apiCache.findUniqueOrThrow({ where: { key: 'weather:tallinn' } })).payload,
  ).toEqual(prior.payload);
  expect(
    await db.sourceQualitySample.count({ where: { sourceId: 'weather', implausible: true } }),
  ).toBeGreaterThan(0);
});
it('quarantines impossible spot prices before updating history', async () => {
  const { start, end } = dayRange('today'),
    key = 'electricity:' + start.toISOString();
  await writeCache(key, { resolutionMinutes: 15 }, -1, 'real');
  const before = await db.electricityPrice.findMany({
    where: { area: 'ee', from: { gte: start, lt: end } },
    orderBy: { from: 'asc' },
  });
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({ success: true, data: { ee: [{ timestamp: +start / 1000, price: 20000 }] } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ),
  );
  const response = await viewerRequest(app).get('/api/v1/electricity?day=today').expect(200);
  expect(response.body.stale).toBe(true);
  expect(
    await db.electricityPrice.findMany({
      where: { area: 'ee', from: { gte: start, lt: end } },
      orderBy: { from: 'asc' },
    }),
  ).toEqual(before);
  expect(
    await db.sourceQualitySample.count({ where: { sourceId: 'electricity', implausible: true } }),
  ).toBeGreaterThan(0);
});
it('keeps fixture samples and incidents out of real reports and acknowledgement', async () => {
  await db.sourceQualitySample.create({
    data: { sourceId, origin: 'fixture', itemCount: 999, success: false, implausible: true },
  });
  const alert = await db.sourceQualityAlert.create({
    data: { sourceId, origin: 'fixture', code: 'implausible', severity: 'critical' },
  });
  const report = await admin.get('/api/v1/admin/data-quality?sourceId=' + sourceId).expect(200);
  expect(report.body.sources[0]).toMatchObject({
    state: 'unobserved',
    issues: [],
    metrics: { sampleCount: 0, itemsLastHour: 0 },
  });
  const listed = await admin.get('/api/v1/admin/data-quality/alerts?status=all').expect(200);
  expect(listed.body.alerts.some((row: { id: string }) => row.id === alert.id)).toBe(false);
  await admin
    .post('/api/v1/admin/data-quality/alerts/' + alert.id + '/ack')
    .send({})
    .expect(404);
});
it('retains open incidents while pruning expired samples and long-resolved incidents', async () => {
  const now = new Date();
  const old = await db.sourceQualitySample.create({
    data: { sourceId, observedAt: new Date(+now - 15 * 86400000), itemCount: 0, success: false },
  });
  await recordQuality({
    sourceId,
    itemCount: 0,
    success: false,
    implausible: true,
    observedAt: new Date(+now - 1000),
  });
  const resolved = await db.sourceQualityAlert.create({
    data: {
      sourceId,
      code: 'flood',
      severity: 'warning',
      resolvedAt: new Date(+now - 91 * 86400000),
    },
  });
  const open = await db.sourceQualityAlert.create({
    data: {
      sourceId,
      code: 'implausible',
      severity: 'critical',
      openedAt: new Date(+now - 91 * 86400000),
    },
  });
  await checkDataQuality(now);
  expect(await db.sourceQualitySample.findUnique({ where: { id: old.id } })).toBeNull();
  expect(await db.sourceQualityAlert.findUnique({ where: { id: resolved.id } })).toBeNull();
  expect(await db.sourceQualityAlert.findUniqueOrThrow({ where: { id: open.id } })).toMatchObject({
    resolvedAt: null,
  });
});
it('does not count policy rejection as an upstream failure', async () => {
  const before = await db.sourceQualitySample.count();
  await expect(
    observeSource('weather', async () => {
      throw new AppError(503, 'FEATURE_DISABLED', 'Disabled');
    }),
  ).rejects.toMatchObject({ code: 'FEATURE_DISABLED' });
  expect(await db.sourceQualitySample.count()).toBe(before);
});
it('keeps normal data delivery working if quality recording itself is unavailable', async () => {
  vi.spyOn(db.sourceQualitySample, 'upsert').mockRejectedValue(new Error('monitor unavailable'));
  await expect(observeSource('weather', async () => ({ count: 3 }))).resolves.toEqual({ count: 3 });
});
it('serves the last real quality report stale during a query failure', async () => {
  const first = await admin.get('/api/v1/admin/data-quality').expect(200);
  expect(first.body.stale).toBe(false);
  await db.apiCache.updateMany({
    where: { key: 'quality:summary:real:24' },
    data: { expiresAt: new Date(0) },
  });
  const failingQuery = vi
    .spyOn(db.sourceQualitySample, 'findMany')
    .mockRejectedValue(new Error('temporary database query failure'));
  const retained = await admin.get('/api/v1/admin/data-quality').expect(200);
  expect(retained.headers['x-hommik-cache']).toBe('HIT');
  expect(retained.body.stale).toBe(false);
  expect(failingQuery).not.toHaveBeenCalled();
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 16000);
  const next = await admin.get('/api/v1/admin/data-quality').expect(200);
  expect(failingQuery).toHaveBeenCalled();
  expect(next.body.stale).toBe(true);
  expect(next.body.sources).toEqual(first.body.sources);
});
