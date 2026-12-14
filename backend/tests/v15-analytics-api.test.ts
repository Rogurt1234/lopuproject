import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, beforeEach, afterEach, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { analyticsEndpoints } from '../src/api/v15-analytics.js';
import { collectAnalytics } from '../src/services/analytics/collect.js';
import { saveAnalyticsSettings } from '../src/services/analytics/settings.js';
import { analyticsRetention } from '../src/services/analytics/retention.js';
import { additionalAccountData } from '../src/services/account-export.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { loadAnalyticsFixtures } from '../tests/mocks/v15-analytics.js';
import raw from '../tests/mocks/data/v15-analytics.json' with { type: 'json' };

const viewerRequest = authenticatedRequests();

const app = createApp(),
  origin = 'http://localhost:5173',
  admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin),
  other = request.agent(app).set('Origin', origin),
  prefix = 'analytics-' + randomUUID();
const password = 'Cedar_River!Delta_52693',
  flags: string[] = [];
let adminId = '',
  userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0;
const batch = () => ({
  ...raw.input,
  batchId: randomUUID(),
  events: [{ ...raw.input.events[0], occurredAt: new Date().toISOString() }],
});
const day = () => DateTime.now().setZone('Europe/Tallinn').toISODate()!;
beforeAll(async () => {
  await seed();
  for (const [agent, name] of [
    [admin, 'admin'],
    [user, 'user'],
    [other, 'other'],
  ] as const) {
    const result = await agent
      .post('/api/v1/auth/register')
      .send({ email: prefix + name + '@hommik.test', displayName: name, password })
      .expect(201);
    if (name === 'admin') adminId = String(result.body.user.id);
    else if (name === 'user') userId = String(result.body.user.id);
    else otherId = String(result.body.user.id);
  }
  await db.user.update({ where: { id: adminId }, data: { role: 'admin', emailVerified: true } });
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
});
beforeEach(async () => {
  await db.analyticsCounter.deleteMany();
  await db.analyticsBatch.deleteMany();
  await db.analyticsConsent.deleteMany({ where: { userId: { in: [adminId, userId, otherId] } } });
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'analytics:trends:' } } });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [adminId, userId, otherId] } } });
  await db.$disconnect();
});
it('defaults accounts off, scopes consent and requires authentication/administration', async () => {
  await request(app).get('/api/v1/me/analytics-settings').expect(401);
  const settings = await user.get('/api/v1/me/analytics-settings').expect(200);
  analyticsEndpoints[0]!.response!.parse(settings.body);
  expect(settings.body).toMatchObject({
    enabled: false,
    available: false,
    reason: 'CONSENT_REQUIRED',
  });
  const saved = await user.put('/api/v1/me/analytics-settings').send({ enabled: true }).expect(200);
  analyticsEndpoints[1]!.response!.parse(saved.body);
  expect(saved.body.available).toBe(true);
  expect((await other.get('/api/v1/me/analytics-settings').expect(200)).body.enabled).toBe(false);
  await user.get('/api/v1/admin/analytics').expect(403);
  await request(app).get('/api/v1/admin/analytics').expect(401);
});
it('drops nonconsenting authenticated batches without retaining a ledger or counters', async () => {
  const response = await user.post('/api/v1/analytics/events').send(batch()).expect(202);
  analyticsEndpoints[3]!.response!.parse(response.body);
  expect(response.body).toMatchObject({
    accepted: 0,
    ignored: 1,
    duplicate: false,
    available: false,
    reason: 'CONSENT_REQUIRED',
  });
  expect(await db.analyticsCounter.count()).toBe(0);
  expect(await db.analyticsBatch.count()).toBe(0);
});
it('counts authenticated opt-in without storing identities or raw event history', async () => {
  await saveAnalyticsSettings({ userId }, true);
  const input = batch();
  await request(app).post('/api/v1/analytics/events').send(input).expect(401);
  const response = await user.post('/api/v1/analytics/events').send(input).expect(202);
  expect(response.body).toMatchObject({
    accepted: 1,
    ignored: 0,
    duplicate: false,
    available: true,
  });
  const counters = await db.analyticsCounter.findMany(),
    ledgers = await db.analyticsBatch.findMany();
  expect(counters).toHaveLength(1);
  expect(counters[0]).toMatchObject({
    origin: 'real',
    day: day(),
    kind: 'scene.view',
    feature: 'electricity',
    scene: 'electricity',
    count: 1n,
  });
  expect(Object.keys(counters[0]!).sort()).toEqual(
    ['origin', 'day', 'kind', 'feature', 'scene', 'count'].sort(),
  );
  expect(Object.keys(ledgers[0]!).sort()).toEqual(
    ['origin', 'key', 'countsHash', 'expiresAt'].sort(),
  );
  const encoded = JSON.stringify({ counters, ledgers }, (_key, value) =>
    typeof value === 'bigint' ? value.toString() : value,
  );
  for (const sensitive of [userId, deviceId, input.batchId, input.events[0]!.occurredAt])
    expect(encoded).not.toContain(sensitive);
  expect(ledgers[0]!.key).toMatch(/^[a-f0-9]{64}$/);
});
it('deduplicates concurrent retries and rejects conflicting normalized counts', async () => {
  await saveAnalyticsSettings({ userId }, true);
  const input = batch();
  const results = await Promise.all([
    collectAnalytics(input, { userId }),
    collectAnalytics(input, { userId }),
  ]);
  expect(results.map((value) => value.accepted).sort()).toEqual([0, 1]);
  expect(results.some((value) => value.duplicate)).toBe(true);
  const response = await user
    .post('/api/v1/analytics/events')
    .send({ ...input, events: [{ ...input.events[0], count: 2 }] })
    .expect(409);
  expect(response.body.error.code).toBe('ANALYTICS_BATCH_CONFLICT');
  expect((await db.analyticsCounter.findFirstOrThrow()).count).toBe(1n);
  expect(await db.analyticsBatch.count()).toBe(1);
});
it('revocation stops subsequent writes and settings/report reads never count as interactions', async () => {
  await user.put('/api/v1/me/analytics-settings').send({ enabled: true }).expect(200);
  await user.post('/api/v1/analytics/events').send(batch()).expect(202);
  await user.put('/api/v1/me/analytics-settings').send({ enabled: false }).expect(200);
  const next = await user.post('/api/v1/analytics/events').send(batch()).expect(202);
  expect(next.body.reason).toBe('CONSENT_REQUIRED');
  await user.get('/api/v1/me/analytics-settings').expect(200);
  await admin.get('/api/v1/admin/analytics').expect(200);
  expect((await db.analyticsCounter.findFirstOrThrow()).count).toBe(1n);
  expect(await db.analyticsBatch.count()).toBe(1);
});
it('validates private dimensions, consent assertions and source clocks before counting', async () => {
  const input = batch();
  for (const body of [
    { ...input, userId },
    { ...input, consented: false },
    { ...input, events: [{ ...input.events[0], url: 'https://private.test' }] },
    { ...input, events: [{ ...input.events[0], scene: 'person-name' }] },
    {
      ...input,
      events: [
        { ...input.events[0], occurredAt: new Date(Date.now() - 49 * 3600000).toISOString() },
      ],
    },
  ])
    await viewerRequest(app).post('/api/v1/analytics/events').send(body).expect(400);
  expect(await db.analyticsCounter.count()).toBe(0);
  expect(await db.analyticsBatch.count()).toBe(0);
});
it('inherits device owner consent and fences screen generations', async () => {
  const settings = await request(app)
    .get('/api/v1/devices/' + deviceId + '/analytics-settings')
    .set('Authorization', 'Bearer ' + token)
    .expect(200);
  analyticsEndpoints[2]!.response!.parse(settings.body);
  expect(settings.body).toMatchObject({ enabled: false, generation });
  await request(app)
    .post('/api/v1/devices/' + deviceId + '/analytics/events')
    .set('Authorization', 'Bearer ' + token)
    .send(batch())
    .expect(400);
  await request(app)
    .post('/api/v1/devices/' + deviceId + '/analytics/events')
    .set('Authorization', 'Bearer ' + token)
    .set('X-Hommik-Generation', String(generation + 1))
    .send(batch())
    .expect(409);
  await saveAnalyticsSettings({ userId }, true);
  const response = await request(app)
    .post('/api/v1/devices/' + deviceId + '/analytics/events')
    .set('Authorization', 'Bearer ' + token)
    .set('X-Hommik-Generation', String(generation))
    .send(batch())
    .expect(202);
  analyticsEndpoints[4]!.response!.parse(response.body);
  expect(response.body.accepted).toBe(1);
});
it('honours effective scoped flags while keeping consent metadata editable', async () => {
  await saveAnalyticsSettings({ userId }, true);
  const flag = await db.featureFlag.create({
    data: {
      key: 'data.analytics',
      environment: deploymentEnvironment(),
      scopeType: 'user',
      scopeId: userId,
      enabled: false,
    },
  });
  flags.push(flag.id);
  invalidateFeatureRules();
  const response = await user.post('/api/v1/analytics/events').send(batch()).expect(202);
  expect(response.body).toMatchObject({
    accepted: 0,
    ignored: 1,
    available: false,
    reason: 'FEATURE_DISABLED',
  });
  expect(await db.analyticsBatch.count()).toBe(0);
  const settings = await user.get('/api/v1/me/analytics-settings').expect(200);
  expect(settings.body).toMatchObject({
    enabled: true,
    available: false,
    reason: 'FEATURE_DISABLED',
  });
  await user.put('/api/v1/me/analytics-settings').send({ enabled: false }).expect(200);
});
it('fails closed without recording data when flag resolution is unavailable', async () => {
  invalidateFeatureRules();
  vi.spyOn(db.featureFlag, 'findMany').mockRejectedValue(new Error('flags unavailable'));
  const response = await viewerRequest(app)
    .post('/api/v1/analytics/events')
    .send(batch())
    .expect(202);
  expect(response.body).toMatchObject({
    accepted: 0,
    ignored: 1,
    available: false,
    reason: 'FLAGS_UNAVAILABLE',
    stale: true,
  });
  expect(await db.analyticsBatch.count()).toBe(0);
  expect(await db.analyticsCounter.count()).toBe(0);
});
it('returns grouped daily/feature/scene totals and validated empty results', async () => {
  const input = batch();
  input.events = [input.events[0]!, { ...input.events[0]!, kind: 'tap', count: 2 }];
  await collectAnalytics(input);
  const response = await admin
    .get('/api/v1/admin/analytics?from=' + day() + '&to=' + day())
    .expect(200);
  analyticsEndpoints[5]!.response!.parse(response.body);
  expect(response.body.totals).toMatchObject({
    sceneViews: 1,
    taps: 2,
    skips: 0,
    qrScans: 0,
    featureUses: 0,
  });
  expect(response.body.days).toHaveLength(1);
  expect(response.body.features).toHaveLength(1);
  expect(response.body.scenes).toHaveLength(1);
  const filtered = await admin.get('/api/v1/admin/analytics?feature=weather').expect(200);
  expect(filtered.body.days).toEqual([]);
  expect(filtered.body.totals.sceneViews).toBe(0);
  await admin.get('/api/v1/admin/analytics?from=2026-12-05&to=2026-12-04').expect(400);
  await admin.get('/api/v1/admin/analytics?from=2000-01-01').expect(400);
});
it('retains only13 calendar months and expires retry hashes without a personal history', async () => {
  const now = new Date(),
    cutoff = DateTime.fromJSDate(now, { zone: 'Europe/Tallinn' })
      .minus({ months: 13 })
      .toISODate()!,
    older = DateTime.fromISO(cutoff).minus({ days: 1 }).toISODate()!;
  for (const date of [cutoff, older])
    await db.analyticsCounter.create({
      data: { origin: 'real', day: date, kind: 'tap', feature: 'settings', scene: '', count: 2n },
    });
  await db.analyticsBatch.create({
    data: { origin: 'real', key: 'expired', countsHash: 'hash', expiresAt: new Date(+now - 1) },
  });
  await analyticsRetention(now);
  expect((await db.analyticsCounter.findMany()).map((row) => row.day)).toEqual([cutoff]);
  expect(await db.analyticsBatch.count()).toBe(0);
});
it('excludes fixture aggregates in real mode and serves explicit mock totals only when requested', async () => {
  await expect(loadAnalyticsFixtures()).rejects.toThrow('explicit non-production mock mode');
  const mode = config.MOCK_MODE;
  try {
    config.MOCK_MODE = true;
    await loadAnalyticsFixtures();
    const mock = await admin.get('/api/v1/admin/analytics').expect(200);
    expect(mock.body.totals.sceneViews).toBe(1);
  } finally {
    config.MOCK_MODE = mode;
  }
  const real = await admin.get('/api/v1/admin/analytics').expect(200);
  expect(real.body.totals.sceneViews).toBe(0);
});
it('exports only requester consent and erases that preference without linking accepted aggregate totals', async () => {
  await saveAnalyticsSettings({ userId }, true);
  await collectAnalytics(batch(), { userId });
  const exported = await additionalAccountData(userId);
  expect(exported.schemaVersion).toBe(22);
  expect(exported.records).toHaveLength(61);
  const own = exported.records.find((row) => row.kind === 'analyticsConsent')!.items;
  expect(own).toHaveLength(1);
  expect(Object.keys(own[0] as object).sort()).toEqual(['enabled', 'updatedAt']);
  expect(
    (await additionalAccountData(otherId)).records.find((row) => row.kind === 'analyticsConsent')!
      .items,
  ).toEqual([]);
  const agent = request.agent(app).set('Origin', origin),
    registered = await agent
      .post('/api/v1/auth/register')
      .send({ email: prefix + 'erase@hommik.test', displayName: 'Erase', password })
      .expect(201),
    id = String(registered.body.user.id);
  await saveAnalyticsSettings({ userId: id }, true);
  await agent.delete('/api/v1/me').send({ password }).expect(204);
  expect(await db.analyticsConsent.findUnique({ where: { userId: id } })).toBeNull();
  expect((await db.analyticsCounter.findFirstOrThrow()).count).toBe(1n);
});
it('preserves the last real admin aggregate response during a query failure', async () => {
  await collectAnalytics(batch());
  const first = await admin.get('/api/v1/admin/analytics').expect(200);
  await db.apiCache.updateMany({
    where: { key: { startsWith: 'analytics:trends:' } },
    data: { expiresAt: new Date(0) },
  });
  vi.spyOn(db, '$transaction').mockRejectedValue(new Error('temporary query failure'));
  const next = await admin.get('/api/v1/admin/analytics').expect(200);
  expect(next.body.stale).toBe(true);
  expect(next.body.totals).toEqual(first.body.totals);
});
it('never attributes an old screen batch to the new owner after unpair', async () => {
  await saveAnalyticsSettings({ userId }, true);
  await unpairDevice(deviceId, userId);
  await pairDevice((await pairingCode(deviceId)).code, otherId);
  await request(app)
    .post('/api/v1/devices/' + deviceId + '/analytics/events')
    .set('Authorization', 'Bearer ' + token)
    .set('X-Hommik-Generation', String(generation))
    .send(batch())
    .expect(409);
  expect(await db.analyticsCounter.count()).toBe(0);
  expect(await db.analyticsBatch.count()).toBe(0);
});
