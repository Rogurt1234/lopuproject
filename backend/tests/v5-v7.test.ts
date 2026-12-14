import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { calculateFinal, tariffCatalog, finalWindow, networkBand } from '../src/services/energy.js';
import { defaultEnergy } from '../src/api/energy-types.js';
import { issueAccountToken, tokenHash, strongPassword } from '../src/services/account-security.js';
import { preferencesDocumentSchema } from '../src/api/preferences-types.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { deviceFeed } from '../src/services/device-feed.js';
import { decayWeight, mayRepeat } from '../src/services/device-learning.js';
import { renderViewport, replaceTraffic, trafficPositions } from '../src/services/maps/traffic.js';
import { layerCollection } from '../src/services/maps/layers.js';
import { publicAddress, fetchPublicImage } from '../src/services/device-media.js';
import type { GeoFeature } from '../src/api/v4-types.js';
import { publishStream, closeStreams } from '../src/services/stream.js';
import { rankArticles } from '../src/services/news-ranking.js';
import { endpoints } from '../src/api/schemas.js';
import fixtureV7 from '../tests/mocks/data/v7.json' with { type: 'json' };
import { bboxSchema } from '../src/api/v4-types.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  other = request.agent(app).set('Origin', 'http://localhost:5173'),
  password = 'Hommik-7!Cedar_River_92',
  network = vi.fn<typeof fetch>(),
  mode = config.MOCK_MODE;
let userId = '',
  otherId = '',
  deviceId = '',
  deviceToken = '',
  server: Server;
