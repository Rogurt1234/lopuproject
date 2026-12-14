import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { adminEndpoints } from '../src/api/v11-admin.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { getNews } from '../src/services/news.js';
import { eventById } from '../src/services/events.js';
import { storedFeatures, saveObservations } from '../src/services/maps/store.js';
import { countryArticleIds, countryEventIds } from '../src/services/maps/country-records.js';
import { additionalAccountData } from '../src/services/account-export.js';
import { privacyRetention } from '../src/services/privacy-retention.js';
import { drainAdminJobRequests } from '../src/services/admin/job-requests.js';
import { deliverBroadcasts, broadcastStillVisible } from '../src/services/admin/broadcasts.js';
import { mergeCurations } from '../src/services/admin/curation.js';
import { setUserDisabled } from '../src/services/admin/users.js';
import { searchArticles } from '../src/db/search.js';
import fixture from '../tests/mocks/data/v11-admin.json' with { type: 'json' };

const app = createApp(),
  origin = 'http://localhost:5173';
type TestAgent = ReturnType<typeof request.agent>;
const admin = request.agent(app).set('Origin', origin),
  owner = request.agent(app).set('Origin', origin),
  other = request.agent(app).set('Origin', origin);
const password = 'Cedar_Delta!Safe_52719',
  prefix = 'v11-' + randomUUID();
const covered = new Set<string>(),
  userIds: string[] = [],
  deviceIds: string[] = [],
  storyIds: string[] = [];
let adminId = '',
  ownerId = '',
  otherId = '',
  deviceId = '',
  token = '',
  feedbackId = '';
