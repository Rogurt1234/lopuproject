import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { capabilitiesSchema } from '../src/api/capability-types.js';
import { CANONICAL_JSON, canonicalModel } from '../src/api/conventions/representation.js';
import { endpoints } from '../src/api/schemas.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { registerDevice, pairingCode, pairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import fixtures from '../tests/mocks/data/v27-capabilities.json' with { type: 'json' };

const viewerRequest = authenticatedRequests();

const app = createApp(),
  agent = request.agent(app).set('Origin', 'http://localhost:5173');
const prefix = 'cap-' + randomUUID().slice(0, 12);
const initial = {
  MOCK_MODE: config.MOCK_MODE,
  HOMMIK_ENVIRONMENT: config.HOMMIK_ENVIRONMENT,
  FINNHUB_KEY: config.FINNHUB_KEY,
  SMTP_HOST: config.SMTP_HOST,
};
const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/capabilities')!;
let userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  unpairedId = '',
  unpairedToken = '',
  organizationId = '';
beforeAll(async () => {
  Object.assign(config, {
    MOCK_MODE: false,
    HOMMIK_ENVIRONMENT: prefix,
    FINNHUB_KEY: '',
    SMTP_HOST: '',
  });
  await seed();
  const registered = await agent
    .post('/api/v1/auth/register')
    .send({
      email: prefix + '@hommik.test',
      password: 'Cedar_Delta!Safe_57921',
      displayName: 'Capability tests',
    })
    .expect(201);
  userId = String(registered.body.user.id);
  await db.user.update({ where: { id: userId }, data: { emailVerified: true } });
  otherId = (
    await db.user.create({
      data: {
        email: prefix + '-other@hommik.test',
        passwordHash: 'no-login-test-account',
        displayName: 'Other',
      },
    })
  ).id;
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  const unpaired = await registerDevice(prefix + '-unpaired', defaultDisplaySettings());
  unpairedId = unpaired.deviceId;
  unpairedToken = unpaired.deviceToken;
  organizationId = (await db.organization.create({ data: { name: prefix } })).id;
  await db.organizationMember.create({
    data: { organizationId, userId, role: 'admin', verifiedAt: new Date() },
  });
  await db.organizationDevice.create({
    data: {
      deviceId,
      organizationId,
      generation: (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation,
    },
  });
  invalidateFeatureRules();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.featureFlag.deleteMany({ where: { environment: prefix } });
  invalidateFeatureRules();
});
afterAll(async () => {
  Object.assign(config, initial);
  invalidateFeatureRules();
  await db.organization.deleteMany({ where: { id: organizationId } });
  await db.device.deleteMany({ where: { id: { in: [deviceId, unpairedId] } } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
});
const read = (body: unknown) => capabilitiesSchema.parse(body);
it('matches the complete explicit mock fixture through the same scoped evaluator', async () => {
  // This fixture describes no flag overrides; the shared suite may have real rules.
  vi.spyOn(db.featureFlag, 'findMany').mockResolvedValue([]);
  config.MOCK_MODE = true;
  invalidateFeatureRules();
  try {
    const result = read(
      (await viewerRequest(app).get('/api/v1/capabilities?pageSize=200').expect(200)).body,
    );
    expect(result.items).toEqual(fixtures.response.items);
    expect(result.source.type).toBe('mock');
  } finally {
    config.MOCK_MODE = false;
    invalidateFeatureRules();
  }
});
it('honors persisted feature rules in mock mode instead of replacing them with fixture defaults', async () => {
  await db.featureFlag.create({
    data: {
      key: 'data.news',
      environment: prefix,
      scopeType: 'global',
      scopeId: '',
      enabled: false,
      rolloutPercent: 100,
    },
  });
  config.MOCK_MODE = true;
  invalidateFeatureRules();
  try {
    const result = read(
      (await viewerRequest(app).get('/api/v1/capabilities?pageSize=200').expect(200)).body,
    );
    expect(result.items.find((row) => row.id === 'data.news')).toMatchObject({
      available: false,
      flag: { enabled: false, matchedScope: 'global' },
      reasons: [{ code: 'FEATURE_DISABLED' }],
    });
  } finally {
    config.MOCK_MODE = false;
    invalidateFeatureRules();
  }
});
it('returns a private, complete user inventory with real enforced rate limits', async () => {
  const noNetwork = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('No external call allowed'));
  const response = await viewerRequest(app).get('/api/v1/capabilities?pageSize=200').expect(200);
  const result = read(response.body);
  expect(result.context.kind).toBe('user');
  expect(result.items).toHaveLength(70);
  expect(result.nextCursor).toBeNull();
  expect(result.limits.apiRate).toEqual({
    maxRequests: config.USER_RATE_LIMIT,
    windowSeconds: 900,
    scope: 'user',
  });
  expect(result.source.type).toBe('derived');
  expect(response.headers['cache-control']).toBe('private, no-store');
  expect(response.headers.vary).toContain('Cookie');
  expect(noNetwork).not.toHaveBeenCalled();
});
it('publishes canonical English names and the exact two-language catalogue', async () => {
  const response = await viewerRequest(app)
    .get('/api/v1/capabilities?lang=en&pageSize=200')
    .set('Accept', CANONICAL_JSON)
    .expect(200);
  const envelope = canonicalModel(endpoint).schema.parse(response.body);
  expect(envelope.locale).toBe('en');
  const result = read(envelope.data);
  for (const row of result.items)
    expect(row.localized).toEqual({
      name: row.name.en,
      reason: row.reasons[0]?.message.en ?? null,
    });
  expect(result.items.find((row) => row.id === 'integration.finnhub')?.reasons).toMatchObject([
    { code: 'MISSING_KEY', missing: ['FINNHUB_KEY'] },
  ]);
});
it('paginates without duplicates and rejects malformed, cross-locale and cross-account cursors', async () => {
  const first = read(
    (await viewerRequest(app).get('/api/v1/capabilities?pageSize=7').expect(200)).body,
  );
  expect(first.nextCursor).toBeTypeOf('string');
  const second = read(
    (
      await viewerRequest(app)
        .get('/api/v1/capabilities?pageSize=200&cursor=' + encodeURIComponent(first.nextCursor!))
        .expect(200)
    ).body,
  );
  expect(new Set([...first.items, ...second.items].map((row) => row.id)).size).toBe(70);
  await agent
    .get('/api/v1/capabilities?cursor=' + encodeURIComponent(first.nextCursor!))
    .expect(400);
  await viewerRequest(app)
    .get('/api/v1/capabilities?cursor=' + encodeURIComponent(first.nextCursor!))
    .set('Accept-Language', 'en')
    .expect(400);
  await viewerRequest(app).get('/api/v1/capabilities?cursor=malformed').expect(400);
});
it('expires a cursor when a scoped flag changes and reports the same gate as the data endpoint', async () => {
  const first = read((await agent.get('/api/v1/capabilities?pageSize=5').expect(200)).body);
  await db.featureFlag.create({
    data: {
      key: 'data.news',
      environment: prefix,
      scopeType: 'user',
      scopeId: userId,
      enabled: false,
      rolloutPercent: 100,
    },
  });
  invalidateFeatureRules();
  const expired = await agent
    .get('/api/v1/capabilities?cursor=' + encodeURIComponent(first.nextCursor!))
    .expect(400);
  expect(expired.body.error.code).toBe('CURSOR_EXPIRED');
  const result = read((await agent.get('/api/v1/capabilities?pageSize=200').expect(200)).body);
  expect(result.items.find((row) => row.id === 'data.news')).toMatchObject({
    available: false,
    reasons: [{ code: 'FEATURE_DISABLED' }],
  });
  const blocked = await agent.get('/api/v1/news').expect(503);
  expect(blocked.body.error.code).toBe('FEATURE_DISABLED');
});
it('verifies owned device and organization context, and rejects foreign or unverified scope', async () => {
  const own = read(
    (
      await agent
        .get(`/api/v1/capabilities?deviceId=${deviceId}&orgId=${organizationId}`)
        .expect(200)
    ).body,
  );
  expect(own.context).toMatchObject({
    kind: 'user',
    userId,
    deviceId,
    orgId: organizationId,
    paired: true,
  });
  await agent.get('/api/v1/capabilities?deviceId=' + unpairedId).expect(403);
  await viewerRequest(app)
    .get('/api/v1/capabilities?deviceId=' + deviceId)
    .expect(403);
  await viewerRequest(app)
    .get('/api/v1/capabilities?orgId=' + organizationId)
    .expect(403);
  await db.organizationMember.update({
    where: { organizationId_userId: { organizationId, userId } },
    data: { active: false },
  });
  invalidateFeatureRules();
  await agent.get('/api/v1/capabilities?orgId=' + organizationId).expect(403);
  await db.organizationMember.update({
    where: { organizationId_userId: { organizationId, userId } },
    data: { active: true },
  });
  invalidateFeatureRules();
});
it('supports paired bearer credentials without exposing owner identity and refuses unpaired data access', async () => {
  for (const [id, credential, paired] of [[deviceId, token, true]] as const) {
    const result = read(
      (
        await request(app)
          .get('/api/v1/capabilities?pageSize=200')
          .set('Authorization', 'Bearer ' + credential)
          .expect(200)
      ).body,
    );
    expect(result.context).toMatchObject({
      kind: 'device',
      userId: null,
      deviceId: id,
      paired,
      hardware: { state: 'unknown', lastReportedAt: null, capabilities: null },
    });
    expect(result.limits.apiRate.scope).toBe('device');
    expect(
      result.items.find((row) => row.id === 'hardware.touch')?.reasons.map((row) => row.code),
    ).toEqual(['HARDWARE_UNKNOWN']);
  }
  await request(app)
    .get('/api/v1/capabilities')
    .set('Authorization', 'Bearer ' + unpairedToken)
    .expect(403);
  await request(app)
    .get('/api/v1/capabilities?deviceId=' + deviceId)
    .set('Authorization', 'Bearer ' + unpairedToken)
    .expect(403);
  await request(app).get('/api/v1/capabilities').set('Authorization', 'Bearer invalid').expect(401);
});
it('applies country coverage and validates every scope/query parameter', async () => {
  const result = read(
    (await viewerRequest(app).get('/api/v1/capabilities?region=FI&pageSize=200').expect(200)).body,
  );
  expect(result.context).toMatchObject({ region: 'FI', regionSource: 'request' });
  expect(
    result.items.find((row) => row.id === 'data.electricity')?.reasons.map((row) => row.code),
  ).toContain('REGION_UNSUPPORTED');
  for (const query of [
    'region=fi',
    'region=EUROPE',
    'pageSize=0',
    'pageSize=201',
    'deviceId=bad!',
    'unknown=true',
  ])
    await viewerRequest(app)
      .get('/api/v1/capabilities?' + query)
      .expect(400);
  await viewerRequest(app).get('/api/v1/capabilities?region=XX').expect(404);
});
it('closes flag availability when flag storage is unavailable', async () => {
  vi.spyOn(db.featureFlag, 'findMany').mockRejectedValue(new Error('Isolated storage failure'));
  invalidateFeatureRules();
  const result = read(
    (await viewerRequest(app).get('/api/v1/capabilities?pageSize=200').expect(200)).body,
  );
  expect(result.stale).toBe(true);
  for (const row of result.items.filter((row) => row.flag)) {
    expect(row.available).toBe(false);
    expect(row.reasons.map((reason) => reason.code)).toContain('FLAGS_UNAVAILABLE');
  }
});
it('uses owned connection readiness without exposing private integration configuration', async () => {
  const integration = await db.homeIntegration.create({
    data: {
      userId,
      key: prefix,
      kind: 'homeassistant',
      name: 'Isolated test home',
      transport: 'public',
      url: 'https://private-home.invalid/secret',
      secret: 'private-test-token',
      config: {},
      connected: true,
      automationReady: true,
    },
  });
  const key = config.INTEGRATIONS_KEY;
  config.INTEGRATIONS_KEY = 'test-key-not-returned';
  invalidateFeatureRules();
  try {
    const response = await agent.get('/api/v1/capabilities?pageSize=200').expect(200);
    expect(read(response.body).items.find((row) => row.id === 'home.automations')?.available).toBe(
      true,
    );
    expect(response.text).not.toContain('private-home.invalid');
    expect(response.text).not.toContain('private-test-token');
    expect(response.text).not.toContain('test-key-not-returned');
  } finally {
    config.INTEGRATIONS_KEY = key;
    await db.homeIntegration.delete({ where: { id: integration.id } });
    invalidateFeatureRules();
  }
});
it('distinguishes a site administrator from an organization administrator', async () => {
  const normal = read((await agent.get('/api/v1/capabilities?pageSize=200').expect(200)).body);
  expect(normal.items.find((row) => row.id === 'admin.console')).toMatchObject({
    available: false,
    reasons: [{ code: 'ADMIN_REQUIRED' }],
  });
  await db.user.update({ where: { id: userId }, data: { role: 'admin' } });
  try {
    const admin = read((await agent.get('/api/v1/capabilities?pageSize=200').expect(200)).body);
    expect(admin.items.find((row) => row.id === 'admin.console')?.available).toBe(true);
    expect(admin.items.find((row) => row.id === 'data.classifier-learning')?.available).toBe(true);
  } finally {
    await db.user.update({ where: { id: userId }, data: { role: 'user' } });
  }
});
it('returns a verified device-generation header without adding it to the JSON context', async () => {
  const response = await request(app)
    .get('/api/v1/capabilities')
    .set('Authorization', 'Bearer ' + token)
    .expect(200);
  const current = await db.device.findUniqueOrThrow({ where: { id: deviceId } });
  expect(response.headers['x-hommik-generation']).toBe(String(current.generation));
  expect(read(response.body).context).not.toHaveProperty('generation');
  const anonymous = await viewerRequest(app).get('/api/v1/capabilities').expect(200);
  expect(anonymous.headers['x-hommik-generation']).toBeUndefined();
});
it('rejects a capability snapshot if ownership changes while flag decisions are loading', async () => {
  const original = await db.device.findUniqueOrThrow({ where: { id: deviceId } });
  vi.spyOn(db.featureFlag, 'findMany').mockImplementation(() => {
    const pending = db.device
      .update({
        where: { id: deviceId },
        data: { generation: original.generation + 1, ownerId: otherId },
      })
      .then(() => []);
    // This reader is only awaited; the native test promise lacks Prisma's brand.
    return pending as ReturnType<typeof db.featureFlag.findMany>;
  });
  invalidateFeatureRules();
  try {
    const response = await request(app)
      .get('/api/v1/capabilities')
      .set('Accept', CANONICAL_JSON)
      .set('Authorization', 'Bearer ' + token)
      .expect(409);
    expect(response.body.error.code).toBe('OWNERSHIP_CHANGED');
    expect(response.body).not.toHaveProperty('data');
  } finally {
    await db.device.update({
      where: { id: deviceId },
      data: { generation: original.generation, ownerId: original.ownerId },
    });
    invalidateFeatureRules();
  }
});
