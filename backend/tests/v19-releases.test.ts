import { inRuntimeEnvironment } from './helpers/runtime-environment.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterEach, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { releaseEndpoints } from '../src/api/v19-releases.js';
import { releaseInput, releaseQuery } from '../src/api/release-types.js';
import {
  publishRelease,
  publicReleases,
  deviceNotes,
  acknowledgeRelease,
} from '../src/services/releases.js';
import { additionalAccountData } from '../src/services/account-export.js';
import { additionalExportSchema } from '../src/api/privacy-types.js';
import { privacyRetention } from '../src/services/privacy-retention.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { loadReleaseFixtures } from '../tests/mocks/v19-releases.js';
import raw from '../tests/mocks/data/v19-releases.json' with { type: 'json' };
import portable from '../tests/mocks/data/v10-privacy.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  origin = 'http://localhost:5173',
  admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin),
  other = request.agent(app).set('Origin', origin),
  prefix = 'releases-' + randomUUID(),
  rows: string[] = [],
  flags: string[] = [];
let adminId = '',
  userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0,
  number = 1;
const input = () => ({
    ...raw.input,
    version: '900.0.' + number++,
    publishedAt: new Date(Date.now() - 3600000).toISOString(),
  }),
  actor = () => ({ userId, device: { id: deviceId, generation } }),
  headers = () => ({ Authorization: 'Bearer ' + token, 'X-Hommik-Generation': String(generation) });
