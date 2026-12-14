import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, beforeEach, afterEach, afterAll, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import * as schemas from '../src/api/experiment-types.js';
import { createExperiment, changeExperiment } from '../src/services/experiments/manage.js';
import {
  experimentAssignmentsFor,
  recordExperimentEvent,
} from '../src/services/experiments/measure.js';
import { saveAnalyticsSettings } from '../src/services/analytics/settings.js';
import { analyticsRetention } from '../src/services/analytics/retention.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { loadExperimentFixtures } from '../tests/mocks/v18-experiments.js';
import { getExperimentResults } from '../src/services/experiments/results.js';
import raw from '../tests/mocks/data/v18-experiments.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  origin = 'http://localhost:5173',
  admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin),
  other = request.agent(app).set('Origin', origin),
  prefix = 'experiment-' + randomUUID();
let adminId = '',
  userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0;
const experiments: string[] = [],
  flags: string[] = [],
  actor = () => ({ userId }),
  deviceActor = () => ({ userId, device: { id: deviceId, generation } }),
  day = () => new Date().toISOString().slice(0, 10),
  event = (kind = 'exposure') => ({ day: day(), kind }),
  headers = () => ({ Authorization: 'Bearer ' + token, 'X-Hommik-Generation': String(generation) });
const input = (unit: 'user' | 'device' = 'user') => ({
  ...raw.input,
  key: 'example-' + randomUUID(),
  unit,
  startsAt: new Date(Date.now() - 60000).toISOString(),
  endsAt: new Date(Date.now() + 86400000).toISOString(),
});
async function running(unit: 'user' | 'device' = 'user') {
  const created = await createExperiment(adminId, input(unit));
  experiments.push(created.experiment.id);
  return (
    await changeExperiment(adminId, created.experiment.id, {
      status: 'running',
      expectedRevision: 1,
    })
  ).experiment;
}
beforeAll(async () => {
  await seed();
  for (const [agent, name] of [
    [admin, 'admin'],
    [user, 'user'],
    [other, 'other'],
  ] as const) {
    const r = await agent
      .post('/api/v1/auth/register')
      .send({
        email: prefix + name + '@hommik.test',
        displayName: name,
        password: 'Granite_River!Forest_68240',
      })
      .expect(201);
    if (name === 'admin') adminId = String(r.body.user.id);
    else if (name === 'user') userId = String(r.body.user.id);
    else otherId = String(r.body.user.id);
  }
  await db.user.update({ where: { id: adminId }, data: { role: 'admin', emailVerified: true } });
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
});
beforeEach(async () => {
  await saveAnalyticsSettings(actor(), false);
  await saveAnalyticsSettings({ userId: otherId }, false);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.experiment.deleteMany({ where: { id: { in: experiments.splice(0) } } });
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'experiments:results:' } } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [adminId, userId, otherId] } } });
  await db.$disconnect();
});
it('requires user/device/admin authority and creates no measurement from assignment reads', async () => {
  await request(app).get('/api/v1/me/experiments').expect(401);
  await request(app).get('/api/v1/admin/experiments').expect(401);
  await user.get('/api/v1/admin/experiments').expect(403);
  const row = await running();
  const disabled = await user.get('/api/v1/me/experiments').expect(200);
  schemas.experimentAssignments.parse(disabled.body);
  expect(disabled.body).toMatchObject({
    assignments: [],
    available: false,
    reason: 'CONSENT_REQUIRED',
  });
  expect(disabled.headers['cache-control']).toBe('no-store');
  await user
    .post('/api/v1/me/experiments/' + row.id + '/events')
    .send(event())
    .expect(202)
    .expect((r) => expect(r.body.counted).toBe(false));
  await saveAnalyticsSettings(actor(), true);
  const enabled = await user.get('/api/v1/me/experiments').expect(200);
  expect(enabled.body.assignments).toHaveLength(1);
  expect(enabled.body.assignments[0].variant).toEqual(
    (await experimentAssignmentsFor(actor())).assignments[0]!.variant,
  );
  expect(await db.experimentLedger.count({ where: { experimentId: row.id } })).toBe(0);
  expect(await db.experimentCounter.count({ where: { experimentId: row.id } })).toBe(0);
  expect(JSON.stringify(enabled.body)).not.toContain('salt');
  expect(JSON.stringify(enabled.body)).not.toContain(userId);
  expect((await other.get('/api/v1/me/experiments').expect(200)).body.available).toBe(false);
});
it('validates and audits creation/list/status/results, immutable definitions and revision conflicts', async () => {
  const invalid = await admin
    .post('/api/v1/admin/experiments')
    .send({ ...input(), secret: 'not-allowed' })
    .expect(400);
  expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  const created = await admin.post('/api/v1/admin/experiments').send(input()).expect(201),
    id = String(created.body.experiment.id);
  experiments.push(id);
  schemas.experimentEnvelope.parse(created.body);
  expect(created.body.experiment).toMatchObject({ status: 'draft', revision: 1, active: false });
  const page = await admin.get('/api/v1/admin/experiments?limit=1').expect(200);
  schemas.experimentList.parse(page.body);
  expect(page.body.experiments.some((v: { id: string }) => v.id === id)).toBe(true);
  await admin
    .patch('/api/v1/admin/experiments/' + id)
    .send({ status: 'running', expectedRevision: 1, variants: [] })
    .expect(400);
  const started = await admin
    .patch('/api/v1/admin/experiments/' + id)
    .send({ status: 'running', expectedRevision: 1 })
    .expect(200);
  expect(started.body.experiment.active).toBe(true);
  expect(started.body.experiment.revision).toBe(2);
  await admin
    .patch('/api/v1/admin/experiments/' + id)
    .send({ status: 'paused', expectedRevision: 1 })
    .expect(409);
  const results = await admin.get('/api/v1/admin/experiments/' + id + '/results').expect(200);
  schemas.experimentResults.parse(results.body);
  expect(
    results.body.variants.every((v: { confidence95: unknown }) => v.confidence95 === null),
  ).toBe(true);
  expect(
    await db.adminAudit.count({ where: { actorId: adminId, targetType: 'experiments' } }),
  ).toBeGreaterThan(0);
  await admin.get('/api/v1/admin/experiments/missing/results').expect(404);
  await admin.get('/api/v1/admin/experiments/' + id + '/results?from=2000-01-01').expect(400);
});
it('allows exactly one exposure and conversion per subject/UTC day under concurrent retries', async () => {
  const row = await running();
  await saveAnalyticsSettings(actor(), true);
  await user
    .post('/api/v1/me/experiments/' + row.id + '/events')
    .send(event('conversion'))
    .expect(409)
    .expect((r) => expect(r.body.error.code).toBe('EXPOSURE_REQUIRED'));
  const exposed = await Promise.all(
    Array.from({ length: 5 }, () => recordExperimentEvent(actor(), row.id, event())),
  );
  expect(exposed.filter((v) => v.counted)).toHaveLength(1);
  expect(exposed.filter((v) => v.duplicate)).toHaveLength(4);
  const converted = await Promise.all(
    Array.from({ length: 5 }, () =>
      user
        .post('/api/v1/me/experiments/' + row.id + '/events')
        .send(event('conversion'))
        .expect(202),
    ),
  );
  expect(converted.filter((v) => v.body.counted)).toHaveLength(1);
  const counters = await db.experimentCounter.findMany({ where: { experimentId: row.id } });
  expect(counters).toHaveLength(1);
  expect(counters[0]).toMatchObject({ exposures: 1n, conversions: 1n });
  const ledger = await db.experimentLedger.findFirstOrThrow({ where: { experimentId: row.id } });
  expect(ledger.key).toMatch(/^[a-f0-9]{64}$/);
  expect(ledger).not.toHaveProperty('userId');
  expect(ledger.expiresAt.toISOString()).toBe(
    new Date(Date.parse(day() + 'T00:00:00Z') + 2 * 86400000).toISOString(),
  );
  const results = await admin
    .get('/api/v1/admin/experiments/' + row.id + '/results?from=' + day() + '&to=' + day())
    .expect(200);
  schemas.experimentResults.parse(results.body);
  expect(results.body.variants.find((v: { exposures: number }) => v.exposures === 1)).toMatchObject(
    { conversions: 1, conversionRate: 1, sufficientSample: false },
  );
});
it('separates subjects, blocks stale days/extra dimensions and immediately respects opt-out', async () => {
  const row = await running();
  await saveAnalyticsSettings(actor(), true);
  await saveAnalyticsSettings({ userId: otherId }, true);
  await recordExperimentEvent(actor(), row.id, event());
  await recordExperimentEvent({ userId: otherId }, row.id, event());
  expect(
    (await db.experimentCounter.findMany({ where: { experimentId: row.id } })).reduce(
      (n, r) => n + Number(r.exposures),
      0,
    ),
  ).toBe(2);
  await user
    .post('/api/v1/me/experiments/' + row.id + '/events')
    .send({ ...event(), variantId: 'b' })
    .expect(400);
  await user
    .post('/api/v1/me/experiments/' + row.id + '/events')
    .send({ ...event(), day: '2020-01-01' })
    .expect(400);
  await saveAnalyticsSettings(actor(), false);
  expect((await recordExperimentEvent(actor(), row.id, event('conversion'))).reason).toBe(
    'CONSENT_REQUIRED',
  );
  expect(
    (await db.experimentCounter.findMany({ where: { experimentId: row.id } })).every(
      (r) => r.conversions === 0n,
    ),
  ).toBe(true);
});
it('scopes device assignment, requires captured generation and cannot accept a former owner view', async () => {
  const row = await running('device');
  await saveAnalyticsSettings(actor(), true);
  const assignment = await viewerRequest(app)
    .get('/api/v1/devices/' + deviceId + '/experiments')
    .set(headers())
    .expect(200);
  schemas.experimentAssignments
    .extend({ generation: schemas.experimentSchema.shape.revision })
    .parse(assignment.body);
  expect(assignment.body.generation).toBe(generation);
  expect(assignment.body.assignments[0].experimentId).toBe(row.id);
  const path = '/api/v1/devices/' + deviceId + '/experiments/' + row.id + '/events';
  await request(app)
    .post(path)
    .set('Authorization', 'Bearer ' + token)
    .send(event())
    .expect(400);
  await request(app)
    .post(path)
    .set({ ...headers(), 'X-Hommik-Generation': String(generation + 1) })
    .send(event())
    .expect(409);
  const accepted = await request(app).post(path).set(headers()).send(event()).expect(202);
  schemas.experimentReceipt.parse(accepted.body);
  expect(accepted.body.counted).toBe(true);
  await expect(
    recordExperimentEvent(
      { ...deviceActor(), device: { id: deviceId, generation: generation - 1 } },
      row.id,
      event(),
    ),
  ).rejects.toMatchObject({ code: 'OWNERSHIP_CHANGED' });
  expect((await experimentAssignmentsFor(actor())).assignments).toEqual([]);
});
it('fences account disable before counting', async () => {
  const row = await running();
  await saveAnalyticsSettings(actor(), true);
  await db.user.update({ where: { id: userId }, data: { disabledAt: new Date() } });
  try {
    await expect(recordExperimentEvent(actor(), row.id, event())).rejects.toMatchObject({
      code: 'ACCOUNT_DISABLED',
    });
  } finally {
    await db.user.update({ where: { id: userId }, data: { disabledAt: null } });
  }
  expect(await db.experimentLedger.count({ where: { experimentId: row.id } })).toBe(0);
});
it.each(['data.experiments', 'data.analytics'])(
  'fails closed under the %s kill switch',
  async (key) => {
    const row = await running();
    await saveAnalyticsSettings(actor(), true);
    const flag = await db.featureFlag.create({
      data: {
        key,
        scopeType: 'global',
        environment: deploymentEnvironment(),
        enabled: false,
        rolloutPercent: 100,
      },
    });
    flags.push(flag.id);
    invalidateFeatureRules();
    expect((await experimentAssignmentsFor(actor())).reason).toBe('FEATURE_DISABLED');
    expect((await recordExperimentEvent(actor(), row.id, event())).counted).toBe(false);
    expect(await db.experimentLedger.count({ where: { experimentId: row.id } })).toBe(0);
  },
);
it('fails closed when the feature store has no safe cache', async () => {
  const row = await running();
  await saveAnalyticsSettings(actor(), true);
  invalidateFeatureRules();
  vi.spyOn(db.featureFlag, 'findMany').mockRejectedValue(new Error('Unavailable'));
  expect(await recordExperimentEvent(actor(), row.id, event())).toMatchObject({
    reason: 'FLAGS_UNAVAILABLE',
    counted: false,
    stale: true,
  });
});
it('prevents overlapping activation, supports pause/resume and makes completed terminal', async () => {
  const first = await running(),
    second = await createExperiment(adminId, input());
  experiments.push(second.experiment.id);
  await expect(
    changeExperiment(adminId, second.experiment.id, { status: 'running', expectedRevision: 1 }),
  ).rejects.toMatchObject({ code: 'EXPERIMENT_CONFLICT' });
  await changeExperiment(adminId, first.id, { status: 'paused', expectedRevision: 2 });
  await changeExperiment(adminId, second.experiment.id, { status: 'running', expectedRevision: 1 });
  await expect(
    changeExperiment(adminId, first.id, { status: 'running', expectedRevision: 3 }),
  ).rejects.toMatchObject({ code: 'EXPERIMENT_CONFLICT' });
  await changeExperiment(adminId, second.experiment.id, {
    status: 'completed',
    expectedRevision: 2,
  });
  await expect(
    changeExperiment(adminId, second.experiment.id, { status: 'running', expectedRevision: 3 }),
  ).rejects.toMatchObject({ code: 'EXPERIMENT_CONFLICT' });
  await changeExperiment(adminId, first.id, { status: 'running', expectedRevision: 3 });
});
it('ignores inactive/expired/mismatched units and never returns fixture experiments in real mode', async () => {
  const row = await running();
  await saveAnalyticsSettings(actor(), true);
  await db.experiment.update({ where: { id: row.id }, data: { origin: 'fixture' } });
  expect((await experimentAssignmentsFor(actor())).assignments).toEqual([]);
  await expect(recordExperimentEvent(actor(), row.id, event())).rejects.toMatchObject({
    code: 'EXPERIMENT_NOT_FOUND',
  });
  await db.experiment.update({
    where: { id: row.id },
    data: { origin: 'real', endsAt: new Date(Date.now() - 1) },
  });
  expect((await recordExperimentEvent(actor(), row.id, event())).reason).toBe(
    'EXPERIMENT_INACTIVE',
  );
  expect(await db.experimentLedger.count({ where: { experimentId: row.id } })).toBe(0);
  await expect(loadExperimentFixtures()).rejects.toThrow('explicit non-production mock mode');
});
it('retains aggregate totals13months and dedupe metadata48h with cascading cleanup', async () => {
  const row = await running();
  await saveAnalyticsSettings(actor(), true);
  await recordExperimentEvent(actor(), row.id, event());
  await db.experimentCounter.create({
    data: {
      origin: 'real',
      experimentId: row.id,
      day: DateTime.utc().minus({ months: 14 }).toISODate()!,
      variantId: 'a',
      exposures: 5n,
    },
  });
  await db.experimentLedger.updateMany({
    where: { experimentId: row.id },
    data: { expiresAt: new Date(0) },
  });
  await analyticsRetention();
  expect(await db.experimentCounter.count({ where: { experimentId: row.id } })).toBe(1);
  expect(await db.experimentLedger.count({ where: { experimentId: row.id } })).toBe(0);
});
it('keeps fixture loading guarded and works explicitly in mock mode', async () => {
  const before = config.MOCK_MODE;
  try {
    config.MOCK_MODE = true;
    await loadExperimentFixtures();
    experiments.push(raw.patched.experiment.id);
    expect(
      (await db.experiment.findUniqueOrThrow({ where: { id: raw.patched.experiment.id } })).origin,
    ).toBe('fixture');
  } finally {
    config.MOCK_MODE = before;
  }
});
it('rejects a real ownership transfer and assigns the new generation under the new owner consent', async () => {
  const row = await running('device'),
    former = deviceActor();
  await saveAnalyticsSettings(actor(), true);
  await recordExperimentEvent(former, row.id, event());
  await unpairDevice(deviceId, userId);
  await pairDevice((await pairingCode(deviceId)).code, otherId);
  const next = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
  try {
    await expect(recordExperimentEvent(former, row.id, event('conversion'))).rejects.toMatchObject({
      code: 'OWNERSHIP_CHANGED',
    });
    expect(
      (
        await experimentAssignmentsFor({
          userId: otherId,
          device: { id: deviceId, generation: next },
        })
      ).assignments,
    ).toEqual([]);
    await saveAnalyticsSettings({ userId: otherId }, true);
    expect(
      (
        await recordExperimentEvent(
          { userId: otherId, device: { id: deviceId, generation: next } },
          row.id,
          event(),
        )
      ).counted,
    ).toBe(true);
  } finally {
    await unpairDevice(deviceId, otherId);
    await pairDevice((await pairingCode(deviceId)).code, userId);
    generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
  }
});
it('serves cached aggregate results stale when the counter read fails', async () => {
  const row = await running();
  await saveAnalyticsSettings(actor(), true);
  await recordExperimentEvent(actor(), row.id, event());
  const fresh = await getExperimentResults(row.id, {});
  expect(fresh.stale).toBe(false);
  await db.apiCache.updateMany({
    where: { key: { startsWith: 'experiments:results:real:' + row.id + ':' } },
    data: { expiresAt: new Date(0) },
  });
  vi.spyOn(db.experimentCounter, 'findMany').mockRejectedValue(new Error('Counters unavailable'));
  const stale = await getExperimentResults(row.id, {});
  expect(stale.stale).toBe(true);
  expect(stale.variants).toEqual(fresh.variants);
});
