import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { seedEnergy } from '../src/db/energy-seed.js';
import { issueAccountToken } from '../src/services/account-security.js';
import { publicDataPath } from '../src/api/access-policy.js';
import { endpoints } from '../src/api/schemas.js';
import {
  questionnaireSchema,
  loanSettingsSchema,
  defaultLoan,
} from '../src/api/finalisation-types.js';
import {
  addToSketch,
  estimateSketch,
  mergeSketches,
  sketchSize,
  flushActivity,
} from '../src/services/activity-sketch.js';
import { closeStreams } from '../src/services/stream.js';
import { lifecycle } from '../src/services/readiness.js';
import { requireCurrentAdmin } from '../src/services/admin/common.js';
import { auditSummary } from '../src/services/admin/snapshots.js';
import { priceFinal } from '../src/services/energy.js';
import { defaultEnergy } from '../src/api/energy-types.js';
import { registerDevice, pairingCode, pairDevice } from '../src/services/devices.js';

const app = createApp(),
  origin = 'http://localhost:5173';
const admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin);
const password = randomBytes(32).toString('base64url'),
  email = randomUUID() + '@admin-finalisation.test';
const originalEmails = config.ADMIN_EMAILS;
const extraUsers: string[] = [];
let adminId = '',
  userId = '',
  deviceId = '';
beforeAll(async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('Account tests do not contact upstreams')),
  );
  await db.city.upsert({
    where: { id: 'tallinn' },
    create: { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
    update: {},
  });
  await seedEnergy();
  config.ADMIN_EMAILS = [email];
  const first = await admin
    .post('/api/v1/auth/register')
    .send({ email, password, displayName: 'Private admin name' })
    .expect(201);
  adminId = first.body.user.id;
  const second = await user
    .post('/api/v1/auth/register')
    .send({
      email: randomUUID() + '@user-finalisation.test',
      password,
      displayName: 'Private user name',
    })
    .expect(201);
  userId = second.body.user.id;
}, 60000);
afterAll(async () => {
  closeStreams();
  await flushActivity();
  config.ADMIN_EMAILS = originalEmails;
  vi.unstubAllGlobals();
  if (deviceId) await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [adminId, userId, ...extraUsers] } } });
  await db.$disconnect();
});

it('starts registered readers with stocks disabled and an empty watchlist', async () => {
  const preferences = (await user.get('/api/v1/me/preferences').expect(200)).body;
  expect(preferences.markets.watchlist).toEqual([]);
  expect(preferences.watchlist).toEqual([]);
  expect(preferences.features.enabled).not.toContain('markets');
  expect(preferences.layout).not.toContain('markets');
  const { questions } = (await user.get('/api/v1/onboarding/questions').expect(200)).body;
  expect(questions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: 'stocks', defaultAnswer: false }),
      expect.objectContaining({ id: 'watchlist', defaultAnswer: [], visible: false }),
    ]),
  );
  expect((await user.get('/api/v1/markets').expect(200)).body.quotes).toEqual([]);
});