async function published(overrides: Record<string, unknown> = {}) {
  const r = await publishRelease(adminId, { ...input(), ...overrides });
  rows.push(r.release.id);
  return r.release;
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
  const d = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = d.deviceId;
  token = d.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.release.deleteMany({ where: { id: { in: rows.splice(0) } } });
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'releases:public:' } } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [adminId, userId, otherId] } } });
  await db.$disconnect();
});
it('validates every response/input fixture and portable version19/57 groups', () => {
  [raw.list, raw.created, raw.device].forEach((value, i) =>
    releaseEndpoints[i]!.response!.parse(value),
  );
  releaseEndpoints[3]!.body!.parse(raw.seen);
  releaseInput.parse(raw.input);
  const visit = (v: unknown): void => {
    if (v && typeof v === 'object') {
      if ('schemaVersion' in v && 'records' in v) {
        const data = additionalExportSchema.parse(v);
        expect(data.schemaVersion).toBe(22);
        expect(data.records).toHaveLength(61);
      }
      Object.values(v).forEach(visit);
    }
  };
  visit(portable);
});
it.each([
  { version: 'v7.2.5' },
  { version: '07.2.5' },
  { version: '../../path' },
  { notes: { et: ['a'], en: [], ru: ['a'] } },
  { notes: { et: ['a'], en: ['a', 'b'], ru: ['a'] } },
  { title: { et: '', en: 'hello', ru: 'hello' } },
  { channel: 'nightly' },
  { downloadUrl: 'https://example.com/artifact' },
])('rejects invalid publication %j', (change) =>
  expect(releaseInput.safeParse({ ...raw.input, ...change }).success).toBe(false),
);
it('requires admin publication, audits invalid/success attempts and rejects duplicate versions', async () => {
  await request(app).post('/api/v1/admin/releases').send(input()).expect(401);
  await user.post('/api/v1/admin/releases').send(input()).expect(403);
  await admin
    .post('/api/v1/admin/releases')
    .send({ ...input(), unexpected: true })
    .expect(400);
  const value = input(),
    created = await admin.post('/api/v1/admin/releases').send(value).expect(201);
  rows.push(String(created.body.release.id));
  releaseEndpoints[1]!.response!.parse(created.body);
  await admin.post('/api/v1/admin/releases').send(value).expect(409);
  expect(
    await db.adminAudit.count({ where: { actorId: adminId, targetType: 'releases' } }),
  ).toBeGreaterThan(0);
  expect(await db.deviceRelease.count({ where: { version: value.version } })).toBe(0);
});
it('filters public notes by exclusive publication time/channel/version with stable cursor pagination', async () => {
  const first = await published({ publishedAt: new Date(Date.now() - 7200000).toISOString() }),
    second = await published();
  await published({ channel: 'beta' });
  await published({ publishedAt: new Date(Date.now() + 86400000).toISOString() });
  const page = await viewerRequest(app).get('/api/v1/releases?limit=1').expect(200);
  releaseEndpoints[0]!.response!.parse(page.body);
  expect(page.body.releases[0].id).toBe(second.id);
  expect(page.body.nextCursor).toBe(second.id);
  const next = await publicReleases({ cursor: page.body.nextCursor, limit: 1 });
  expect(next.releases[0]!.id).toBe(first.id);
  expect(next.nextCursor).toBeNull();
  expect((await publicReleases({ since: first.publishedAt })).releases.map((v) => v.id)).toEqual([
    second.id,
  ]);
  expect((await publicReleases({ version: first.version })).releases.map((v) => v.id)).toEqual([
    first.id,
  ]);
  expect((await publicReleases({ channel: 'beta' })).releases).toHaveLength(1);
  await viewerRequest(app).get('/api/v1/releases?cursor=unknown').expect(400);
  await viewerRequest(app).get('/api/v1/releases?limit=1000').expect(400);
  expect(releaseQuery.safeParse({ since: 'yesterday' }).success).toBe(false);
});
it('offers only the exact unseen runtime release and acknowledgement is generation-fenced/idempotent', async () => {
  const row = await published(),
    path = '/api/v1/devices/' + deviceId + '/releases',
    query = '?version=' + row.version;
  await request(app)
    .get(path + query)
    .expect(401);
  const offered = await request(app)
    .get(path + query)
    .set(headers())
    .expect(200);
  releaseEndpoints[2]!.response!.parse(offered.body);
  expect(offered.body.releases.map((v: { id: string }) => v.id)).toEqual([row.id]);
  expect(offered.headers['cache-control']).toBe('no-store');
  const seen = path + '/' + row.id + '/seen';
  await request(app)
    .post(seen)
    .set('Authorization', 'Bearer ' + token)
    .send({ version: row.version, channel: 'stable' })
    .expect(400);
  await request(app)
    .post(seen)
    .set({ ...headers(), 'X-Hommik-Generation': String(generation + 1) })
    .send({ version: row.version, channel: 'stable' })
    .expect(409);
  await request(app)
    .post(seen)
    .set(headers())
    .send({ version: '1.0.0', channel: 'stable' })
    .expect(409);
  for (let i = 0; i < 2; i++)
    await request(app)
      .post(seen)
      .set(headers())
      .send({ version: row.version, channel: 'stable' })
      .expect(204);
  expect(await db.releaseAcknowledgement.count({ where: { releaseId: row.id } })).toBe(1);
  expect((await deviceNotes(actor(), { version: row.version })).releases).toEqual([]);
  const own = await additionalAccountData(userId),
    foreign = await additionalAccountData(otherId);
  expect(own.schemaVersion).toBe(22);
  expect(own.records.find((v) => v.kind === 'releaseAcknowledgements')!.items).toHaveLength(1);
  expect(foreign.records.find((v) => v.kind === 'releaseAcknowledgements')!.items).toEqual([]);
});
it('keeps acknowledgement available after the release-notes kill switch disables offers', async () => {
  const row = await published(),
    flag = await db.featureFlag.create({
      data: {
        key: 'device.release-notes',
        environment: deploymentEnvironment(),
        scopeType: 'global',
        enabled: false,
      },
    });
  flags.push(flag.id);
  invalidateFeatureRules();
  expect(await deviceNotes(actor(), { version: row.version })).toMatchObject({
    available: false,
    reason: 'FEATURE_DISABLED',
    releases: [],
  });
  await acknowledgeRelease(actor(), row.id, { version: row.version, channel: 'stable' });
  expect(await db.releaseAcknowledgement.count({ where: { releaseId: row.id } })).toBe(1);
});
it('blocks future/foreign-origin notes and never loads fixtures in real mode', async () => {
  const future = await published({ publishedAt: new Date(Date.now() + 86400000).toISOString() });
  expect((await deviceNotes(actor(), { version: future.version })).releases).toEqual([]);
  await expect(
    acknowledgeRelease(actor(), future.id, { version: future.version, channel: 'stable' }),
  ).rejects.toMatchObject({ code: 'RELEASE_NOT_FOUND' });
  const row = await published();
  await db.release.update({ where: { id: row.id }, data: { origin: 'fixture' } });
  expect((await publicReleases({ version: row.version })).releases).toEqual([]);
  await expect(
    acknowledgeRelease(actor(), row.id, { version: row.version, channel: 'stable' }),
  ).rejects.toMatchObject({ code: 'RELEASE_NOT_FOUND' });
  await expect(inRuntimeEnvironment(loadReleaseFixtures)).rejects.toThrow(
    'explicit non-production mock mode',
  );
});
it('removes old acknowledgements on transfer and rejects a former generation', async () => {
  const row = await published(),
    former = actor();
  await acknowledgeRelease(former, row.id, { version: row.version, channel: 'stable' });
  await unpairDevice(deviceId, userId);
  await pairDevice((await pairingCode(deviceId)).code, otherId);
  try {
    expect(await db.releaseAcknowledgement.count({ where: { deviceId } })).toBe(0);
    await expect(
      acknowledgeRelease(former, row.id, { version: row.version, channel: 'stable' }),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CHANGED' });
    await expect(deviceNotes(former, { version: row.version })).rejects.toMatchObject({
      code: 'OWNERSHIP_CHANGED',
    });
  } finally {
    await unpairDevice(deviceId, otherId);
    await pairDevice((await pairingCode(deviceId)).code, userId);
    generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
  }
});
it('serves real stale public notes on a failed reload without turning a cursor error into503', async () => {
  const row = await published(),
    fresh = await publicReleases({ version: row.version });
  await db.apiCache.updateMany({
    where: { key: { startsWith: 'releases:public:real:' } },
    data: { expiresAt: new Date(0) },
  });
  vi.spyOn(db.release, 'findMany').mockRejectedValue(new Error('Unavailable'));
  const stale = await publicReleases({ version: row.version });
  expect(stale.stale).toBe(true);
  expect(stale.releases).toEqual(fresh.releases);
  await expect(publicReleases({ cursor: 'unknown' })).rejects.toMatchObject({
    code: 'INVALID_CURSOR',
  });
});
it('expires acknowledgement metadata after13calendar months and cascades release deletion', async () => {
  const row = await published();
  await acknowledgeRelease(actor(), row.id, { version: row.version, channel: 'stable' });
  await db.releaseAcknowledgement.updateMany({
    where: { releaseId: row.id },
    data: { seenAt: DateTime.utc().minus({ months: 14 }).toJSDate() },
  });
  await privacyRetention();
  expect(await db.releaseAcknowledgement.count({ where: { releaseId: row.id } })).toBe(0);
  await acknowledgeRelease(actor(), row.id, { version: row.version, channel: 'stable' });
  await db.release.delete({ where: { id: row.id } });
  expect(await db.releaseAcknowledgement.count({ where: { releaseId: row.id } })).toBe(0);
});
it('keeps a test-only release out of the public catalogue', async () => {
  await loadReleaseFixtures();
  rows.push(raw.release.id);
  expect(await db.release.findUnique({ where: { id: raw.release.id } })).toMatchObject({
    origin: 'fixture',
  });
  expect((await publicReleases({ version: raw.input.version })).releases).toEqual([]);
});
it('rejects publication outside the five-calendar-year and30day bounds', async () => {
  for (const publishedAt of [
    new Date(Date.now() + 31 * 86400000).toISOString(),
    DateTime.utc().minus({ years: 5, days: 1 }).toISO(),
  ])
    await expect(publishRelease(adminId, { ...input(), publishedAt })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
});