const expiry = (minutes = 10) => new Date(Date.now() + minutes * 60000).toISOString();
const record = (value: unknown) => z.record(z.string(), z.unknown()).parse(value);
async function call(
  agent: TestAgent,
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  path: string,
  contract: string,
  body?: unknown,
  expected?: number,
) {
  const endpoint = adminEndpoints.find((row) => row.method === method && row.path === contract);
  expect(endpoint, contract).toBeDefined();
  const pending = agent[method]('/api/v1' + path);
  if (body !== undefined) pending.send(record(body));
  const response = await pending.expect(expected ?? endpoint!.status ?? 200);
  if (response.status < 400) {
    endpoint?.response?.parse(response.body);
    covered.add(method + ' ' + contract);
  }
  return record(response.status === 204 ? {} : response.body);
}
const deviceAgent = () => request.agent(app).set('Authorization', 'Bearer ' + token);
beforeAll(async () => {
  await seed();
  for (const [agent, label] of [
    [admin, 'admin'],
    [owner, 'owner'],
    [other, 'other'],
  ] as const) {
    const response = await agent
      .post('/api/v1/auth/register')
      .send({ email: `${prefix}-${label}@hommik.test`, displayName: label, password })
      .expect(201);
    userIds.push(String(response.body.user.id));
  }
  [adminId, ownerId, otherId] = userIds as [string, string, string];
  await db.user.update({ where: { id: adminId }, data: { role: 'admin', emailVerified: true } });
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  deviceIds.push(deviceId);
  await pairDevice((await pairingCode(deviceId)).code, ownerId);
  await db.device.update({
    where: { id: deviceId },
    data: {
      lastSeenAt: new Date(),
      health: {
        ...fixture.device.health,
        agentVersion: '7.2.0',
        currentScene: 'PRIVATE_SCENE',
        lastError: 'PRIVATE_ERROR',
      },
    },
  });
  feedbackId = (
    await db.feedbackReport.create({
      data: {
        reporterKind: 'user',
        reporterUserId: ownerId,
        itemType: 'article',
        itemId: prefix,
        issue: 'category',
        comment: 'Please check this category.',
        context: fixture.feedback.context,
      },
    })
  ).id;
});
afterAll(async () => {
  await drainAdminJobRequests();
  await deliverBroadcasts();
  await db.device.deleteMany({ where: { id: { in: deviceIds } } });
  await db.story.deleteMany({ where: { id: { in: storyIds } } });
  await db.article.deleteMany({ where: { sourceId: { startsWith: prefix } } });
  await db.newsSource.deleteMany({ where: { id: { startsWith: prefix } } });
  await db.geoEvent.deleteMany({ where: { externalId: { startsWith: prefix } } });
  await db.featureFlag.deleteMany({ where: { createdById: { in: userIds } } });
  await db.adminBroadcast.deleteMany({ where: { authorId: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});
it('requires a verified enabled administrator and exposes capability without private account data', async () => {
  await request(app).get('/api/v1/admin/users').expect(401);
  await owner.get('/api/v1/admin/users').expect(403);
  expect((await call(owner, 'get', '/me/admin-access', '/me/admin-access')).admin).toBe(false);
  await db.user.update({ where: { id: otherId }, data: { role: 'admin', emailVerified: false } });
  await other.get('/api/v1/admin/users').expect(403);
  expect((await call(admin, 'get', '/me/admin-access', '/me/admin-access')).admin).toBe(true);
  await db.user.update({ where: { id: otherId }, data: { role: 'user' } });
});
it('filters devices and redacts non-owner scene/error content while allowing current-owner details', async () => {
  const listing = await admin
    .get(`/api/v1/admin/devices?ownerId=${ownerId}&paired=true&online=true`)
    .expect(200);
  expect(listing.body.devices.map((row: { id: string }) => row.id)).toEqual([deviceId]);
  const result = await call(admin, 'get', '/admin/devices/' + deviceId, '/admin/devices/:id');
  expect(JSON.stringify(result)).not.toContain('PRIVATE_SCENE');
  expect(JSON.stringify(result)).not.toContain('PRIVATE_ERROR');
  expect(record(result.diagnostics).available).toBe(true);
  const own = await owner.get(`/api/v1/devices/${deviceId}/status`).expect(200);
  expect(own.body.device.health.currentScene).toBe('PRIVATE_SCENE');
});
it('audits reads, validation failures and mutations without persisting input bodies or search terms', async () => {
  await call(admin, 'get', '/admin/users?search=' + prefix, '/admin/users');
  await admin.get('/api/v1/admin/users?unknown=PRIVATE_SEARCH').expect(400);
  await vi.waitFor(async () => {
    const rows = await db.adminAudit.findMany({
      where: { actorId: adminId, errorCode: 'VALIDATION_ERROR' },
    });
    expect(rows.some((row) => row.status === 400)).toBe(true);
  });
  const rows = await call(admin, 'get', '/admin/audit-log?actorId=' + adminId, '/admin/audit-log');
  expect(JSON.stringify(rows)).not.toContain('PRIVATE_SEARCH');
  expect(JSON.stringify(rows)).not.toContain(password);
  await admin.get('/api/v1/admin/audit-log?cursor=unknown').expect(400);
});
it('revokes disabled users’ sessions and denies their device access; re-enabling retains physical credentials', async () => {
  await call(admin, 'patch', '/admin/users/' + ownerId, '/admin/users/:id', {
    disabled: true,
    reason: 'security',
  });
  expect(await db.session.count({ where: { userId: ownerId } })).toBe(0);
  await owner.get('/api/v1/me/preferences').expect(401);
  await deviceAgent().get(`/api/v1/devices/${deviceId}/status`).expect(403);
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: `${prefix}-owner@hommik.test`, password })
    .expect(401);
  await call(admin, 'patch', '/admin/users/' + ownerId, '/admin/users/:id', {
    disabled: false,
    reason: 'requested',
  });
  await owner
    .post('/api/v1/auth/login')
    .send({ email: `${prefix}-owner@hommik.test`, password })
    .expect(200);
  await deviceAgent().get(`/api/v1/devices/${deviceId}/status`).expect(200);
  await admin
    .patch('/api/v1/admin/users/' + adminId)
    .send({ disabled: true, reason: 'other' })
    .expect(409);
});
it('exposes genuine source observations and job runs, and records manual runs with durable linkage', async () => {
  await call(admin, 'get', '/admin/data-sources', '/admin/data-sources');
  await call(admin, 'get', '/admin/job-catalog', '/admin/job-catalog');
  await admin.post('/api/v1/admin/jobs/home-actions/runs').send({}).expect(403);
  const result = await call(
    admin,
    'post',
    '/admin/jobs/market-retention/runs',
    '/admin/jobs/:name/runs',
    {},
  );
  const id = String(record(result.request).id);
  await drainAdminJobRequests();
  await vi.waitFor(async () => {
    const row = await db.adminJobRequest.findUniqueOrThrow({
      where: { id },
      include: { jobRun: true },
    });
    expect(row.status).toBe('success');
    expect(row.jobRun?.status).toBe('success');
    expect(row.jobRun?.trigger).toBe('manual');
  });
  await call(admin, 'get', '/admin/job-requests', '/admin/job-requests');
  const filtered = await admin
    .get('/api/v1/admin/jobs?name=market-retention&status=success')
    .expect(200);
  expect(filtered.body.jobs.length).toBeGreaterThan(0);
});
it('validates feature keys, scopes, tuple uniqueness and revisions through all CRUD routes', async () => {
  await call(admin, 'get', '/admin/feature-flags/catalog', '/admin/feature-flags/catalog');
  const input = {
    key: 'device.broadcasts',
    environment: 'test',
    scopeType: 'device',
    scopeId: deviceId,
    enabled: true,
    rolloutPercent: 50,
  };
  const result = await call(admin, 'post', '/admin/feature-flags', '/admin/feature-flags', input);
  const id = String(record(result.flag).id);
  await admin.post('/api/v1/admin/feature-flags').send(input).expect(409);
  await admin
    .post('/api/v1/admin/feature-flags')
    .send({ ...input, key: 'unknown.key' })
    .expect(400);
  const changed = await call(
    admin,
    'put',
    '/admin/feature-flags/' + id,
    '/admin/feature-flags/:id',
    { ...input, rolloutPercent: 100 },
  );
  expect(record(changed.flag).revision).toBe(2);
  await call(
    admin,
    'get',
    '/admin/feature-flags?scopeType=device&scopeId=' + deviceId,
    '/admin/feature-flags',
  );
  await call(admin, 'delete', '/admin/feature-flags/' + id, '/admin/feature-flags/:id');
});
it('targets broadcasts to current device generations and excludes cancelled/expired/unpaired messages', async () => {
  await admin
    .post('/api/v1/admin/broadcasts')
    .send({
      target: { kind: 'selected', deviceIds: [] },
      text: fixture.broadcast.text,
      expiresAt: expiry(),
    })
    .expect(400);
  const result = await call(admin, 'post', '/admin/broadcasts', '/admin/broadcasts', {
    target: { kind: 'selected', deviceIds: [deviceId] },
    text: fixture.broadcast.text,
    expiresAt: expiry(),
  });
  const id = String(record(result.broadcast).id),
    generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
  await deliverBroadcasts();
  const messages = await call(
    deviceAgent(),
    'get',
    `/devices/${deviceId}/broadcasts`,
    '/devices/:id/broadcasts',
  );
  expect(z.array(z.unknown()).parse(messages.broadcasts)).toHaveLength(1);
  expect(await broadcastStillVisible(id, deviceId, generation)).toBe(true);
  expect(await broadcastStillVisible(id, deviceId, generation + 1)).toBe(false);
  await call(admin, 'get', '/admin/broadcasts', '/admin/broadcasts');
  await call(admin, 'delete', '/admin/broadcasts/' + id, '/admin/broadcasts/:id');
  expect(await broadcastStillVisible(id, deviceId, generation)).toBe(false);
  expect(
    (await deviceAgent().get(`/api/v1/devices/${deviceId}/broadcasts`).expect(200)).body.broadcasts,
  ).toEqual([]);
});
it('provides a feedback inbox with review status and no reporter identifiers', async () => {
  const inbox = await call(admin, 'get', '/admin/feedback?status=open', '/admin/feedback');
  expect(JSON.stringify(inbox)).not.toContain(ownerId);
  const result = await call(
    admin,
    'patch',
    '/admin/feedback/' + feedbackId,
    '/admin/feedback/:id',
    { status: 'reviewed' },
  );
  expect(record(result.feedback).status).toBe('reviewed');
});
it('requires owner consent, current generation and capable agent, then accepts only an idempotent structured result', async () => {
  await call(owner, 'get', `/me/devices/${deviceId}/log-consents`, '/me/devices/:id/log-consents');
  await other
    .post(`/api/v1/me/devices/${deviceId}/log-consents`)
    .send({ durationMinutes: 10 })
    .expect(404);
  await admin
    .post(`/api/v1/admin/devices/${deviceId}/log-requests`)
    .send({ consentId: 'missing' })
    .expect(403);
  const consent = record(
      (
        await call(
          owner,
          'post',
          `/me/devices/${deviceId}/log-consents`,
          '/me/devices/:id/log-consents',
          { durationMinutes: 10 },
        )
      ).consent,
    ),
    consentId = String(consent.id);
  await owner
    .post(`/api/v1/me/devices/${deviceId}/log-consents`)
    .send({ durationMinutes: 10 })
    .expect(409);
  const { agentVersion: _agentVersion, ...oldHealth } = fixture.device.health;
  await db.device.update({
    where: { id: deviceId },
    data: { health: { ...oldHealth, appVersion: '99.0.0' } },
  });
  await admin
    .post(`/api/v1/admin/devices/${deviceId}/log-requests`)
    .send({ consentId })
    .expect(409);
  await db.device.update({
    where: { id: deviceId },
    data: { health: { ...fixture.device.health, agentVersion: '7.2.0' } },
  });
  const result = await call(
    admin,
    'post',
    `/admin/devices/${deviceId}/log-requests`,
    '/admin/devices/:id/log-requests',
    { consentId },
  );
  const requestId = String(record(result.request).id);
  await call(
    admin,
    'get',
    `/admin/devices/${deviceId}/log-requests`,
    '/admin/devices/:id/log-requests',
  );
  await call(
    deviceAgent(),
    'get',
    `/devices/${deviceId}/log-requests`,
    '/devices/:id/log-requests',
  );
  const body = {
    status: 'completed',
    reason: null,
    records: [{ ...fixture.record, at: new Date().toISOString() }],
  };
  const path = `/devices/${deviceId}/log-requests/${requestId}/result`;
  await call(deviceAgent(), 'post', path, '/devices/:id/log-requests/:requestId/result', body);
  await deviceAgent()
    .post('/api/v1' + path)
    .send(body)
    .expect(200);
  await deviceAgent()
    .post('/api/v1' + path)
    .send({ ...body, records: [] })
    .expect(409);
  await db.deviceLogRequest.update({
    where: { id: requestId },
    data: { expiresAt: new Date(Date.now() - 1) },
  });
  const read = await call(
    admin,
    'get',
    `/admin/devices/${deviceId}/log-requests/${requestId}`,
    '/admin/devices/:id/log-requests/:requestId',
  );
  expect(read.records).toEqual(body.records);
  await call(
    owner,
    'delete',
    `/me/devices/${deviceId}/log-consents/${consentId}`,
    '/me/devices/:id/log-consents/:consentId',
  );
  await admin.get(`/api/v1/admin/devices/${deviceId}/log-requests/${requestId}`).expect(403);
  expect(
    (await db.deviceLogRequest.findUniqueOrThrow({ where: { id: requestId } })).records,
  ).toEqual([]);
});
it('pins without bypassing diversity, keeps latest chronological, and hides historical projections and merged aliases', async () => {
  const sourceId = prefix + '-news';
  await db.newsSource.create({
    data: {
      id: sourceId,
      name: 'Test source',
      feedUrl: 'https://example.test/rss',
      language: 'en',
      active: true,
    },
  });
  for (let index = 0; index < 3; index++) {
    const id = prefix + '-story-' + index;
    storyIds.push(id);
    await db.story.create({ data: { id, title: 'Story ' + index } });
    await db.article.create({
      data: {
        id: prefix + '-article-' + index,
        sourceId,
        storyId: id,
        guid: prefix + '-guid-' + index,
        url: 'https://example.test/' + prefix + '/' + index,
        title: [
          'Scientists discover new deep sea species',
          'Historic palace opens newly restored gallery',
          'City marathon attracts record runners',
        ][index]!,
        summary: 'A distinct test report.',
        category: ['science', 'culture', 'sport'][index]!,
        publishedAt: new Date(Date.now() - (index + 1) * 60000),
        countries: [{ iso2: 'EE', confidence: 1 }],
      },
    });
  }
  const pinned = storyIds[2]!;
  await call(admin, 'put', '/admin/curated-stories/' + pinned, '/admin/curated-stories/:storyId', {
    mode: 'pin',
    priority: 100,
    expiresAt: expiry(),
  });
  expect((await getNews({ source: sourceId, sort: 'top', limit: 20 })).items[0]?.storyId).toBe(
    pinned,
  );
  expect((await getNews({ source: sourceId, sort: 'latest', limit: 20 })).items[0]?.storyId).toBe(
    storyIds[0],
  );
  await call(admin, 'get', '/admin/curated-stories', '/admin/curated-stories');
  const articleId = prefix + '-article-2';
  await db.savedArticle.create({ data: { userId: ownerId, articleId } });
  await db.worldEvent.create({
    data: {
      id: pinned,
      storyId: pinned,
      title: 'Test event',
      category: 'science',
      importance: 50,
      isBreaking: false,
      location: { name: 'Tallinn', lat: 59.4, lon: 24.7 },
      countries: [{ iso2: 'EE', confidence: 1 }],
      articleIds: [articleId],
      outletCount: 2,
      startedAt: new Date(),
      signature: prefix,
    },
  });
  await saveObservations('news-events', [
    {
      externalId: pinned,
      title: 'Test event',
      geometry: { type: 'Point', coordinates: [24.7, 59.4] },
      severity: 50,
      startedAt: new Date(),
      updatedAt: new Date(),
      source: 'news-events',
      sourceUrl: 'https://example.test/',
      data: { eventId: pinned },
      countries: ['EE'],
    },
  ]);
  await call(admin, 'put', '/admin/curated-stories/' + pinned, '/admin/curated-stories/:storyId', {
    mode: 'hide',
    priority: 0,
    expiresAt: expiry(),
  });
  expect(
    (await getNews({ source: sourceId, sort: 'latest', limit: 20 })).items.some(
      (row) => row.storyId === pinned,
    ),
  ).toBe(false);
  expect(
    (await owner.get('/api/v1/me/saved').expect(200)).body.items.some(
      (row: { id: string }) => row.id === articleId,
    ),
  ).toBe(false);
  await expect(eventById(pinned)).rejects.toMatchObject({ status: 404 });
  const from = new Date(Date.now() - 86400000),
    to = new Date(Date.now() + 86400000);
  expect(
    (await countryEventIds('EE', { from, to, limit: 100, order: 'time' })).some(
      (row) => row.id === pinned,
    ),
  ).toBe(false);
  expect((await countryArticleIds('EE', from, to, 100)).some((row) => row.id === articleId)).toBe(
    false,
  );
  expect(
    (await storedFeatures({ layer: 'news-events', from, to, limit: 5000 })).features.some(
      (row) => row.properties.title === 'Test event',
    ),
  ).toBe(false);
  expect((await searchArticles({ q: 'City marathon', source: sourceId, limit: 20 })).items).toEqual(
    [],
  );
  const canonical = storyIds[0]!;
  await db.$transaction(async (tx) => {
    await mergeCurations(tx, canonical, [pinned]);
    await tx.storyMerge.create({ data: { id: pinned, canonicalId: canonical } });
    await tx.storyCuration.delete({ where: { storyId: pinned } });
  });
  expect((await db.storyCuration.findUniqueOrThrow({ where: { storyId: canonical } })).mode).toBe(
    'hide',
  );
  await call(
    admin,
    'delete',
    '/admin/curated-stories/' + pinned,
    '/admin/curated-stories/:storyId',
  );
});
it('exports new private record families once, expires consent contents, and clears diagnostic authority on unpair', async () => {
  const data = await additionalAccountData(ownerId);
  expect(data.schemaVersion).toBe(22);
  expect(new Set(data.records.map((row) => row.kind)).size).toBe(data.records.length);
  expect(data.records.find((row) => row.kind === 'feedback')?.items).toHaveLength(1);
  await privacyRetention(new Date(Date.now() + 86400000));
  expect(
    (await db.deviceLogRequest.findMany({ where: { deviceId } })).every(
      (row) => JSON.stringify(row.records) === '[]',
    ),
  ).toBe(true);
  await unpairDevice(deviceId, ownerId);
  expect(await db.deviceLogConsent.count({ where: { deviceId } })).toBe(0);
  expect(
    (await deviceAgent().get(`/api/v1/devices/${deviceId}/log-requests`).expect(200)).body.requests,
  ).toEqual([]);
});
it('exercises every new v11 operation with a successful schema-validated response', () => {
  expect(
    adminEndpoints
      .filter((row) => !covered.has(row.method + ' ' + row.path))
      .map((row) => row.method + ' ' + row.path),
  ).toEqual([]);
});
it('serializes competing administrator disables and protects the final enabled verified administrator', async () => {
  const unrelated = await db.user.findMany({
    where: {
      role: 'admin',
      emailVerified: true,
      disabledAt: null,
      id: { notIn: [adminId, otherId] },
    },
    select: { id: true },
  });
  await db.user.updateMany({
    where: { id: { in: unrelated.map((row) => row.id) } },
    data: { emailVerified: false },
  });
  await db.user.update({ where: { id: otherId }, data: { role: 'admin', emailVerified: true } });
  try {
    const results = await Promise.allSettled([
      setUserDisabled(adminId, otherId, true, 'security'),
      setUserDisabled(otherId, adminId, true, 'security'),
    ]);
    expect(results.filter((row) => row.status === 'fulfilled')).toHaveLength(1);
    const survivor = await db.user.findFirstOrThrow({
      where: { role: 'admin', emailVerified: true, disabledAt: null },
    });
    await expect(setUserDisabled(survivor.id, survivor.id, true, 'other')).rejects.toMatchObject({
      status: 409,
      code: 'LAST_ADMIN_REQUIRED',
    });
  } finally {
    await db.user.update({ where: { id: adminId }, data: { disabledAt: null } });
    await db.user.update({
      where: { id: otherId },
      data: { disabledAt: null, role: 'user', emailVerified: false },
    });
    await db.user.updateMany({
      where: { id: { in: unrelated.map((row) => row.id) } },
      data: { emailVerified: true },
    });
  }
});
it('erases an account’s broadcasts and diagnostic contents while retaining anonymized global policy', async () => {
  await other
    .post('/api/v1/auth/login')
    .send({ email: `${prefix}-other@hommik.test`, password })
    .expect(200);
  await pairDevice((await pairingCode(deviceId)).code, otherId);
  const generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
  const flag = await db.featureFlag.create({
    data: {
      key: 'device.broadcasts',
      environment: 'privacy-' + prefix.slice(-8),
      scopeType: 'global',
      scopeId: '',
      enabled: true,
      rolloutPercent: 100,
      createdById: otherId,
    },
  });
  await db.featureFlag.create({
    data: {
      key: 'device.broadcasts',
      environment: 'privacy-' + prefix.slice(-8),
      scopeType: 'user',
      scopeId: otherId,
      enabled: true,
      rolloutPercent: 100,
      createdById: otherId,
    },
  });
  const broadcast = await db.adminBroadcast.create({
    data: {
      authorId: otherId,
      text: fixture.broadcast.text,
      targetKind: 'selected',
      recipientCount: 1,
      expiresAt: new Date(expiry()),
    },
  });
  const stream = await db.streamMessage.create({
    data: {
      type: 'device.broadcast',
      recipientDeviceId: deviceId,
      deviceGeneration: generation,
      payload: {
        deviceId,
        generation,
        broadcast: {
          id: broadcast.id,
          text: fixture.broadcast.text,
          createdAt: new Date().toISOString(),
          expiresAt: expiry(),
        },
        updatedAt: new Date().toISOString(),
      },
    },
  });
  const audit = await db.adminAudit.create({
    data: {
      actorId: otherId,
      method: 'PATCH',
      action: 'users.enable.requested',
      targetType: 'users',
      targetId: otherId,
      requestId: prefix,
    },
  });
  const consent = await db.deviceLogConsent.create({
    data: { deviceId, generation, ownerId: otherId, expiresAt: new Date(expiry()) },
  });
  await db.deviceLogRequest.create({
    data: {
      deviceId,
      generation,
      consentId: consent.id,
      requestedById: otherId,
      status: 'completed',
      records: [fixture.record],
      expiresAt: new Date(expiry()),
      completedAt: new Date(),
    },
  });
  await other.delete('/api/v1/me').send({ password }).expect(204);
  expect(await db.adminBroadcast.count({ where: { id: broadcast.id } })).toBe(0);
  expect(await db.streamMessage.count({ where: { id: stream.id } })).toBe(0);
  expect(await db.deviceLogConsent.count({ where: { id: consent.id } })).toBe(0);
  expect(await db.featureFlag.count({ where: { scopeType: 'user', scopeId: otherId } })).toBe(0);
  expect(await db.adminAudit.findUniqueOrThrow({ where: { id: audit.id } })).toMatchObject({
    actorId: null,
    targetId: null,
  });
  expect(await db.featureFlag.findUniqueOrThrow({ where: { id: flag.id } })).toMatchObject({
    createdById: null,
    enabled: true,
  });
  await db.featureFlag.delete({ where: { id: flag.id } });
});
