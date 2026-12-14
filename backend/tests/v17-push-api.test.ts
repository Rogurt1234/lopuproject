import { beforeAll, beforeEach, afterEach, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { pushEndpoints } from '../src/api/v17-push.js';
import { pushPayloadSchema } from '../src/api/push-types.js';
import { pushProvider } from '../src/services/push/provider.js';
import { enqueuePush, deliverQueuedPush } from '../src/services/push/queue.js';
import { cleanupPush } from '../src/services/push/cleanup.js';
import { deliverNotification } from '../src/services/delivery.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { additionalAccountData } from '../src/services/account-export.js';
import { loadPushFixtures } from '../tests/mocks/v17-push.js';
import { testVapidConfig, testSubscriptionKeys, storedTestNotice } from './support/push.js';
import raw from '../tests/mocks/data/v17-push.json' with { type: 'json' };
const app = createApp(),
  origin = 'http://localhost:5173',
  user = request.agent(app).set('Origin', origin),
  other = request.agent(app).set('Origin', origin),
  prefix = 'push-' + randomUUID(),
  base = '/api/v1';
const original = {
  VAPID_PUBLIC_KEY: config.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: config.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: config.VAPID_SUBJECT,
  MOCK_MODE: config.MOCK_MODE,
};
let userId = '',
  otherId = '';
beforeAll(async () => {
  await seed();
  for (const [agent, name] of [
    [user, 'owner'],
    [other, 'other'],
  ] as const) {
    const r = await agent
      .post(base + '/auth/register')
      .send({
        email: prefix + name + '@hommik.test',
        displayName: name,
        password: 'Birch!River_Cedar_86124',
      })
      .expect(201);
    if (name === 'owner') userId = String(r.body.user.id);
    else otherId = String(r.body.user.id);
  }
});
beforeEach(async () => {
  Object.assign(config, testVapidConfig());
  vi.spyOn(pushProvider, 'send').mockResolvedValue({ kind: 'accepted' });
  await db.pushSubscription.deleteMany({ where: { userId: { in: [userId, otherId] } } });
  await db.notification.deleteMany({ where: { userId: { in: [userId, otherId] } } });
  await db.pushPreference.deleteMany({ where: { userId: { in: [userId, otherId] } } });
  await user
    .put(base + '/me/preferences')
    .send({ notifications: { quietHours: { from: '00:00', to: '00:00' } } })
    .expect(200);
});
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.assign(config, original);
  await db.user.updateMany({
    where: { id: { in: [userId, otherId] } },
    data: { disabledAt: null },
  });
  await db.featureFlag.deleteMany({ where: { key: 'integration.web-push', createdById: userId } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.pushSubscription.deleteMany({ where: { id: raw.registered.id } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await db.$disconnect();
});
const input = (suffix: string = randomUUID()) => ({
  endpoint: 'https://fcm.googleapis.com/fcm/send/' + prefix + suffix,
  keys: testSubscriptionKeys(),
  expirationTime: null as number | null,
});
async function subscribe() {
  const body = input();
  const r = await user
    .post(base + '/me/push-subscriptions')
    .send(body)
    .expect(201);
  return { id: String(r.body.id), body };
}
const optIn = (categories = { electricity: true }) =>
  user
    .put(base + '/me/push-settings')
    .send({ categories })
    .expect(200);
it('requires an account and defaults every category off independently of browser permission', async () => {
  for (const path of ['/me/push-settings', '/me/push-subscriptions'])
    await request(app)
      .get(base + path)
      .expect(401);
  await request(app)
    .put(base + '/me/push-settings')
    .send({ categories: { electricity: true } })
    .expect(401);
  const first = await user.get(base + '/me/push-settings').expect(200);
  pushEndpoints[0]!.response!.parse(first.body);
  expect(Object.values(first.body.categories).every((value) => value === false)).toBe(true);
  expect(first.body.available).toBe(true);
  expect(first.body.vapidPublicKey).toBe(config.VAPID_PUBLIC_KEY);
  await subscribe();
  expect((await user.get(base + '/me/push-settings')).body.categories.electricity).toBe(false);
  expect(pushProvider.send).not.toHaveBeenCalled();
});
it('keeps preferences editable when unavailable and synchronizes canonical quiet hours', async () => {
  config.VAPID_PRIVATE_KEY = 'invalid';
  const r = await user
    .put(base + '/me/push-settings')
    .send({ categories: { world: true }, quietHours: { from: '22:30', to: '06:15' } })
    .expect(200);
  pushEndpoints[1]!.response!.parse(r.body);
  expect(r.body).toMatchObject({
    available: false,
    reason: 'NOT_CONFIGURED',
    vapidPublicKey: null,
    categories: { world: true, electricity: false },
  });
  const preferences = await user.get(base + '/me/preferences').expect(200);
  expect(preferences.body.notifications.quietHours).toEqual({ from: '22:30', to: '06:15' });
  await user
    .put(base + '/me/preferences')
    .send({ notifications: { quietHours: { from: '21:00', to: '05:00' } } })
    .expect(200);
  expect((await user.get(base + '/me/push-settings')).body.quietHours).toEqual({
    from: '21:00',
    to: '05:00',
  });
  await user
    .post(base + '/me/push-subscriptions')
    .send(input())
    .expect(503);
  expect((await user.get(base + '/push/key')).body).toEqual({
    enabled: false,
    publicKey: null,
  });
});
it('validates categories, times, points, secrets, browser expiry and destination URLs', async () => {
  for (const body of [
    {},
    { categories: {} },
    { categories: { unknown: true } },
    { quietHours: { from: '25:00', to: '06:00' } },
    { categories: { system: 'yes' } },
  ])
    await user
      .put(base + '/me/push-settings')
      .send(body)
      .expect(400);
  for (const body of [
    { ...input(), expirationTime: Date.now() - 1 },
    { ...input(), keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) } },
    { ...input(), extra: 'private' },
    { ...input(), expirationTime: 8640000000000000 },
  ])
    await user
      .post(base + '/me/push-subscriptions')
      .send(body)
      .expect(400);
  for (const endpoint of [
    'https://127.0.0.1/private',
    'https://user:pass@fcm.googleapis.com/id',
    'https://fcm.googleapis.com:444/id',
    'https://fcm.googleapis.com/id#fragment',
  ])
    await user
      .post(base + '/me/push-subscriptions')
      .send({ ...input(), endpoint })
      .expect(400);
});
it('scopes safe subscription metadata and prevents another account taking an endpoint', async () => {
  const { id, body } = await subscribe();
  const r = await user.get(base + '/me/push-subscriptions').expect(200);
  pushEndpoints[2]!.response!.parse(r.body);
  expect(r.body.subscriptions).toHaveLength(1);
  expect(r.body.subscriptions[0]).toMatchObject({
    id,
    service: 'google',
    active: true,
    lastSuccessAt: null,
  });
  for (const forbidden of [body.endpoint, body.keys.auth, body.keys.p256dh])
    expect(JSON.stringify(r.body)).not.toContain(forbidden);
  await other
    .post(base + '/me/push-subscriptions')
    .send(body)
    .expect(409);
  await other.delete(base + '/me/push-subscriptions/' + id).expect(204);
  expect(await db.pushSubscription.findUnique({ where: { id } })).not.toBeNull();
  expect((await other.get(base + '/me/push-subscriptions')).body.subscriptions).toEqual([]);
  await user.delete(base + '/me/push-subscriptions/' + id).expect(204);
  await user.delete(base + '/me/push-subscriptions/' + id).expect(204);
});
it('bounds subscriptions and treats a same-owner refresh as a new credential revision', async () => {
  const { id, body } = await subscribe();
  await optIn();
  const notice = await storedTestNotice(userId, 'Price', 'Known threshold');
  await enqueuePush(notice.id, userId);
  await user
    .post(base + '/me/push-subscriptions')
    .send({ ...body, keys: testSubscriptionKeys() })
    .expect(201);
  expect((await db.pushSubscription.findUniqueOrThrow({ where: { id } })).revision).toBe(2);
  expect((await db.pushDelivery.findFirstOrThrow({ where: { subscriptionId: id } })).status).toBe(
    'cancelled',
  );
  for (let i = 1; i < 10; i++)
    await user
      .post(base + '/me/push-subscriptions')
      .send(input(String(i)))
      .expect(201);
  await user
    .post(base + '/me/push-subscriptions')
    .send(input('overflow'))
    .expect(409);
  expect(await db.pushSubscription.count({ where: { userId } })).toBe(10);
});
it('only queues persisted matching-owner opted-in notices and deduplicates before provider acceptance', async () => {
  const { id } = await subscribe();
  const notice = await storedTestNotice(userId, 'Price alert', 'Actual threshold text');
  expect(await enqueuePush(notice.id, userId)).toEqual({ queued: 0 });
  await optIn();
  expect(await enqueuePush(notice.id, otherId)).toEqual({ queued: 0 });
  await deliverNotification(notice);
  await deliverNotification(notice);
  expect(await db.pushDelivery.count({ where: { notificationId: notice.id } })).toBe(1);
  expect(pushProvider.send).not.toHaveBeenCalled();
  expect((await deliverQueuedPush()).sent).toBe(1);
  expect(pushProvider.send).toHaveBeenCalledTimes(1);
  const call = vi.mocked(pushProvider.send).mock.calls[0]!;
  const payload = pushPayloadSchema.parse(JSON.parse(call[1]));
  expect(payload).toMatchObject({
    id: notice.id,
    category: 'electricity',
    title: notice.title,
    body: notice.body,
  });
  expect(
    (await db.pushSubscription.findUniqueOrThrow({ where: { id } })).lastSuccessAt,
  ).not.toBeNull();
  await enqueuePush(notice.id, userId);
  await deliverQueuedPush();
  expect(pushProvider.send).toHaveBeenCalledTimes(1);
});
it('fences concurrent workers and late acceptance after a credential refresh', async () => {
  const { id, body } = await subscribe();
  await optIn();
  const notice = await storedTestNotice(userId, 'Concurrent', 'Known text');
  await enqueuePush(notice.id, userId);
  let release: ((value: { kind: 'accepted' }) => void) | undefined;
  vi.mocked(pushProvider.send).mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const first = deliverQueuedPush(),
    second = deliverQueuedPush();
  await vi.waitFor(() => expect(pushProvider.send).toHaveBeenCalledTimes(1));
  await user
    .post(base + '/me/push-subscriptions')
    .send({ ...body, keys: testSubscriptionKeys() })
    .expect(201);
  release!({ kind: 'accepted' });
  await Promise.all([first, second]);
  const row = await db.pushDelivery.findFirstOrThrow({ where: { notificationId: notice.id } });
  expect(row.status).toBe('cancelled');
  expect((await db.pushSubscription.findUniqueOrThrow({ where: { id } })).lastSuccessAt).toBeNull();
});
it('cancels read notices, opted-out categories, disabled accounts and feature kills without sending', async () => {
  await subscribe();
  await optIn();
  const read = await storedTestNotice(userId, 'Read', 'Already read');
  await enqueuePush(read.id, userId);
  await db.notification.update({ where: { id: read.id }, data: { readAt: new Date() } });
  await deliverQueuedPush();
  const opted = await storedTestNotice(userId, 'Opt out', 'Do not send');
  await enqueuePush(opted.id, userId);
  await user
    .put(base + '/me/push-settings')
    .send({ categories: { electricity: false } })
    .expect(200);
  await deliverQueuedPush();
  await optIn();
  const disabled = await storedTestNotice(userId, 'Disabled', 'Do not send');
  await enqueuePush(disabled.id, userId);
  await db.user.update({ where: { id: userId }, data: { disabledAt: new Date() } });
  await deliverQueuedPush();
  await db.user.update({ where: { id: userId }, data: { disabledAt: null } });
  const flagged = await storedTestNotice(userId, 'Killed', 'Do not send');
  await enqueuePush(flagged.id, userId);
  await db.featureFlag.create({
    data: {
      key: 'integration.web-push',
      environment: '*',
      scopeType: 'global',
      enabled: false,
      createdById: userId,
    },
  });
  invalidateFeatureRules();
  await deliverQueuedPush();
  expect(pushProvider.send).not.toHaveBeenCalled();
  expect(
    await db.pushDelivery.count({ where: { notification: { userId }, status: 'cancelled' } }),
  ).toBe(4);
  expect((await user.get(base + '/push/key')).body).toEqual({
    enabled: false,
    publicKey: null,
  });
});
it('defers through Tallinn DST quiet hours and wakes after a preference change without resetting Retry-After', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-03-28T22:30:00Z'));
  await subscribe();
  await user
    .put(base + '/me/push-settings')
    .send({ categories: { electricity: true }, quietHours: { from: '23:00', to: '07:00' } })
    .expect(200);
  const notice = await storedTestNotice(userId, 'DST', 'Known text');
  await enqueuePush(notice.id, userId);
  let row = await db.pushDelivery.findFirstOrThrow({ where: { notificationId: notice.id } });
  expect(row.nextAttemptAt.toISOString()).toBe('2026-03-29T04:00:00.000Z');
  expect(row.deferredForQuiet).toBe(true);
  await deliverQueuedPush(new Date('2026-03-29T03:59:00Z'));
  expect(pushProvider.send).not.toHaveBeenCalled();
  await user
    .put(base + '/me/preferences')
    .send({ notifications: { quietHours: { from: '00:00', to: '00:00' } } })
    .expect(200);
  vi.mocked(pushProvider.send).mockResolvedValueOnce({
    kind: 'rate-limited',
    retryAfterMs: 600000,
  });
  await deliverQueuedPush();
  row = await db.pushDelivery.findFirstOrThrow({ where: { id: row.id } });
  const retryAt = +row.nextAttemptAt;
  expect(row.deferredForQuiet).toBe(false);
  await user
    .put(base + '/me/push-settings')
    .send({ quietHours: { from: '01:00', to: '01:00' } })
    .expect(200);
  expect(+(await db.pushDelivery.findUniqueOrThrow({ where: { id: row.id } })).nextAttemptAt).toBe(
    retryAt,
  );
  await deliverQueuedPush();
  expect(pushProvider.send).toHaveBeenCalledTimes(1);
  await deliverQueuedPush(new Date(retryAt + 1000));
  expect(pushProvider.send).toHaveBeenCalledTimes(2);
});
it('bounds transient retries while preserving the original inbox and deletes expired provider subscriptions', async () => {
  const { id } = await subscribe();
  await optIn();
  const notice = await storedTestNotice(userId, 'Keep inbox', 'Original text');
  await enqueuePush(notice.id, userId);
  vi.mocked(pushProvider.send).mockResolvedValue({ kind: 'failed' });
  const now = Date.now();
  for (let i = 0; i < 6; i++) await deliverQueuedPush(new Date(now + i * 3600000));
  expect(pushProvider.send).toHaveBeenCalledTimes(5);
  expect(
    (await db.pushDelivery.findFirstOrThrow({ where: { notificationId: notice.id } })).status,
  ).toBe('failed');
  expect(await db.notification.findUnique({ where: { id: notice.id } })).not.toBeNull();
  vi.mocked(pushProvider.send).mockResolvedValue({ kind: 'expired' });
  const expired = await storedTestNotice(userId, 'Expired provider', 'Known text');
  await enqueuePush(expired.id, userId);
  await deliverQueuedPush();
  expect(await db.pushSubscription.findUnique({ where: { id } })).toBeNull();
  expect(await db.notification.findUnique({ where: { id: expired.id } })).not.toBeNull();
});
it('cleans browser expiry, expired queued notices and terminal metadata after30days', async () => {
  const { id } = await subscribe();
  await optIn();
  const notice = await storedTestNotice(userId, 'Expired notice', 'Known text');
  await enqueuePush(notice.id, userId);
  await db.pushDelivery.updateMany({
    where: { notificationId: notice.id },
    data: { expiresAt: new Date(0) },
  });
  expect((await cleanupPush()).expired).toBe(1);
  await db.pushDelivery.updateMany({
    where: { notificationId: notice.id },
    data: { completedAt: new Date(0) },
  });
  expect((await cleanupPush()).removed).toBe(1);
  await db.pushSubscription.update({ where: { id }, data: { expiresAt: new Date(0) } });
  expect((await cleanupPush()).subscriptions).toBe(1);
  expect(pushProvider.send).not.toHaveBeenCalled();
});
it('does not consume the network-attempt budget while a shared provider cooldown defers delivery', async () => {
  await subscribe();
  await optIn();
  const notice = await storedTestNotice(userId, 'Cooldown', 'Known text');
  await enqueuePush(notice.id, userId);
  vi.mocked(pushProvider.send).mockResolvedValueOnce({
    kind: 'rate-limited',
    retryAfterMs: 300000,
    attempted: false,
  });
  await deliverQueuedPush();
  let row = await db.pushDelivery.findFirstOrThrow({ where: { notificationId: notice.id } });
  expect(row.attempts).toBe(0);
  expect(row.status).toBe('queued');
  await deliverQueuedPush(new Date(+row.nextAttemptAt + 1000));
  row = await db.pushDelivery.findUniqueOrThrow({ where: { id: row.id } });
  expect(row.attempts).toBe(1);
  expect(row.status).toBe('sent');
});
it('exports only requester-owned safe metadata and cascades it on account erasure', async () => {
  const { body } = await subscribe();
  await optIn();
  const notice = await storedTestNotice(userId, 'Export', 'Known text');
  await enqueuePush(notice.id, userId);
  const data = await additionalAccountData(userId);
  expect(data.schemaVersion).toBe(22);
  expect(data.records).toHaveLength(61);
  const groups = data.records.filter((row) =>
    ['pushSubscriptions', 'pushPreferences', 'pushDeliveries'].includes(row.kind),
  );
  expect(groups.every((row) => row.items.length === 1)).toBe(true);
  const serialized = JSON.stringify(groups);
  for (const secret of [
    body.endpoint,
    body.keys.auth,
    body.keys.p256dh,
    'leaseToken',
    'leaseUntil',
  ])
    expect(serialized).not.toContain(secret);
  expect(
    (await additionalAccountData(otherId)).records.find((row) => row.kind === 'pushDeliveries')!
      .items,
  ).toEqual([]);
  const temporary = await db.user.create({
    data: { email: prefix + 'erase@hommik.test', displayName: 'Erase', passwordHash: 'unusable' },
  });
  await db.pushPreference.create({
    data: { userId: temporary.id, categories: raw.settings.categories },
  });
  const subscription = await db.pushSubscription.create({
    data: { userId: temporary.id, endpoint: input('erase').endpoint, ...testSubscriptionKeys() },
  });
  const n = await storedTestNotice(temporary.id, 'Erase', 'Own data');
  await db.pushDelivery.create({
    data: {
      notificationId: n.id,
      subscriptionId: subscription.id,
      revision: 1,
      expiresAt: new Date(Date.now() + 1000),
    },
  });
  await db.user.delete({ where: { id: temporary.id } });
  expect(await db.pushPreference.count({ where: { userId: temporary.id } })).toBe(0);
  expect(await db.pushDelivery.count({ where: { subscriptionId: subscription.id } })).toBe(0);
});
it('loads fixtures only in explicit mock mode and never sends their subscriptions', async () => {
  await expect(loadPushFixtures()).rejects.toThrow('explicit');
  await db.user.upsert({
    where: { email: 'maps@hommik.example' },
    create: { email: 'maps@hommik.example', displayName: 'Mock owner', passwordHash: 'unusable' },
    update: {},
  });
  config.MOCK_MODE = true;
  await loadPushFixtures();
  expect(await db.pushSubscription.findUnique({ where: { id: raw.registered.id } })).toMatchObject({
    origin: 'fixture',
  });
  expect(await deliverQueuedPush()).toEqual({ sent: 0, failed: 0, cancelled: 0 });
  config.MOCK_MODE = false;
  expect((await user.get(base + '/me/push-subscriptions')).body.subscriptions).toEqual([]);
  expect(pushProvider.send).not.toHaveBeenCalled();
});