const realFetch = globalThis.fetch;
it('keeps the Estonia/world balance direction and both exclusive endpoints correct', () => {
  const subjects = [
    'Hospital staffing agreement',
    'Satellite discovers distant planet',
    'Museum restores historic painting',
    'Harbour expands cargo facilities',
    'University grants new scholarships',
    'Railway replaces damaged bridge',
  ];
  const articles = subjects.flatMap((title, i) =>
    ['ee', 'world'].map((region) => ({
      id: `${region}-${i}`,
      sourceId: `${region}-${i}`,
      region,
      title: `${title} ${region === 'ee' ? 'Tallinn' : 'Tokyo'}`,
      summary: `${title} ${region}`,
      publishedAt: new Date(),
      category: String(i),
      topic: String(i),
      storyId: `${region}-${i}`,
    })),
  );
  expect(rankArticles(articles, [], { regionBalance: 0 }).every((a) => a.region === 'ee')).toBe(
    true,
  );
  expect(
    rankArticles(articles, [], { regionBalance: 100 }).every((a) => a.region === 'world'),
  ).toBe(true);
  expect(
    rankArticles(articles, [], { regionBalance: 75 })
      .slice(0, 4)
      .filter((a) => a.region === 'world'),
  ).toHaveLength(3);
});
it('validates the documented display fixtures using the runtime response schemas', () => {
  for (const [path, body] of [
    ['/devices/:id/feed', fixtureV7.feed],
    ['/devices/:id/status', fixtureV7.status],
    ['/admin/devices', fixtureV7.fleet],
    ['/me/devices', fixtureV7.devices],
    ['/devices/:id/update', fixtureV7.update],
    ['/devices/:id/actions', fixtureV7.actions],
    ['/admin/device-releases', fixtureV7.releases],
  ] as const)
    expect(
      endpoints.find((e) => e.method === 'get' && e.path === path)!.response!.safeParse(body)
        .success,
    ).toBe(true);
});
const register = async (agent: ReturnType<typeof request.agent>, name: string) => {
  const r = await agent
    .post('/api/v1/auth/register')
    .send({ email: `${name}-${randomUUID()}@example.com`, password, displayName: name })
    .expect(201);
  return r.body as { user: { id: string; onboardingStatus: string }; redirectTo: string };
};
beforeAll(async () => {
  network.mockRejectedValue(new Error('No external network in integration tests'));
  vi.stubGlobal('fetch', network);
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
  userId = (await register(owner, 'v7owner')).user.id;
  otherId = (await register(other, 'v7other')).user.id;
  await db.user.update({ where: { id: userId }, data: { role: 'admin', emailVerified: true } });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
}, 60000);
afterAll(async () => {
  closeStreams();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  config.MOCK_MODE = mode;
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it.each([
  ['2026-11-30T08:00:00Z', 50, 'day', 16.43124],
  ['2026-11-30T21:00:00Z', 50, 'night', 13.25684],
  ['2026-11-28T10:00:00Z', 50, 'night', 13.25684],
  ['2026-11-30T08:00:00Z', -50, 'day', 4.03124],
  ['2026-10-25T00:00:00Z', 50, 'night', 13.25684],
  ['2026-10-25T01:00:00Z', 50, 'night', 13.25684],
] as const)(
  'calculates the official final price at %s with spot %s',
  async (from, price, period, expected) => {
    const c = await tariffCatalog(new Date(from)),
      network = c.networks.find((n) => n.operator === 'elektrilevi' && n.package === 'vork-2')!,
      slot = calculateFinal(
        {
          from: new Date(from).toISOString(),
          to: new Date(Date.parse(from) + 3600000).toISOString(),
          price,
        },
        defaultEnergy,
        network,
        c.components,
      );
    expect(slot.networkPeriod).toBe(period);
    expect(slot.finalCentsKwh).toBeCloseTo(expected, 8);
    const { vat, ...base } = slot.breakdown;
    expect(vat).toBeCloseTo(Object.values(base).reduce((a, b) => a + b, 0) * 0.24, 10);
    expect(slot.finalCentsKwh).toBeGreaterThan(0);
  },
);
it('chooses a higher spot price when the night network rate makes its final price cheaper', async () => {
  const c = await tariffCatalog(),
    n = c.networks.find((n) => n.operator === 'elektrilevi' && n.package === 'vork-2')!,
    prices = [
      { from: '2026-11-30T18:00:00.000Z', to: '2026-11-30T19:00:00.000Z', price: 20 },
      { from: '2026-11-30T20:00:00.000Z', to: '2026-11-30T21:00:00.000Z', price: 30 },
    ].map((s) => calculateFinal(s, defaultEnergy, n, c.components)),
    best = finalWindow(prices, 1)!;
  expect(best.from).toBe(prices[1]!.from);
  expect(best.avgPrice).toBe(30);
  expect(best.avgFinalCentsKwh).toBeCloseTo(prices[1]!.finalCentsKwh);
});
it('uses operator clock/holiday rules and winter peak bands', async () => {
  const c = await tariffCatalog(),
    imatra = c.networks.find((n) => n.operator === 'imatra' && n.package === 'partner-12-12')!,
    v5 = c.networks.find((n) => n.operator === 'elektrilevi' && n.package === 'vork-5')!;
  expect(networkBand('2026-07-06T04:30:00Z', imatra).networkPeriod).toBe('night');
  expect(networkBand('2026-07-06T05:30:00Z', imatra).networkPeriod).toBe('day');
  expect(networkBand('2026-11-30T08:00:00Z', v5).networkBand).toBe('peak');
  expect(networkBand('2026-11-28T15:00:00Z', v5).networkBand).toBe('weekend-peak');
  expect(networkBand('2026-12-25T10:00:00Z', v5).networkPeriod).toBe('night');
});
it('persists energy choices, prices a fixed contract and returns a rounded monthly split', async () => {
  await owner.get('/api/v1/me/energy-settings').expect(200);
  await owner.put('/api/v1/me/energy-settings').send({ contract: 'fixed' }).expect(400);
  await owner.put('/api/v1/me/energy-settings').send({ operator: 'unknown' }).expect(400);
  await owner.put('/api/v1/me/energy-settings').send({ fuseAmps: 500 }).expect(400);
  await owner
    .put('/api/v1/me/energy-settings')
    .send({
      contract: 'fixed',
      fixedPriceCentsKwh: 7.5,
      sellerMarginCentsKwh: 0.2,
      monthlyConsumptionKwh: 250,
    })
    .expect(200);
  const power = (await owner.get('/api/v1/electricity').expect(200)).body;
  expect(power.prices[0].breakdown.energy).toBe(7.5);
  expect(power.monthlyFixedCosts.totalEur).toBeCloseTo(9.83 * 1.24);
  const estimate = (await owner.get('/api/v1/electricity/monthly-estimate').expect(200)).body;
  expect(estimate.estimated).toBe(true);
  expect(estimate.consumptionKwh).toBe(250);
  expect(estimate.totalEur).toBeCloseTo(
    Object.values(estimate.breakdownEur as Record<string, number>).reduce((a, b) => a + b, 0) +
      estimate.networkFixedExVatEur +
      estimate.networkFixedVatEur,
    2,
  );
  await owner.put('/api/v1/me/energy-settings').send(defaultEnergy).expect(200);
});
it('exposes dated tariffs and protects additions/overlap checks', async () => {
  const catalog = (await owner.get('/api/v1/electricity/tariffs').expect(200)).body,
    component = catalog.components[0],
    { id: _, ...input } = component;
  await request(app).post('/api/v1/admin/tariffs/components').send(input).expect(401);
  await other.post('/api/v1/admin/tariffs/components').send(input).expect(403);
  await owner.post('/api/v1/admin/tariffs/components').send(input).expect(409);
  const { id: __, ...net } = catalog.networks[0];
  await owner.post('/api/v1/admin/tariffs/network').send(net).expect(409);
  await owner
    .post('/api/v1/admin/tariffs/components')
    .send({ ...input, validFrom: '2099-01-02T00:00:00Z', validTo: '2099-01-01T00:00:00Z' })
    .expect(400);
});
it('offers a one-use invitation on registration and never redirects an abandoned login to onboarding', async () => {
  const initial = (await owner.get('/api/v1/onboarding').expect(200)).body;
  expect(initial.shouldPrompt).toBe(true);
  expect((await owner.get('/api/v1/onboarding')).body.shouldPrompt).toBe(false);
  const step = await owner
    .put('/api/v1/onboarding/steps/location')
    .send({ data: { cityId: 'tartu', lat: 0, lon: 0, useGeolocation: false } })
    .expect(200);
  expect(step.body.preferences.location.lat).toBeCloseTo(58.378);
  expect(step.body.onboarding.status).toBe('in_progress');
  const email = (await owner.get('/api/v1/auth/me')).body.user.email;
  await owner.post('/api/v1/auth/logout').expect(204);
  const login = await owner.post('/api/v1/auth/login').send({ email, password }).expect(200);
  expect(login.body.redirectTo).toBe('/');
  expect(login.body.user.onboardingStatus).toBe('in_progress');
  expect((await owner.get('/api/v1/onboarding')).body.shouldPrompt).toBe(false);
});
it('skips conditional steps, validates sections in isolation and keeps final states terminal', async () => {
  const feature = await owner
    .put('/api/v1/onboarding/steps/features')
    .send({ data: { enabled: ['news'], hidden: ['electricity', 'markets', 'map', 'transport'] } })
    .expect(200);
  expect(feature.body.onboarding.skippedSteps).toEqual(
    expect.arrayContaining(['energy', 'markets', 'map', 'transport']),
  );
  await owner
    .put('/api/v1/onboarding/steps/location')
    .send({ data: { watchlist: ['AAPL'] } })
    .expect(400);
  const skipped = (await owner.post('/api/v1/onboarding/skip').send({}).expect(200)).body;
  expect(skipped.onboarding.status).toBe('skipped');
  expect((await owner.post('/api/v1/onboarding/complete').send({})).body.onboarding.status).toBe(
    'skipped',
  );
  const settings = await owner
    .put('/api/v1/onboarding/steps/display')
    .send({ data: { language: 'en' } })
    .expect(200);
  expect(settings.body.onboarding.status).toBe('skipped');
  expect(settings.body.onboarding.currentStep).toBeNull();
  await other.post('/api/v1/onboarding/complete').send({}).expect(200);
  expect((await other.post('/api/v1/onboarding/skip').send({})).body.onboarding.status).toBe(
    'completed',
  );
});
it('rejects guest onboarding and legacy merge inputs without changing account preferences', async () => {
  await request(app).get('/api/v1/onboarding').expect(401);
  await request(app).post('/api/v1/onboarding/skip').expect(401);
  await owner
    .put('/api/v1/me/preferences')
    .send({ display: { theme: 'dark', language: 'et' }, markets: { watchlist: ['TAL1T'] } })
    .expect(200);
  const email = (await db.user.findUniqueOrThrow({ where: { id: userId } })).email;
  await owner
    .post('/api/v1/auth/login')
    .send({ email, password, guestSessionId: 'f'.repeat(64) })
    .expect(400);
  await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: randomUUID() + '@example.com',
      password,
      displayName: 'Rejected guest merge',
      guestSessionId: 'f'.repeat(64),
    })
    .expect(400);
  const prefs = (await owner.get('/api/v1/me/preferences').expect(200)).body;
  expect(prefs.display).toMatchObject({ theme: 'dark', language: 'et' });
  expect(prefs.markets.watchlist).toEqual(['TAL1T']);
});
it('keeps independent concurrent autosaves and validates Estonia-only/latest and world-only/top feeds', async () => {
  await Promise.all([
    owner
      .put('/api/v1/me/preferences')
      .send({ display: { density: 'compact' } })
      .expect(200),
    owner
      .put('/api/v1/me/preferences')
      .send({ notifications: { electricityBelowCents: 2 } })
      .expect(200),
  ]);
  const prefs = (await owner.get('/api/v1/me/preferences')).body;
  expect(prefs.display.density).toBe('compact');
  expect(prefs.notifications.electricityBelowCents).toBe(2);
  for (const [regionBalance, region, sort] of [
    [0, 'ee', 'latest'],
    [100, 'world', 'top'],
  ] as const) {
    await owner.put('/api/v1/me/preferences').send({ news: { regionBalance } }).expect(200);
    const news = (await owner.get('/api/v1/news?sort=' + sort)).body;
    expect(news.items.length).toBeGreaterThan(0);
    expect(news.items.every((a: { region: string }) => a.region === region)).toBe(true);
  }
  await owner
    .put('/api/v1/me/preferences')
    .send({ news: { regionBalance: 50 } })
    .expect(200);
});
it('rejects weak/oversized passwords, consumes verification/reset tokens and revokes sessions', async () => {
  expect(strongPassword.safeParse('password1234567890').success).toBe(false);
  expect(strongPassword.safeParse('😀'.repeat(20)).success).toBe(false);
  const token = await issueAccountToken(otherId, 'verify');
  await other.post('/api/v1/auth/verify-email').send({ token }).expect(200);
  await other.post('/api/v1/auth/verify-email').send({ token }).expect(400);
  const reset = await issueAccountToken(otherId, 'reset');
  await other
    .post('/api/v1/auth/reset')
    .send({ token: reset, password: 'New-7!Moss_River_94' })
    .expect(200);
  await other.get('/api/v1/auth/me').expect(401);
  await other
    .post('/api/v1/auth/reset')
    .send({ token: reset, password: 'New-7!Moss_River_94' })
    .expect(400);
  const email = (await db.user.findUniqueOrThrow({ where: { id: otherId } })).email;
  await other
    .post('/api/v1/auth/login')
    .send({ email, password: 'New-7!Moss_River_94' })
    .expect(200);
  for (const route of ['/forgot', '/resend-verification'])
    await other
      .post('/api/v1/auth' + route)
      .send({ email: 'absent@example.com' })
      .expect(202);
});
it('provides canonical catalog data and a filtered cache-only preview in under 300 ms', async () => {
  for (const path of [
    '/catalog/features',
    '/catalog/news',
    '/catalog/energy',
    '/catalog/markets/presets',
    '/catalog/map',
    '/presets',
    '/chokepoints',
  ])
    await owner.get('/api/v1' + path).expect(200);
  const nearest = (await owner.get('/api/v1/cities/nearest?lat=59.437&lon=24.754').expect(200))
    .body;
  expect(nearest.city.id).toBe('tallinn');
  expect(nearest.distanceKm).toBeLessThan(1);
  const patch = {
    features: { enabled: ['news'], hidden: [] },
    news: { sources: ['err-et'], languages: ['et'], categories: ['science'], mutedKeywords: [] },
  };
  await owner.post('/api/v1/onboarding/preview').send({ preferences: patch }).expect(200);
  const start = performance.now(),
    preview = (
      await owner.post('/api/v1/onboarding/preview').send({ preferences: patch }).expect(200)
    ).body;
  expect(performance.now() - start).toBeLessThan(300);
  expect(preview.cacheOnly).toBe(true);
  expect(preview.news.items.length).toBeGreaterThan(0);
  expect(
    preview.news.items.every(
      (a: { source: string; category: string }) =>
        a.source === 'err-et' && a.category === 'science',
    ),
  ).toBe(true);
  expect(preview.weather).toBeNull();
  expect(preview.electricity).toBeNull();
  expect(network).not.toHaveBeenCalled();
});

