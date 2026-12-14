import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { additionalExportSchema, exportKinds } from '../src/api/privacy-types.js';
import fixture from '../tests/mocks/data/v10-privacy.json' with { type: 'json' };
import { privacyRetention } from '../src/services/privacy-retention.js';
import { invalidateDeviceFeeds } from '../src/services/device-feed-updates.js';
import { registerDevice, pairingCode, pairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173');
const original = { MOCK_MODE: config.MOCK_MODE, INTEGRATIONS_KEY: config.INTEGRATIONS_KEY };
const password = 'Privacy!River_Cedar_51294',
  secret = 'never-export-authentication-secret';
let userId = '',
  otherId = '',
  deviceId = '',
  deviceToken = '',
  groupId = '',
  integrationId = '',
  calendarId = '',
  automationId = '';
const now = new Date('2026-12-01T12:00:00Z'),
  ago = (days: number) => new Date(+now - days * 86400000);
beforeAll(async () => {
  config.MOCK_MODE = true;
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 7).toString('base64');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('Privacy operations never contact an upstream')),
  );
  await seed();
  const registered = await owner
    .post('/api/v1/auth/register')
    .send({ email: 'v10-privacy@hommik.test', displayName: 'Privacy', password })
    .expect(201);
  userId = registered.body.user.id as string;
  otherId = (
    await db.user.create({
      data: { email: 'v10-privacy-other@hommik.test', displayName: 'Other', passwordHash: secret },
    })
  ).id;
  const device = await registerDevice('v10-privacy-display', defaultDisplaySettings());
  deviceId = device.deviceId;
  deviceToken = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  groupId = (
    await db.household.create({ data: { ownerId: otherId, name: 'Shared', origin: 'fixture' } })
  ).id;
  await db.householdMember.createMany({
    data: [
      { householdId: groupId, userId },
      { householdId: groupId, userId: otherId },
    ],
  });
  const list = await db.sharedList.create({
    data: { householdId: groupId, authorId: userId, name: 'My shared list', kind: 'shopping' },
  });
  await db.sharedItem.createMany({
    data: [
      { id: 'v10-private-item', listId: list.id, authorId: userId, text: 'OWN_ITEM' },
      { id: 'v10-other-item', listId: list.id, authorId: otherId, text: 'OTHER_ITEM' },
    ],
  });
  await db.householdNote.createMany({
    data: [
      { id: 'v10-private-note', householdId: groupId, authorId: userId, text: 'OWN_NOTE' },
      { id: 'v10-other-note', householdId: groupId, authorId: otherId, text: 'OTHER_NOTE' },
    ],
  });
  const reminder = await db.householdReminder.create({
    data: {
      householdId: groupId,
      authorId: userId,
      title: 'Own reminder',
      schedule: { kind: 'once', at: '2026-12-02T12:00:00Z' },
    },
  });
  await db.householdNotice.create({
    data: {
      householdId: groupId,
      reminderId: reminder.id,
      title: 'Own reminder',
      scheduledFor: now,
      late: false,
    },
  });
  await db.householdDevice.create({ data: { deviceId, householdId: groupId, userId } });
  integrationId = (
    await db.homeIntegration.create({
      data: {
        userId,
        key: 'v10-privacy-ha',
        kind: 'homeassistant',
        name: 'Own HA',
        transport: 'public',
        url: 'https://home.hommik.test',
        secret,
        config: {},
        origin: 'fixture',
      },
    })
  ).id;
  await db.homeAction.create({
    data: {
      userId,
      integrationId,
      kind: 'refresh',
      requestKey: 'v10-privacy-request',
      requestHash: secret,
      request: secret,
      claimToken: secret,
      expiresAt: ago(-1),
    },
  });
  automationId = (
    await db.automationRule.create({
      data: {
        userId,
        integrationId,
        entityId: 'switch.boiler',
        name: 'Boiler',
        kind: 'cheapest_hours',
        params: { hours: 3 },
      },
    })
  ).id;
  await db.automationPlan.create({
    data: {
      ruleId: automationId,
      date: '2026-12-01',
      fingerprint: 'test',
      payload: { intervals: [] },
    },
  });
  await db.automationAction.create({
    data: {
      ruleId: automationId,
      key: 'v10-privacy-action',
      on: false,
      plannedAt: now,
      expiresAt: ago(-1),
    },
  });
  await db.automationEnergyDay.create({
    data: { ruleId: automationId, date: '2026-12-01', kwh: 1 },
  });
  await db.automationRuntimeDay.create({
    data: { ruleId: automationId, date: '2026-12-01', minutes: 60 },
  });
  for (const uid of [userId, otherId]) {
    const calendar = await db.calendarConnection.create({
      data: {
        userId: uid,
        kind: 'ics',
        name: uid === userId ? 'Own calendar' : 'OTHER_PRIVATE_CALENDAR',
        color: '#112233',
        sourceHost: 'calendar.hommik.test',
        secret,
        origin: 'fixture',
      },
    });
    await db.calendarSnapshot.create({
      data: {
        connectionId: calendar.id,
        from: ago(1),
        to: ago(-1),
        payload: {
          events: [{ title: uid === userId ? 'OWN_EVENT' : 'OTHER_PRIVATE_EVENT' }],
          truncated: false,
        },
        expiresAt: ago(-1),
      },
    });
    if (uid === userId) calendarId = calendar.id;
  }
  await db.calendarMutation.create({
    data: { connectionId: calendarId, requestId: 'v10-private-mutation', inputHash: secret },
  });
  const session = await db.session.findFirstOrThrow({ where: { userId } });
  await db.calendarOAuthState.create({
    data: {
      hash: 'v10-private-oauth',
      userId,
      sessionId: session.id,
      provider: 'google',
      secret,
      settings: {},
      expiresAt: ago(-1),
    },
  });
  await db.accountToken.create({
    data: { id: secret, userId, kind: 'verification', expiresAt: ago(-1) },
  });
  await db.pushSubscription.create({
    data: {
      origin: 'fixture',
      userId,
      endpoint: 'https://fcm.googleapis.com/fcm/send/private-capability',
      p256dh: secret,
      auth: secret,
    },
  });
  await db.priceAlert.create({ data: { userId, thresholdCentsKwhWithVat: 10 } });
  const rule = await db.alertRule.create({
    data: { userId, type: 'electricity', params: { direction: 'below', threshold: 10 } },
  });
  await db.alertRuleMatch.create({
    data: { ruleId: rule.id, key: 'electricity', active: true, severity: 80 },
  });
  const notification = await db.notification.create({
    data: { userId, title: 'Own notification', body: 'Own body', deliveryDate: '2026-12-01' },
  });
  await db.notificationDelivery.create({ data: { notificationId: notification.id } });
  await db.householdInvite.create({
    data: {
      householdId: groupId,
      inviterId: userId,
      email: 'invited@hommik.test',
      tokenHash: secret,
      deliverySecret: secret,
      expiresAt: ago(-1),
    },
  });
  await db.digest.createMany({
    data: [
      {
        userId,
        date: '2026-11-29',
        content: { agenda: { private: 'revoked-calendar' }, text: 'revoked-calendar', stories: [] },
      },
      {
        userId,
        date: '2026-11-30',
        content: {
          schemaVersion: 10,
          language: 'ru',
          text: 'revoked-calendar',
          stories: [],
          weather: null,
          electricity: null,
          forecast: null,
          agenda: null,
          portfolioChangeEur: null,
          unavailable: [],
        },
      },
      { userId, date: '2026-11-28', content: 'legacy-value' },
    ],
  });
  await db.forecastSettings.create({ data: { userId } });
  await db.forecastNoticeState.create({
    data: {
      userId,
      date: '2026-12-01',
      snapshotId: 'test',
      avgFinalCentsKwh: 10,
      tariffFingerprint: 'test',
    },
  });
  await db.streamMessage.create({
    data: { recipientUserId: userId, type: 'home.updated', payload: { secret }, origin: 'fixture' },
  });
  await owner
    .post('/api/v1/me/parcels')
    .send({ carrier: 'omniva', label: 'Own parcel', trackingCode: 'EE123456789' })
    .expect(201);
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  Object.assign(config, original);
  if (userId) await db.user.deleteMany({ where: { id: userId } });
  if (otherId) await db.user.deleteMany({ where: { id: otherId } });
  if (deviceId) await db.device.deleteMany({ where: { id: deviceId } });
  await db.transitDeparture.deleteMany({ where: { id: { startsWith: 'v10-privacy-' } } });
  await db.transitFeed.deleteMany({ where: { id: 'v10-privacy-feed' } });
  await db.transportStop.deleteMany({ where: { id: 'v10-privacy-stop' } });
  await db.$disconnect();
});
it('keeps the explicit mock document complete and rejects missing or duplicate export groups', () => {
  expect(additionalExportSchema.parse(fixture).records).toHaveLength(exportKinds.length);
  expect(
    additionalExportSchema.safeParse({ ...fixture, records: fixture.records.slice(1) }).success,
  ).toBe(false);
  expect(
    additionalExportSchema.safeParse({
      ...fixture,
      records: fixture.records.map(() => fixture.records[0]),
    }).success,
  ).toBe(false);
});
it('exports every owned data family and excludes credentials and another member’s private data without network calls', async () => {
  const result = await owner.get('/api/v1/me/export').expect(200),
    data = additionalExportSchema.parse(result.body.additionalData);
  const rows = (kind: string) =>
    z
      .array(z.record(z.string(), z.unknown()))
      .parse(data.records.find((row) => row.kind === kind)!.items);
  expect(data.records.map((row) => row.kind).sort()).toEqual(
    fixture.records.map((row) => row.kind).sort(),
  );
  for (const kind of [
    'account',
    'sessions',
    'securityTokens',
    'priceAlerts',
    'alertRules',
    'alertMatches',
    'notificationDeliveries',
    'pushSubscriptions',
    'digests',
    'deviceActivity',
    'integrations',
    'homeActions',
    'automationRules',
    'automationPlans',
    'automationActions',
    'automationEnergy',
    'automationRuntime',
    'calendarConnections',
    'calendarSnapshots',
    'calendarMutations',
    'calendarAuthorizations',
    'parcelBookmarks',
    'householdMemberships',
    'householdInvitations',
    'householdDevices',
    'sharedLists',
    'sharedItems',
    'householdNotes',
    'householdReminders',
    'householdNotices',
    'forecastSettings',
    'forecastNotices',
    'privateStreamHistory',
  ])
    expect(rows(kind).length, kind).toBeGreaterThan(0);
  expect(rows('householdNotes').map((row) => row.text)).toEqual(['OWN_NOTE']);
  expect(rows('sharedItems').map((row) => row.text)).toEqual(['OWN_ITEM']);
  expect(rows('parcelBookmarks')[0]!.trackingCode).toBe('EE123456789');
  const text = JSON.stringify(result.body);
  for (const excluded of [
    secret,
    'private-capability',
    'OTHER_PRIVATE_CALENDAR',
    'OTHER_PRIVATE_EVENT',
    'OTHER_NOTE',
    'OTHER_ITEM',
    'revoked-calendar',
  ])
    expect(text).not.toContain(excluded);
  expect(text).toContain('OWN_EVENT');
  expect(vi.mocked(fetch)).not.toHaveBeenCalled();
});
it('requires account identity and keeps device bearer credentials scoped to their display', async () => {
  await request(app).get('/api/v1/me/export').expect(401);
  await owner.put('/api/v1/me/preferences').send({ language: 'en' }).expect(200);
  const mixed = await owner
    .get('/api/v1/me/export')
    .set('Authorization', 'Bearer ' + deviceToken)
    .expect(403);
  expect(mixed.body.error.message).not.toMatch(/[А-Яа-яЁё]/u);
  await owner.put('/api/v1/me/preferences').send({ language: 'et' }).expect(200);
  await request(app)
    .get('/api/v1/me/export')
    .set('Authorization', 'Bearer ' + deviceToken)
    .expect(403);
});
it('contains an early rejected export query while other groups are still loading', async () => {
  const query = vi
    .spyOn(db.session, 'findMany')
    .mockRejectedValueOnce(
      Object.assign(new Error('PRIVATE_DATABASE_DIAGNOSTIC'), { code: 'P2024' }),
    );
  try {
    const response = await owner.get('/api/v1/me/export').expect(503);
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
    expect(JSON.stringify(response.body)).not.toContain('PRIVATE_DATABASE_DIAGNOSTIC');
  } finally {
    query.mockRestore();
  }
  await owner.get('/api/v1/auth/me').expect(200);
});
it('enforces exact 90/14-day boundaries, delivery cascades, ephemeral cache expiry and active-transit preservation', async () => {
  await db.device.update({
    where: { id: deviceId },
    data: { health: { old: true }, lastSeenAt: ago(15) },
  });
  await db.deviceEngagement.createMany({
    data: [
      { id: 'v10-privacy-old-engagement', occurredAt: new Date(+ago(90) - 1) },
      { id: 'v10-privacy-boundary-engagement', occurredAt: ago(90) },
      { id: 'v10-privacy-recent-engagement', occurredAt: ago(60) },
    ].map((row) => ({ ...row, deviceId, generation: 1, type: 'tap', sceneId: 'test' })),
  });
  await db.deviceAction.createMany({
    data: [
      {
        deviceId,
        generation: 1,
        type: 'reload',
        createdAt: new Date(+ago(14) - 1),
        expiresAt: ago(13),
      },
      { deviceId, generation: 1, type: 'reload', createdAt: ago(14), expiresAt: ago(13) },
    ],
  });
  const old = await db.notification.create({
    data: {
      userId,
      title: 'Old',
      body: 'Old',
      deliveryDate: '2026-08-01',
      createdAt: new Date(+ago(90) - 1),
    },
  });
  await db.notificationDelivery.create({ data: { notificationId: old.id } });
  await db.apiCache.createMany({
    data: [
      'device:feed-revision:privacy-expired',
      'daily:radar-tile:privacy-expired',
      'weather:privacy-real-fallback',
    ].map((key) => ({ key, payload: {}, origin: 'real', fetchedAt: ago(1), expiresAt: ago(1) })),
  });
  await db.transportStop.create({
    data: { id: 'v10-privacy-stop', name: 'Test stop', lat: 59, lon: 25 },
  });
  await db.transitFeed.create({
    data: {
      id: 'v10-privacy-feed',
      generation: 'v10-privacy-active',
      importedAt: ago(2),
      coverageFrom: ago(2),
      coverageTo: ago(-1),
      stopCount: 1,
      departureCount: 1,
    },
  });
  await db.transitDeparture.createMany({
    data: [
      ['active', 'v10-privacy-active', ago(2)],
      ['orphan', 'v10-privacy-orphan', ago(2)],
      ['staging', 'v10-privacy-staging', ago(0.5)],
    ].map(([key, generation, createdAt]) => ({
      id: 'v10-privacy-' + key,
      generation: generation as string,
      createdAt: createdAt as Date,
      stopId: 'v10-privacy-stop',
      tripKey: 'test',
      routeId: 'test',
      route: '1',
      mode: 'bus',
      destination: 'Test',
      scheduledAt: now,
    })),
  });
  await privacyRetention(now);
  expect(await db.deviceEngagement.count({ where: { deviceId } })).toBe(2);
  expect(await db.deviceAction.count({ where: { deviceId } })).toBe(1);
  expect((await db.device.findUniqueOrThrow({ where: { id: deviceId } })).health).toBeNull();
  expect(
    await db.notificationDelivery.findUnique({ where: { notificationId: old.id } }),
  ).toBeNull();
  expect(
    await db.apiCache.findUnique({ where: { key: 'device:feed-revision:privacy-expired' } }),
  ).toBeNull();
  expect(
    await db.apiCache.findUnique({ where: { key: 'daily:radar-tile:privacy-expired' } }),
  ).toBeNull();
  expect(
    await db.apiCache.findUnique({ where: { key: 'weather:privacy-real-fallback' } }),
  ).not.toBeNull();
  expect(
    (
      await db.transitDeparture.findMany({
        where: { id: { startsWith: 'v10-privacy-' } },
        orderBy: { id: 'asc' },
      })
    ).map((row) => row.id),
  ).toEqual(['v10-privacy-active', 'v10-privacy-staging']);
  await db.transitFeed.delete({ where: { id: 'v10-privacy-feed' } });
  await privacyRetention(now);
  expect(await db.transitDeparture.findUnique({ where: { id: 'v10-privacy-active' } })).toBeNull();
});
it('deletes owned records and revision markers even when feed invalidation races deletion, preserving another account’s content', async () => {
  await invalidateDeviceFeeds('preferences', userId);
  await Promise.all([
    owner.delete('/api/v1/me').send({ password }).expect(204),
    invalidateDeviceFeeds('news', userId),
  ]);
  await invalidateDeviceFeeds('preferences', userId);
  expect(await db.user.findUnique({ where: { id: userId } })).toBeNull();
  expect(
    await db.apiCache.findUnique({ where: { key: 'device:feed-revision:user:' + userId } }),
  ).toBeNull();
  for (const rows of await Promise.all([
    db.session.findMany({ where: { userId } }),
    db.calendarConnection.findMany({ where: { userId } }),
    db.homeIntegration.findMany({ where: { userId } }),
    db.notification.findMany({ where: { userId } }),
    db.householdMember.findMany({ where: { userId } }),
    db.parcelBookmark.findMany({ where: { userId } }),
    db.newsRanking.findMany({ where: { userId } }),
    db.streamMessage.findMany({ where: { recipientUserId: userId } }),
  ]))
    expect(rows).toEqual([]);
  expect(await db.calendarSnapshot.count({ where: { connectionId: calendarId } })).toBe(0);
  expect(await db.automationRule.findUnique({ where: { id: automationId } })).toBeNull();
  expect(await db.householdNote.findUnique({ where: { id: 'v10-private-note' } })).toBeNull();
  expect(await db.householdNote.findUnique({ where: { id: 'v10-other-note' } })).not.toBeNull();
  expect(await db.sharedItem.findUnique({ where: { id: 'v10-other-item' } })).not.toBeNull();
  expect(
    (await db.sharedList.findFirstOrThrow({ where: { householdId: groupId } })).authorId,
  ).toBeNull();
  expect((await db.device.findUniqueOrThrow({ where: { id: deviceId } })).ownerId).toBeNull();
  expect(await db.user.findUnique({ where: { id: otherId } })).not.toBeNull();
  await owner.get('/api/v1/me/export').expect(401);
});
