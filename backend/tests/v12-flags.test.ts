import { beforeAll, beforeEach, afterAll, afterEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import {
  evaluateFeature,
  effectiveFeatures,
  invalidateFeatureRules,
  withFeatureSubject,
  assertFeatureRule,
} from '../src/services/flags/index.js';
import { runBackgroundJob } from '../src/lib/job-context.js';
import { effectiveFlagEndpoints } from '../src/api/v12-flags.js';
import { additionalAccountData } from '../src/services/account-export.js';
import { getNews } from '../src/services/news.js';
import { getCurrency } from '../src/services/currency.js';
import { monitoredJob } from '../src/services/monitoring.js';
import { assertHomeRequestAllowed } from '../src/services/home-connections.js';
import { homeRequestSchema } from '../src/services/home-provider.js';
import { marketQuotes } from '../src/services/market-data.js';
import { writeCache } from '../src/services/cache.js';
import { sendEmail } from '../src/services/delivery.js';
import nodemailer from 'nodemailer';

const app = createApp(),
  admin = request.agent(app).set('Origin', 'http://localhost:5173');
const prefix = 'v12-' + randomUUID(),
  deployment = 'flags-test';
const initial = {
  MOCK_MODE: config.MOCK_MODE,
  HOMMIK_ENVIRONMENT: config.HOMMIK_ENVIRONMENT,
  FINNHUB_KEY: config.FINNHUB_KEY,
  MARKET_DATA_COMMERCIAL: config.MARKET_DATA_COMMERCIAL,
  ALPHAVANTAGE_KEY: config.ALPHAVANTAGE_KEY,
  SMTP_HOST: config.SMTP_HOST,
  SMTP_FROM: config.SMTP_FROM,
};
let userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  organizationId = '';
beforeAll(async () => {
  await seed();
  config.HOMMIK_ENVIRONMENT = deployment;
  const account = await admin
    .post('/api/v1/auth/register')
    .send({
      email: prefix + '@hommik.test',
      displayName: 'Flags test',
      password: 'River_Cedar!Delta_52619',
    })
    .expect(201);
  userId = String(account.body.user.id);
  await db.user.update({ where: { id: userId }, data: { role: 'admin', emailVerified: true } });
  otherId = (
    await db.user.create({
      data: {
        email: prefix + '-other@hommik.test',
        displayName: 'Other',
        passwordHash: 'no-login-test-account',
        emailVerified: true,
      },
    })
  ).id;
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  organizationId = (await db.organization.create({ data: { name: 'Test organization' } })).id;
  await db.organizationMember.create({
    data: { organizationId, userId, role: 'owner', verifiedAt: new Date() },
  });
  await db.organizationDevice.create({
    data: {
      organizationId,
      deviceId,
      generation: (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation,
    },
  });
});
beforeEach(async () => {
  await db.featureFlag.deleteMany({ where: { environment: deployment } });
  invalidateFeatureRules();
});
afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(config, { ...initial, HOMMIK_ENVIRONMENT: deployment });
  invalidateFeatureRules();
});
afterAll(async () => {
  Object.assign(config, initial);
  invalidateFeatureRules();
  await db.featureFlag.deleteMany({ where: { environment: deployment } });
  await db.organization.deleteMany({ where: { id: organizationId } });
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await db.$disconnect();
});
async function put(scopeType: string, scopeId: string, enabled: boolean) {
  return db.featureFlag.create({
    data: {
      key: 'data.news',
      environment: deployment,
      scopeType,
      scopeId,
      enabled,
      rolloutPercent: 100,
      createdById: userId,
    },
  });
}
it('exposes all catalog decisions to the correct user/device and audits admin evaluation', async () => {
  const mine = await admin.get('/api/v1/me/feature-flags').expect(200);
  effectiveFlagEndpoints[0]!.response!.parse(mine.body);
  expect(mine.body.flags).toHaveLength(49);
  const device = await request(app)
    .get(`/api/v1/devices/${deviceId}/feature-flags`)
    .set('Authorization', 'Bearer ' + token)
    .expect(200);
  effectiveFlagEndpoints[1]!.response!.parse(device.body);
  const debug = await admin
    .get(
      `/api/v1/admin/feature-flags/evaluate?key=data.news&deviceId=${deviceId}&orgId=${organizationId}`,
    )
    .expect(200);
  effectiveFlagEndpoints[2]!.response!.parse(debug.body);
  await vi.waitFor(async () =>
    expect(
      await db.adminAudit.count({
        where: { actorId: userId, action: 'GET /admin/feature-flags/evaluate', status: 200 },
      }),
    ).toBeGreaterThan(0),
  );
  expect(JSON.stringify(debug.body)).not.toContain(organizationId);
});
it('verifies org membership and actual device assignment instead of trusting an org id', async () => {
  await put('org', organizationId, false);
  expect((await evaluateFeature('data.news', { deviceId })).decision).toMatchObject({
    enabled: false,
    matchedScope: 'org',
  });
  await expect(
    evaluateFeature('data.news', { userId: otherId, orgId: organizationId }),
  ).rejects.toMatchObject({ status: 403, code: 'FLAG_CONTEXT_FORBIDDEN' });
  await expect(evaluateFeature('data.news', { userId: otherId, deviceId })).rejects.toMatchObject({
    status: 400,
    code: 'FLAG_CONTEXT_MISMATCH',
  });
  await expect(evaluateFeature('data.news', { orgId: organizationId })).rejects.toMatchObject({
    status: 403,
  });
  expect((await evaluateFeature('data.news', { userId: otherId })).decision.enabled).toBe(true);
});
it('ignores inactive/unverified memberships and stale device generations', async () => {
  await put('org', organizationId, false);
  await db.organizationMember.update({
    where: { organizationId_userId: { organizationId, userId } },
    data: { verifiedAt: null },
  });
  invalidateFeatureRules();
  expect((await evaluateFeature('data.news', { deviceId })).decision.enabled).toBe(true);
  await db.organizationMember.update({
    where: { organizationId_userId: { organizationId, userId } },
    data: { verifiedAt: new Date() },
  });
  await db.organizationDevice.update({ where: { deviceId }, data: { generation: -1 } });
  invalidateFeatureRules();
  expect((await evaluateFeature('data.news', { deviceId })).decision.enabled).toBe(true);
  await db.organizationDevice.update({
    where: { deviceId },
    data: {
      generation: (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation,
    },
  });
});
it('caches one batched rules snapshot and invalidates local admin changes immediately', async () => {
  const reads = vi.spyOn(db.featureFlag, 'findMany');
  await effectiveFeatures({ userId });
  await effectiveFeatures({ userId });
  expect(reads).toHaveBeenCalledTimes(1);
  const body = {
    key: 'data.news',
    environment: deployment,
    scopeType: 'user',
    scopeId: userId,
    enabled: false,
    rolloutPercent: 100,
  };
  const created = await admin.post('/api/v1/admin/feature-flags').send(body).expect(201);
  expect((await evaluateFeature('data.news', { userId })).decision.enabled).toBe(false);
  await admin.delete('/api/v1/admin/feature-flags/' + String(created.body.flag.id)).expect(204);
  expect((await evaluateFeature('data.news', { userId })).decision.enabled).toBe(true);
});
it('fails enabled decisions closed after the maximum cache age when the database fails', async () => {
  await evaluateFeature('data.news');
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 31000);
  vi.spyOn(db.featureFlag, 'findMany').mockRejectedValue(new Error('Database offline'));
  expect(await evaluateFeature('data.news')).toMatchObject({
    decision: { enabled: false, available: false, reason: 'FLAGS_UNAVAILABLE' },
    stale: true,
  });
  await expect(assertFeatureRule('data.news')).rejects.toMatchObject({
    status: 503,
    code: 'FEATURE_FLAGS_UNAVAILABLE',
  });
});
it('keeps an expired cached disable safe during an outage without extending a cached enable', async () => {
  await put('global', '', false);
  await evaluateFeature('data.news');
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 31000);
  vi.spyOn(db.featureFlag, 'findMany').mockRejectedValue(new Error('Database offline'));
  expect(await evaluateFeature('data.news')).toMatchObject({
    decision: { enabled: false, reason: 'FEATURE_DISABLED' },
    stale: true,
  });
});
it('validates stored rules and treats corruption as unavailable rather than an implicit enable', async () => {
  await db.featureFlag.create({
    data: {
      key: 'data.news',
      environment: deployment,
      scopeType: 'global',
      scopeId: '',
      enabled: true,
      rolloutPercent: 1000,
    },
  });
  expect((await evaluateFeature('data.news')).decision.reason).toBe('FLAGS_UNAVAILABLE');
});
it('cannot enable a missing credential and preserves the original provider configuration guard', async () => {
  config.MOCK_MODE = false;
  config.MARKET_DATA_COMMERCIAL = false;
  config.FINNHUB_KEY = '';
  expect((await evaluateFeature('integration.finnhub')).decision).toMatchObject({
    enabled: true,
    available: false,
    reason: 'CONFIGURATION_REQUIRED',
  });
  await expect(assertFeatureRule('integration.finnhub')).resolves.toBeUndefined();
  expect((await evaluateFeature('unknown.key')).decision.reason).toBe('UNKNOWN_FEATURE');
});
it('does not inherit a requesting user’s rollout or disable into a background job', async () => {
  await put('user', userId, false);
  const result = await withFeatureSubject({ userId }, async () => [
    await evaluateFeature('data.news'),
    await runBackgroundJob('flags-context-test', () => evaluateFeature('data.news')),
  ]);
  expect(result[0]!.decision.enabled).toBe(false);
  expect(result[1]!.decision.enabled).toBe(true);
});
it('retains a device-specific news gate when an owner id is passed to the service', async () => {
  await put('device', deviceId, false);
  await expect(
    withFeatureSubject({ deviceId }, () => getNews({ limit: 20 }, userId)),
  ).rejects.toMatchObject({ code: 'FEATURE_DISABLED', status: 503 });
  await request(app)
    .get(`/api/v1/devices/${deviceId}/feature-flags`)
    .set('Authorization', 'Bearer ' + token)
    .expect(200);
});
it('blocks scoped HTTP reads and records intentionally disabled jobs as skipped', async () => {
  await put('user', userId, false);
  const response = await admin.get('/api/v1/news').expect(503);
  expect(response.body.error.code).toBe('FEATURE_DISABLED');
  await db.featureFlag.create({
    data: {
      key: 'data.currency',
      environment: deployment,
      scopeType: 'global',
      scopeId: '',
      enabled: false,
    },
  });
  invalidateFeatureRules();
  const name = prefix + '-disabled-job';
  try {
    await expect(monitoredJob(name, getCurrency)).rejects.toMatchObject({
      code: 'FEATURE_DISABLED',
    });
    expect(await db.jobRun.findFirstOrThrow({ where: { name } })).toMatchObject({
      status: 'skipped',
      error: 'FEATURE_DISABLED',
    });
  } finally {
    await db.jobRun.deleteMany({ where: { name } });
  }
});
it('does not reuse a cache of unknown provider provenance after disabling Finnhub', async () => {
  config.MOCK_MODE = false;
  config.FINNHUB_KEY = 'isolated-test-key';
  config.ALPHAVANTAGE_KEY = '';
  config.MARKET_DATA_COMMERCIAL = false;
  await db.featureFlag.create({
    data: {
      key: 'integration.finnhub',
      environment: deployment,
      scopeType: 'global',
      scopeId: '',
      enabled: false,
    },
  });
  const quote = {
    symbol: 'AAPL',
    name: 'Old provider',
    exchange: 'NASDAQ',
    price: 55,
    currency: 'USD',
    change: 1,
    changePct: 1,
    sparkline: [55],
  };
  await writeCache('market:v2:AAPL', quote, 60000);
  await writeCache('quote:AAPL', quote, 60000);
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    expect(String(input)).toContain('query1.finance.yahoo.com');
    return new Response(
      JSON.stringify({
        chart: {
          result: [
            {
              meta: {
                regularMarketPrice: 321,
                previousClose: 300,
                currency: 'USD',
                longName: 'Allowed provider',
                exchangeName: 'NASDAQ',
              },
              timestamp: [Math.floor(Date.now() / 1000)],
              indicators: { quote: [{ close: [321] }] },
            },
          ],
        },
      }),
      { headers: { 'Content-Type': 'application/json' } },
    );
  });
  const result = await marketQuotes(['AAPL']);
  expect(result.quotes[0]?.price).toBe(321);
  expect(fetcher).toHaveBeenCalled();
  expect(fetcher.mock.calls.every(([url]) => !String(url).includes('finnhub'))).toBe(true);
  await db.apiCache.deleteMany({
    where: {
      key: {
        in: [
          'market:v2:AAPL',
          'quote:AAPL',
          'market:v2:AAPL:features:01',
          'quote:AAPL:features:01',
        ],
      },
    },
  });
});
it('blocks configured SMTP without opening a transport for a disabled recipient', async () => {
  config.MOCK_MODE = false;
  config.SMTP_HOST = 'smtp.example.test';
  config.SMTP_FROM = 'test@example.test';
  await db.featureFlag.create({
    data: {
      key: 'integration.email',
      environment: deployment,
      scopeType: 'user',
      scopeId: userId,
      enabled: false,
    },
  });
  const transport = vi.spyOn(nodemailer, 'createTransport');
  expect(
    await sendEmail('person@example.test', 'Test', 'No outbound message', undefined, userId),
  ).toBe(false);
  expect(transport).not.toHaveBeenCalled();
});
it('denies new smart-home actions while keeping bounded OFF requests available', async () => {
  await db.featureFlag.create({
    data: {
      key: 'integration.smart-home',
      environment: deployment,
      scopeType: 'user',
      scopeId: userId,
      enabled: false,
    },
  });
  const command = homeRequestSchema.parse({
    kind: 'shelly',
    operation: 'switch',
    url: 'http://192.168.1.10',
    secret: null,
    entityId: 'switch.0',
    on: true,
    temperatureC: null,
    maxRuntimeSeconds: 30,
  });
  await expect(assertHomeRequestAllowed(command, userId, deviceId)).rejects.toMatchObject({
    code: 'FEATURE_DISABLED',
  });
  await expect(
    assertHomeRequestAllowed({ ...command, on: false }, userId, deviceId),
  ).resolves.toBeUndefined();
});
it('exports only the requester’s org records and clears assignments/authority on unpair', async () => {
  const exported = await additionalAccountData(userId);
  expect(exported.schemaVersion).toBe(22);
  expect(
    exported.records.find((row) => row.kind === 'organizationMemberships')?.items,
  ).toHaveLength(1);
  expect(exported.records.find((row) => row.kind === 'organizationDevices')?.items).toHaveLength(1);
  await unpairDevice(deviceId, userId);
  expect(await db.organizationDevice.count({ where: { deviceId } })).toBe(0);
  expect((await evaluateFeature('data.news', { deviceId })).decision.matchedScope).toBeNull();
});