it('registers a serial once, expires pairing codes and claims each code only once', async () => {
  const serial = 'test-display-' + randomUUID(),
    registration = (
      await request(app)
        .post('/api/v1/devices/register')
        .send({ hardwareSerial: serial })
        .expect(201)
    ).body;
  deviceId = registration.deviceId;
  deviceToken = registration.deviceToken;
  await request(app).post('/api/v1/devices/register').send({ hardwareSerial: serial }).expect(409);
  await request(app)
    .post('/api/v1/devices/register')
    .send({ hardwareSerial: serial, reset: true })
    .expect(401);
  const stored = await db.device.findUniqueOrThrow({ where: { id: deviceId } });
  expect(stored.tokenHash).not.toBe(deviceToken);
  expect(stored.serialHash).not.toContain(serial);
  const unpaired = await viewerRequest(app)
    .get(`/api/v1/devices/${deviceId}/status`)
    .auth(deviceToken, { type: 'bearer' })
    .expect(200);
  expect(unpaired.body.owner).toBeNull();
  await viewerRequest(app)
    .get(`/api/v1/devices/${deviceId}/feed`)
    .auth(deviceToken, { type: 'bearer' })
    .expect(403);
  let code = (
    await request(app)
      .post('/api/v1/devices/pairing-code')
      .auth(deviceToken, { type: 'bearer' })
      .send({})
      .expect(200)
  ).body.code;
  expect(code).toMatch(/^[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}$/);
  await db.pairingCode.update({
    where: { hash: tokenHash('pair:' + code) },
    data: { expiresAt: new Date(Date.now() - 1) },
  });
  await owner.post('/api/v1/devices/pair').send({ code }).expect(400);
  code = (
    await request(app)
      .post('/api/v1/devices/pairing-code')
      .auth(deviceToken, { type: 'bearer' })
      .expect(200)
  ).body.code;
  const paired = await owner.post('/api/v1/devices/pair').send({ code }).expect(200);
  expect(paired.body.device.paired).toBe(true);
  await other.post('/api/v1/devices/pair').send({ code }).expect(400);
});
it('separates device scope from account/admin capabilities even with a valid account cookie', async () => {
  for (const path of ['/me/export', '/me/preferences', '/admin/devices', '/auth/me'])
    await owner
      .get('/api/v1' + path)
      .auth(deviceToken, { type: 'bearer' })
      .expect(403);
  await request(app)
    .get(`/api/v1/devices/${deviceId}/status`)
    .auth('e'.repeat(64), { type: 'bearer' })
    .expect(401);
  await other.get(`/api/v1/devices/${deviceId}/status`).expect(404);
  await other
    .put(`/api/v1/devices/${deviceId}/display-settings`)
    .send({ dayBrightness: 70 })
    .expect(404);
  await request(app)
    .put(`/api/v1/devices/${deviceId}/display-settings`)
    .auth(deviceToken, { type: 'bearer' })
    .send({ dayBrightness: 70 })
    .expect(401);
});
it('updates per-device settings/revisions, records health and handles idempotent remote actions', async () => {
  const before = (await owner.get(`/api/v1/devices/${deviceId}/display-settings`).expect(200)).body;
  expect(before.screenSize).toEqual({ widthPx: 720, heightPx: 1280, diagonalInch: 7 });
  const changed = (
    await owner
      .put(`/api/v1/devices/${deviceId}/display-settings`)
      .send({ rotationDegrees: 90, orientation: 'landscape', nightMode: { brightness: 5 } })
      .expect(200)
  ).body;
  expect(changed.revision).toBe(before.revision + 1);
  expect(changed.nightMode.from).toBe('23:00');
  await owner
    .put(`/api/v1/devices/${deviceId}/display-settings`)
    .send({ rotationDegrees: 45 })
    .expect(400);
  await owner
    .put(`/api/v1/devices/${deviceId}/display-settings`)
    .send({ revision: 999 })
    .expect(400);
  await owner
    .patch(`/api/v1/me/devices/${deviceId}`)
    .send({ name: 'Kitchen screen', room: 'Kitchen' })
    .expect(200);
  const action = (
    await owner.post(`/api/v1/devices/${deviceId}/actions`).send({ type: 'identify' }).expect(201)
  ).body.action;
  const heartbeat = (
    await viewerRequest(app)
      .post(`/api/v1/devices/${deviceId}/heartbeat`)
      .auth(deviceToken, { type: 'bearer' })
      .send({
        appVersion: '7.0.0',
        osVersion: 'Pi OS Trixie',
        uptimeSec: 100,
        cpuTempC: 49,
        freeDiskBytes: 1e9,
        wifiSignalDbm: -50,
        currentScene: null,
        lastError: null,
      })
      .expect(200)
  ).body;
  expect(heartbeat.actions[0].id).toBe(action.id);
  expect(heartbeat.displayRevision).toBe(changed.revision);
  for (let i = 0; i < 2; i++)
    await viewerRequest(app)
      .post(`/api/v1/devices/${deviceId}/actions/${action.id}/ack`)
      .auth(deviceToken, { type: 'bearer' })
      .send({ status: 'completed' })
      .expect(200);
  expect(
    (
      await viewerRequest(app)
        .get(`/api/v1/devices/${deviceId}/actions`)
        .auth(deviceToken, { type: 'bearer' })
        .expect(200)
    ).body.actions,
  ).toEqual([]);
  const fleet = (await owner.get('/api/v1/admin/devices?limit=1').expect(200)).body;
  expect(fleet.devices).toHaveLength(1);
  expect(JSON.stringify(fleet)).not.toContain('tokenHash');
  await owner.get('/api/v1/me/devices').expect(200);
});
it('builds a stable ready-to-render feed, learns idempotently and suppresses shown clusters for six hours', async () => {
  await owner
    .put('/api/v1/me/preferences')
    .send({
      features: {
        enabled: [
          'news',
          'weather',
          'electricity',
          'markets',
          'currency',
          'map',
          'baltic',
          'signals',
          'transport',
          'digest',
        ],
        hidden: [],
      },
    })
    .expect(200);
  const path = `/api/v1/devices/${deviceId}/feed`,
    feed = (await request(app).get(path).auth(deviceToken, { type: 'bearer' }).expect(200)).body;
  expect(feed.available).toBe(true);
  expect(Date.parse(feed.ownerLeaseExpiresAt) - Date.parse(feed.generatedAt)).toBeLessThanOrEqual(
    86400000,
  );
  expect((await request(app).get(path).auth(deviceToken, { type: 'bearer' })).body.planId).toBe(
    feed.planId,
  );
  const news = feed.scenes.find((s: { type: string }) => s.type === 'news');
  expect(news).toBeTruthy();
  expect(
    news.data.summarySentences.every(
      (s: { articleId: string }) => s.articleId === news.data.articleId,
    ),
  ).toBe(true);
  const event = {
    id: randomUUID(),
    type: 'tap',
    sceneId: news.id,
    articleId: news.data.articleId,
    occurredAt: new Date().toISOString(),
  };
  let r = await viewerRequest(app)
    .post(`/api/v1/devices/${deviceId}/events`)
    .auth(deviceToken, { type: 'bearer' })
    .send({ events: [event] })
    .expect(202);
  expect(r.body).toEqual({ accepted: 1, duplicates: 0 });
  r = await viewerRequest(app)
    .post(`/api/v1/devices/${deviceId}/events`)
    .auth(deviceToken, { type: 'bearer' })
    .send({ events: [event] })
    .expect(202);
  expect(r.body).toEqual({ accepted: 0, duplicates: 1 });
  expect(await db.interestWeight.count({ where: { userId } })).toBeGreaterThan(0);
  await viewerRequest(app)
    .post(`/api/v1/devices/${deviceId}/events`)
    .auth(deviceToken, { type: 'bearer' })
    .send({ events: [{ ...event, id: randomUUID(), type: 'scene.shown' }] })
    .expect(202);
  await db.devicePlan.updateMany({
    where: { deviceId },
    data: { expiresAt: new Date(Date.now() - 1) },
  });
  const rebuilt = await deviceFeed(await db.device.findUniqueOrThrow({ where: { id: deviceId } }));
  expect(
    rebuilt.scenes
      .filter((s) => s.type === 'news')
      .map(
        (s) =>
          (s.data as { storyId: string | null; articleId: string }).storyId ??
          (s.data as { articleId: string }).articleId,
      ),
  ).not.toContain(news.data.storyId ?? news.data.articleId);
  await viewerRequest(app)
    .post(`/api/v1/devices/${deviceId}/events`)
    .auth(deviceToken, { type: 'bearer' })
    .send({ events: [{ ...event, id: randomUUID(), sceneId: 'foreign' }] })
    .expect(400);
  const weights = await db.interestWeight.findMany({ where: { userId } });
  expect(weights.some((w) => w.weight > 0)).toBe(true);
  expect(decayWeight(10, new Date(Date.now() - 14 * 86400000))).toBeCloseTo(5, 3);
  const shown = { shownAt: new Date(), outletCount: 2, importance: 40, isBreaking: false };
  expect(mayRepeat(shown, { outletCount: 2, importance: 40, isBreaking: false })).toBe(false);
  expect(mayRepeat(shown, { outletCount: 4, importance: 40, isBreaking: false })).toBe(true);
  expect(mayRepeat(shown, { outletCount: 2, importance: 60, isBreaking: false })).toBe(true);
});
it('applies strong QR interest once, show-less and quick-swipe negatives while rejecting stale feedback', async () => {
  const feed = await deviceFeed(await db.device.findUniqueOrThrow({ where: { id: deviceId } }));
  const scene = feed.scenes.find((s) => s.type === 'news')!;
  const category = await db.article.findUniqueOrThrow({ where: { id: scene.articleIds[0]! } });
  expect(scene.data).not.toHaveProperty('shortUrl');
  await db.shortLink.create({ data: {
    code: randomUUID(), deviceId, generation: feed.generation, articleId: category.id,
  } });
  const events = ['qr.scanned', 'qr.scanned', 'show-less', 'swipe-away'].map((type) => ({
    id: randomUUID(),
    type,
    sceneId: scene.id,
    articleId: category.id,
    occurredAt: new Date().toISOString(),
    ...(type === 'swipe-away' ? { durationMs: 1800 } : {}),
  }));
  const before = await db.interestWeight.findUnique({
    where: { userId_kind_value: { userId, kind: 'source', value: category.sourceId } },
  });
  await viewerRequest(app)
    .post(`/api/v1/devices/${deviceId}/events`)
    .auth(deviceToken, { type: 'bearer' })
    .send({ events })
    .expect(202);
  const after = await db.interestWeight.findUniqueOrThrow({
    where: { userId_kind_value: { userId, kind: 'source', value: category.sourceId } },
  });
  expect(after.weight).toBeCloseTo((before?.weight ?? 0) - 1.5, 2);
  await viewerRequest(app)
    .post(`/api/v1/devices/${deviceId}/events`)
    .auth(deviceToken, { type: 'bearer' })
    .send({
      events: [
        {
          ...events[0],
          id: randomUUID(),
          occurredAt: new Date(Date.now() - 25 * 3600000).toISOString(),
        },
      ],
    })
    .expect(400);
});
it('resets volatile positions for the reconnecting viewport while retaining durable replay privacy', async () => {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const stamp = new Date().toISOString();
  replaceTraffic(
    'ships',
    [
      [103, 1],
      [-79, 9],
    ].map((coordinates, i) => ({
      type: 'Feature',
      id: 'viewport-' + i,
      geometry: { type: 'Point', coordinates: coordinates as [number, number] },
      properties: {
        id: 'viewport-' + i,
        layer: 'ships',
        title: 'Viewport fixture',
        severity: 0,
        startedAt: stamp,
        updatedAt: stamp,
        source: 'aisstream',
        sourceUrl: 'https://aisstream.io/',
        data: { shipType: 70 },
      },
    })),
  );
  for (const [bbox, expected] of [
    ['100,0,110,5', 'viewport-0'],
    ['-85,5,-75,15', 'viewport-1'],
  ]) {
    const abort = new AbortController(),
      timer = setTimeout(() => abort.abort(), 5000);
    const response = await realFetch(
      `http://127.0.0.1:${address.port}/api/v1/stream?bbox=${bbox}&zoom=6`,
      { headers: { 'Last-Event-ID': '0', Cookie: viewerRequest.cookie() }, signal: abort.signal },
    );
    expect(response.status, response.status === 200 ? '' : await response.text()).toBe(200);
    const reader = response.body!.getReader(),
      decoder = new TextDecoder();
    let text = '';
    try {
      while (
        !text
          .split('\n\n')
          .slice(0, -1)
          .some((block) => block.includes('event: positions.updated'))
      ) {
        const chunk = await reader.read();
        if (chunk.done) break;
        text += decoder.decode(chunk.value);
      }
      const block = text.split('\n\n').find((b) => b.includes('event: positions.updated'));
      expect(block, text).toBeDefined();
      const payload = JSON.parse(
        block!
          .split('\n')
          .find((line) => line.startsWith('data: '))!
          .slice(6),
      ) as { reset: boolean; collection: { features: { id: string }[] } };
      expect(payload.reset).toBe(true);
      expect(payload.collection.features.map((f) => f.id)).toEqual([expected]);
      expect(text).not.toContain('device.settings');
    } finally {
      clearTimeout(timer);
      abort.abort();
      await reader.cancel().catch(() => undefined);
    }
  }
  replaceTraffic('ships', []);
});
it('publishes ownership-scoped settings within two seconds and cannot replay a previous owner after unpair', async () => {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const base = `http://127.0.0.1:${address.port}`,
    signal = new AbortController(),
    response = await realFetch(base + '/api/v1/stream', {
      headers: { Authorization: 'Bearer ' + deviceToken },
      signal: signal.signal,
    }),
    reader = response.body!.getReader(),
    decoder = new TextDecoder();
  await reader.read();
  const start = Date.now();
  await owner
    .put(`/api/v1/devices/${deviceId}/display-settings`)
    .send({ dayBrightness: 73 })
    .expect(200);
  let text = '';
  while (!text.includes('device.settings')) {
    const part = await reader.read();
    if (part.done) break;
    text += decoder.decode(part.value);
  }
  expect(Date.now() - start).toBeLessThan(2000);
  expect(text).toContain('73');
  await owner.delete('/api/v1/me/devices/' + deviceId).expect(204);
  signal.abort();
  await reader.cancel().catch(() => undefined);
  expect(await db.devicePlan.count({ where: { deviceId } })).toBe(0);
  expect(await db.shortLink.count({ where: { deviceId } })).toBe(0);
  await viewerRequest(app)
    .get(`/api/v1/devices/${deviceId}/feed`)
    .auth(deviceToken, { type: 'bearer' })
    .expect(403);
  const status = (
    await viewerRequest(app)
      .get(`/api/v1/devices/${deviceId}/status`)
      .auth(deviceToken, { type: 'bearer' })
      .expect(200)
  ).body;
  expect(status.owner).toBeNull();
  expect(status.device.room).toBeNull();
  expect(status.device.displaySettings.dayBrightness).toBe(80);
  expect((await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation).toBe(2);
});
it('validates release manifests and honors staged rollout without fake updates', async () => {
  const path = `/api/v1/devices/${deviceId}/update?version=7.0.0&channel=stable`;
  const before = await request(app).get(path).auth(deviceToken, { type: 'bearer' }).expect(200);
  expect(before.body.available).toBe(false);
  await owner
    .post('/api/v1/admin/device-releases')
    .send({
      version: 'not-semver',
      channel: 'stable',
      downloadUrl: 'https://example.com/a.tar.gz',
      sha256: 'f'.repeat(64),
      sizeBytes: 123,
      rolloutPercent: 100,
    })
    .expect(400);
  const release = (
    await owner
      .post('/api/v1/admin/device-releases')
      .send({
        version: '7.0.2',
        channel: 'stable',
        downloadUrl: 'https://updates.example/hommik.tar.gz',
        sha256: 'f'.repeat(64),
        sizeBytes: 123,
        rolloutPercent: 0,
      })
      .expect(201)
  ).body.release;
  expect((await request(app).get(path).auth(deviceToken, { type: 'bearer' })).body.available).toBe(
    false,
  );
  await owner
    .patch(`/api/v1/admin/device-releases/${release.id}`)
    .send({ rolloutPercent: 100 })
    .expect(200);
  expect(
    (await request(app).get(path).auth(deviceToken, { type: 'bearer' })).body.release.version,
  ).toBe('7.0.2');
  await owner.get('/api/v1/admin/device-releases').expect(200);
  await owner
    .patch(`/api/v1/admin/device-releases/${release.id}`)
    .send({ active: false })
    .expect(200);
});
function trafficFixture(count: number) {
  const stamp = new Date().toISOString(),
    points: GeoFeature[] = Array.from({ length: count }, (_, i) => ({
      type: 'Feature',
      id: String(i),
      geometry: {
        type: 'Point',
        coordinates: [((i * 137.508) % 360) - 180, ((i * 17.53) % 180) - 90],
      },
      properties: {
        id: String(i),
        layer: 'ships',
        title: 'Isolated load fixture',
        severity: 0,
        startedAt: stamp,
        updatedAt: stamp,
        source: 'aisstream',
        sourceUrl: 'https://aisstream.io/',
        data: { shipType: i % 2 ? 70 : 80 },
      },
    }));
  return points;
}
it('aggregates worldwide points, respects viewports and caps detailed results', async () => {
  const points = trafficFixture(5500);
  replaceTraffic('ships', points);
  const rendered = renderViewport(points, 4);
  expect(rendered.features.length).toBeLessThanOrEqual(2048);
  expect(rendered.rendering.pointCount).toBe(points.length);
  expect(
    rendered.features.every(
      (feature) => bboxSchema.safeParse(feature.properties.data.cell).success,
    ),
  ).toBe(true);
  expect(
    rendered.features.map((f) => Number(f.properties.data.count)).reduce((a, b) => a + b, 0),
  ).toBe(points.length);
  expect(renderViewport(points, 5).features).toHaveLength(5000);
  const close = renderViewport(points, 6, [22, 59, 31, 61]);
  expect(
    close.features.every(
      (f) =>
        f.geometry.type === 'Point' &&
        f.geometry.coordinates[0] >= 22 &&
        f.geometry.coordinates[0] <= 31,
    ),
  ).toBe(true);
  const response = await viewerRequest(app).get('/api/v1/layers/ships?zoom=4').expect(200);
  expect(response.body.rendering.pointCount).toBe(points.length);
  replaceTraffic('ships', []);
  expect(trafficPositions('ships').size).toBe(0);
});
it.runIf(process.env.HOMMIK_TEST_TIER === 'slow')('delivers the warm 50,000-point world view within 300 ms', async () => {
  replaceTraffic('ships', trafficFixture(50000));
  try {
    await layerCollection('ships', { zoom: 4 });
    const start = performance.now();
    const response = await viewerRequest(app).get('/api/v1/layers/ships?zoom=4').expect(200);
    expect(performance.now() - start).toBeLessThan(300);
    expect(response.body.rendering.pointCount).toBe(50000);
  } finally {
    replaceTraffic('ships', []);
  }
});
it('rejects private image destinations and never leaks secret account fields in exports', async () => {
  for (const ip of [
    '127.0.0.1',
    '10.0.0.1',
    '169.254.169.254',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
  ])
    expect(publicAddress(ip)).toBe(false);
  expect(publicAddress('8.8.8.8')).toBe(true);
  await expect(fetchPublicImage('file:///etc/passwd')).rejects.toThrow();
  const exported = (await owner.get('/api/v1/me/export').expect(200)).body;
  expect(preferencesDocumentSchema.safeParse(exported.preferences).success).toBe(true);
  expect(JSON.stringify(exported)).not.toMatch(
    /"(?:passwordHash|tokenHash|serialHash|deviceToken)"\s*:/,
  );
  await other.delete('/api/v1/me').send({ password: 'incorrect' }).expect(403);
  await other.delete('/api/v1/me').send({ password: 'New-7!Moss_River_94' }).expect(204);
  expect(await db.user.findUnique({ where: { id: otherId } })).toBeNull();
  expect(defaultDisplaySettings().burnInProtection).toBe(true);
  await publishStream('electricity.published', {
    area: 'ee',
    date: '2026-12-01',
    resolutionMinutes: 15,
    slotCount: 96,
    updatedAt: new Date().toISOString(),
    stale: false,
  });
});