it('gates every declared data operation before validation and never creates guest sessions', async () => {
  expect(Prisma.dmmf.datamodel.models.some((model) => model.name === 'GuestSession')).toBe(false);
  for (const endpoint of endpoints) {
    if (publicDataPath(endpoint.path)) continue;
    const path = '/api/v1' + endpoint.path.replace(/:[A-Za-z][A-Za-z0-9_]*/g, 'unknown');
    const result = await request(app)[endpoint.method](path);
    expect(result.status, path).toBe(401);
    expect(result.body.error.code, path).toBe('AUTH_REQUIRED');
    expect(result.headers['set-cookie'], path).toBeUndefined();
  }
}, 20000);
it('has only static bilingual public intro data', async () => {
  for (const lang of ['et', 'en']) {
    const response = await request(app)
      .get('/api/v1/public/intro?lang=' + lang)
      .expect(200);
    expect(Object.keys(response.body).sort()).toEqual(['features', 'language', 'productName']);
    expect(response.body.features).toHaveLength(3);
  }
  await request(app).get('/api/v1/public/intro?lang=ru').expect(400);
});
it('authenticates native map and layer reads as well as canonical reads', async () => {
  for (const accept of ['application/json', 'application/vnd.hommik.v2+json']) {
    await user.get('/api/v1/layers').set('Accept', accept).expect(200);
    await user.get('/api/v1/map/style.json').set('Accept', accept).expect(200);
  }
});
it('keeps the static intro available during database degradation without looking up stale cookies', async () => {
  const ready = lifecycle.ready,
    lookup = vi.spyOn(db.session, 'findUnique').mockRejectedValue(new Error('Database offline'));
  lifecycle.ready = false;
  try {
    await request(app)
      .get('/api/v1/public/intro')
      .set('Cookie', 'hommik_session=' + 'a'.repeat(64))
      .expect(200);
    const denied = await request(app).get('/api/v1/cities').expect(401);
    expect(denied.body.error.code).toBe('AUTH_REQUIRED');
    expect(lookup).not.toHaveBeenCalled();
  } finally {
    lifecycle.ready = ready;
    lookup.mockRestore();
  }
});
it('grants no privilege before verification, promotes once after verification and audits the role change', async () => {
  expect((await db.user.findUniqueOrThrow({ where: { id: adminId } })).role).toBe('user');
  await admin.get('/api/v1/admin/stats/users').expect(403);
  const token = await issueAccountToken(adminId, 'verify');
  await admin.post('/api/v1/auth/verify-email').send({ token }).expect(200);
  expect((await db.user.findUniqueOrThrow({ where: { id: adminId } })).role).toBe('admin');
  const audit = await db.adminAudit.findFirstOrThrow({
    where: { targetId: adminId, action: 'accounts.bootstrap-admin' },
  });
  expect(audit.before).toEqual({ role: 'user' });
  expect(audit.after).toEqual({ role: 'admin' });
  await admin.post('/api/v1/auth/verify-email').send({ token }).expect(400);
  expect(
    await db.adminAudit.count({ where: { targetId: adminId, action: 'accounts.bootstrap-admin' } }),
  ).toBe(1);
});
it('keeps ordinary accounts ordinary after verifying and rejects legacy guest merge inputs', async () => {
  const token = await issueAccountToken(userId, 'verify');
  await user.post('/api/v1/auth/verify-email').send({ token }).expect(200);
  expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).role).toBe('user');
  await user.get('/api/v1/me/admin-mode').expect(403);
  await user.put('/api/v1/me/admin-mode').send({ adminModeEnabled: true }).expect(403);
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password, guestSessionId: 'a'.repeat(64) })
    .expect(400);
});
it('enforces admin mode in middleware and transaction guards and can switch back on', async () => {
  await admin.get('/api/v1/admin/stats/users').expect(200);
  await admin.put('/api/v1/me/admin-mode').send({ adminModeEnabled: false }).expect(200);
  for (const endpoint of ['/admin/stats/users', '/admin/users', '/admin/audit-log']) {
    const response = await admin.get('/api/v1' + endpoint).expect(403);
    expect(response.body.error.code).toBe('ADMIN_MODE_OFF');
  }
  await expect(db.$transaction((tx) => requireCurrentAdmin(tx, adminId))).rejects.toMatchObject({
    code: 'ADMIN_MODE_OFF',
  });
  expect((await admin.get('/api/v1/me/admin-access').expect(200)).body.admin).toBe(false);
  const me = await admin.get('/api/v1/auth/me').expect(200);
  expect(me.body.user).not.toHaveProperty('role');
  expect(me.body.user).not.toHaveProperty('adminModeEnabled');
  expect((await db.user.findUniqueOrThrow({ where: { id: adminId } })).role).toBe('admin');
  expect((await admin.get('/api/v1/me/admin-mode').expect(200)).body.adminModeEnabled).toBe(false);
  await admin.put('/api/v1/me/admin-mode').send({ adminModeEnabled: true }).expect(200);
  await admin.get('/api/v1/admin/stats/users').expect(200);
});
it('saves each answer immediately, resumes, branches and rejects stale revisions', async () => {
  let state = (await user.get('/api/v1/onboarding/questions').expect(200)).body;
  expect(questionnaireSchema.safeParse(state).success).toBe(true);
  expect(state.currentQuestionId).toBe('name');
  state = (
    await user
      .put('/api/v1/onboarding/answers/name')
      .send({ answer: 'Saved private name', revision: state.revision })
      .expect(200)
  ).body;
  expect(state.currentQuestionId).toBe('city');
  expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).displayName).toBe(
    'Saved private name',
  );
  const conflict = await user
    .put('/api/v1/onboarding/answers/city')
    .send({ answer: 'tallinn', revision: 0 })
    .expect(409);
  expect(conflict.body.error.code).toBe('ONBOARDING_CONFLICT');
  expect(
    (await user.get('/api/v1/onboarding/questions').expect(200)).body.answers.name.answer,
  ).toBe('Saved private name');
  state = (
    await user
      .put('/api/v1/onboarding/answers/electricity')
      .send({ answer: false, revision: state.revision })
      .expect(200)
  ).body;
  expect(state.questions.find((q: { id: string }) => q.id === 'network-package').visible).toBe(
    false,
  );
  expect(
    (await user.get('/api/v1/me/preferences').expect(200)).body.features.enabled,
  ).not.toContain('electricity');
  await user
    .put('/api/v1/onboarding/answers/network-package')
    .send({ answer: 'vork-2', revision: state.revision })
    .expect(400);
  state = (
    await user
      .put('/api/v1/onboarding/answers/stocks')
      .send({ answer: true, revision: state.revision })
      .expect(200)
  ).body;
  expect(state.questions.find((q: { id: string }) => q.id === 'markets').visible).toBe(true);
  await user
    .put('/api/v1/onboarding/answers/consumption')
    .send({ answer: 150, revision: state.revision })
    .expect(400);
});
it('supports sensible skips, saved loans and a cache-only preview without storing addresses', async () => {
  const state = (await user.get('/api/v1/onboarding/questions').expect(200)).body;
  const saved = await user
    .put('/api/v1/onboarding/answers/loan')
    .send({
      answer: { ...defaultLoan, enabled: true, balanceEur: 150000 },
      revision: state.revision,
    })
    .expect(200);
  expect(saved.body.answers.loan.answer.balanceEur).toBe(150000);
  expect((await user.get('/api/v1/me/loan').expect(200)).body.loan.balanceEur).toBe(150000);
  await user.put('/api/v1/me/loan').send({ marginPct: 1.75 }).expect(200);
  await user.put('/api/v1/me/loan').send({ balanceEur: -1 }).expect(400);
  expect(loanSettingsSchema.safeParse((await user.get('/api/v1/me/loan')).body.loan).success).toBe(
    true,
  );
  await user
    .put('/api/v1/onboarding/answers/city')
    .send({ answer: null, skipped: true, revision: saved.body.revision })
    .expect(200);
  const preview = await user
    .post('/api/v1/onboarding/preview')
    .send({ preferences: {} })
    .expect(200);
  expect(preview.body.cacheOnly).toBe(true);
  expect(preview.body.sections).toHaveProperty('news');
  await user
    .put('/api/v1/onboarding/answers/nearby-stops')
    .send({ answer: ['home-address'], revision: saved.body.revision + 1 })
    .expect(400);
});
it('serves aggregate statistics and audit filters with no personal reading data', async () => {
  await user
    .post('/api/v1/me/usage')
    .send({ kind: 'expand', module: 'electricity', count: 2 })
    .expect(202);
  await user
    .post('/api/v1/me/usage')
    .send({ kind: 'detail', module: 'news', articleId: 'secret-article' })
    .expect(400);
  for (const name of ['users', 'onboarding', 'usage', 'devices', 'system']) {
    const response = await admin.get('/api/v1/admin/stats/' + name).expect(200);
    expect(JSON.stringify(response.body)).not.toContain('Saved private name');
    expect(JSON.stringify(response.body)).not.toContain(email);
    expect(response.body).toHaveProperty('updatedAt');
  }
  const usage = await admin.get('/api/v1/admin/stats/usage').expect(200);
  expect(usage.body.items).toContainEqual(
    expect.objectContaining({ kind: 'expand', module: 'electricity', count: 2 }),
  );
  const audit = await admin
    .get('/api/v1/admin/audit-log')
    .query({ targetType: 'preferences', targetId: adminId })
    .expect(200);
  expect(
    audit.body.items.some((a: { before: unknown; after: unknown }) => a.before && a.after),
  ).toBe(true);
  await admin.get('/api/v1/admin/stats/users?from=2025-01-01&to=2026-12-01').expect(400);
});
it('saves an unknown fixed rate without inventing a final energy price', async () => {
  let state = (await user.get('/api/v1/onboarding/questions').expect(200)).body;
  state = (
    await user
      .put('/api/v1/onboarding/answers/electricity')
      .send({ answer: true, revision: state.revision })
      .expect(200)
  ).body;
  state = (
    await user
      .put('/api/v1/onboarding/answers/energy-contract')
      .send({ answer: 'fixed', revision: state.revision })
      .expect(200)
  ).body;
  await user
    .put('/api/v1/onboarding/answers/fixed-price')
    .send({ answer: null, skipped: true, revision: state.revision })
    .expect(200);
  const preferences = (await user.get('/api/v1/me/preferences').expect(200)).body;
  expect(preferences.energy).toMatchObject({ contract: 'fixed', fixedPriceCentsKwh: null });
  await expect(
    priceFinal([], { ...defaultEnergy, contract: 'fixed', fixedPriceCentsKwh: null }, new Date()),
  ).rejects.toMatchObject({ code: 'ENERGY_SETTINGS_INCOMPLETE' });
});
it('serializes competing answer revisions and drops secret or arbitrary audit fields', async () => {
  const state = (await user.get('/api/v1/onboarding/questions').expect(200)).body;
  const responses = await Promise.all(
    ['computer', 'phone'].map((answer) =>
      user.put('/api/v1/onboarding/answers/screen').send({ answer, revision: state.revision }),
    ),
  );
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(
    auditSummary({
      password: 'secret',
      token: 'secret',
      message: 'private',
      user: { role: 'admin', email: 'private', displayName: 'private' },
    }),
  ).toEqual({ 'user.role': 'admin' });
});
it('allows paired device data access without granting any owner or admin authority', async () => {
  const device = await registerDevice('finalisation-' + randomUUID());
  deviceId = device.deviceId;
  for (const path of ['/cities', '/capabilities', '/stream']) {
    const response = await request(app)
      .get('/api/v1' + path)
      .set('Authorization', 'Bearer ' + device.deviceToken)
      .expect(403);
    expect(response.body.error.code).toBe('DEVICE_UNPAIRED');
  }
  await pairDevice((await pairingCode(deviceId)).code, adminId);
  await request(app)
    .get('/api/v1/cities')
    .set('Authorization', 'Bearer ' + device.deviceToken)
    .expect(200);
  for (const path of ['/admin/stats/users', '/me/loan', '/me/admin-mode', '/onboarding/questions'])
    await request(app)
      .get('/api/v1' + path)
      .set('Authorization', 'Bearer ' + device.deviceToken)
      .expect(403);
  for (const path of [
    '/devices/unknown/home',
    '/devices/unknown/feed',
    '/devices/unknown/status',
  ]) {
    const response = await request(app)
      .get('/api/v1' + path)
      .set('Authorization', 'Bearer ' + device.deviceToken)
      .expect(403);
    expect(response.body.error.code).toBe('DEVICE_SCOPE_FORBIDDEN');
  }
});
it('finishes once and rejects later questionnaire writes while keeping answers available', async () => {
  await user.post('/api/v1/onboarding/skip').send({}).expect(200);
  const state = (await user.get('/api/v1/onboarding/questions').expect(200)).body;
  expect(state.status).toBe('skipped');
  expect(state.currentQuestionId).toBeNull();
  const response = await user
    .put('/api/v1/onboarding/answers/name')
    .send({ answer: 'Again', revision: state.revision })
    .expect(409);
  expect(response.body.error.code).toBe('ONBOARDING_FINISHED');
  expect((await user.get('/api/v1/onboarding').expect(200)).body.shouldPrompt).toBe(false);
});
it('estimates aggregate unique activity and unions repeated identities without storing them', () => {
  const a = new Uint8Array(sketchSize),
    b = new Uint8Array(sketchSize);
  for (let i = 0; i < 10000; i++) {
    const digest = createHash('sha256')
      .update('activity-' + i)
      .digest();
    addToSketch(i < 5000 ? a : b, digest);
    if (i % 2 === 0) addToSketch(a, digest);
  }
  const merged = mergeSketches([a, b]);
  expect(estimateSketch(merged)).toBeGreaterThan(9000);
  expect(estimateSketch(merged)).toBeLessThan(11000);
  expect(mergeSketches([merged, merged])).toEqual(merged);
  expect(estimateSketch(new Uint8Array(sketchSize))).toBe(0);
});
it('can skip without any answers and keeps an accepted racing answer in saved preferences', async () => {
  for (const action of ['skip', 'complete']) {
    const fresh = request.agent(app).set('Origin', origin);
    const registered = await fresh
      .post('/api/v1/auth/register')
      .send({ email: randomUUID() + '@finish-race.test', password, displayName: 'Finish test' })
      .expect(201);
    extraUsers.push(registered.body.user.id);
    if (action === 'skip') {
      await fresh.post('/api/v1/onboarding/skip').send({}).expect(200);
      const state = (await fresh.get('/api/v1/onboarding/questions').expect(200)).body;
      expect(state.status).toBe('skipped');
      expect(state.startedAt).not.toBeNull();
      expect(state.completedAt).not.toBeNull();
      continue;
    }
    const [answer, finished] = await Promise.all([
      fresh.put('/api/v1/onboarding/answers/news-balance').send({ answer: 100, revision: 0 }),
      fresh.post('/api/v1/onboarding/complete').send({}),
    ]);
    expect(finished.status).toBe(200);
    expect([200, 409]).toContain(answer.status);
    const state = (await fresh.get('/api/v1/onboarding/questions').expect(200)).body;
    const preferences = (await fresh.get('/api/v1/me/preferences').expect(200)).body;
    expect(state.status).toBe('completed');
    if (answer.status === 200) {
      expect(state.answers['news-balance'].answer).toBe(100);
      expect(preferences.news.regionBalance).toBe(100);
    } else expect(preferences.news.regionBalance).toBe(50);
  }
});
