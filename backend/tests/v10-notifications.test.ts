import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import * as delivery from '../src/services/delivery.js';
import {
  quietUntil,
  queueNotificationEmail,
  deliverQueuedNotifications,
} from '../src/services/notification-email.js';
import { evaluateAlertRules } from '../src/services/alert-rules.js';
import { publishStream, closeStreams } from '../src/services/stream.js';
import fixture from '../tests/mocks/data/v10-notifications.json' with { type: 'json' };
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  other = request.agent(app).set('Origin', 'http://localhost:5173');
const original = {
  MOCK_MODE: config.MOCK_MODE,
  SMTP_HOST: config.SMTP_HOST,
  SMTP_FROM: config.SMTP_FROM,
};
let userId = '',
  cookie = '',
  server: Server;
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
  const created = await owner
    .post('/api/v1/auth/register')
    .send({
      email: 'v10-notices@hommik.test',
      displayName: 'Notices',
      password: 'Notices-Test!Cedar_River_5294',
    })
    .expect(201);
  userId = created.body.user.id as string;
  cookie = (created.headers['set-cookie'] as unknown as string[])
    .map((value) => value.split(';')[0])
    .join('; ');
  await other
    .post('/api/v1/auth/register')
    .send({
      email: 'v10-notices-other@hommik.test',
      displayName: 'Other',
      password: 'Notices-Test!Cedar_River_5294',
    })
    .expect(201);
  await owner
    .put('/api/v1/me/preferences')
    .send({ notifications: { quietHours: { from: '00:00', to: '00:00' } } })
    .expect(200);
}, 60000);
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.assign(config, original);
  config.MOCK_MODE = true;
});
afterAll(async () => {
  vi.useRealTimers();
  closeStreams();
  server?.closeAllConnections();
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  Object.assign(config, original);
  await db.$disconnect();
});
const notice = async (id: string) =>
  db.notification.create({
    data: {
      id,
      userId,
      type: 'electricity',
      title: 'Price alert',
      body: '12.3 c/kWh',
      deliveryDate: '2026-12-01',
    },
  });
it('evaluates explicit electricity rules on final prices idempotently and validates bounds', async () => {
  const response = await owner
    .post('/api/v1/me/alert-rules')
    .send({ ...fixture.rule, params: { direction: 'below', threshold: 100000 } })
    .expect(201);
  expect(response.body.rule.type).toBe('electricity');
  await evaluateAlertRules(userId);
  await evaluateAlertRules(userId);
  expect(
    await db.notification.count({ where: { userId, ruleId: response.body.rule.id as string } }),
  ).toBe(1);
  await owner
    .post('/api/v1/me/alert-rules')
    .send({ ...fixture.rule, params: { direction: 'above', threshold: 1e9 } })
    .expect(400);
  const message = await db.streamMessage.findFirstOrThrow({
    where: { type: 'notification.unread', recipientUserId: userId },
    orderBy: { id: 'desc' },
  });
  expect(message.payload).toMatchObject({ unreadCount: 1 });
});
it('counts all unread messages beyond the list cap and scopes both read paths', async () => {
  await db.notification.deleteMany({ where: { userId } });
  await db.notification.createMany({
    data: Array.from({ length: 105 }, (_, i) => ({
      id: `v10-count-${i}`,
      userId,
      type: 'electricity',
      title: 'Count',
      body: 'Count',
      deliveryDate: '2026-12-01',
    })),
  });
  const page = await owner.get('/api/v1/me/notifications').expect(200);
  expect(page.body.notifications).toHaveLength(100);
  expect(page.body.unreadCount).toBe(105);
  await other.post('/api/v1/me/notifications/v10-count-0/read').send({}).expect(404);
  await owner.post('/api/v1/me/notifications/v10-count-0/read').send({}).expect(200);
  await owner.patch('/api/v1/me/notifications/v10-count-1').send({ read: true }).expect(200);
  expect((await owner.get('/api/v1/me/notifications')).body.unreadCount).toBe(103);
  await owner.patch('/api/v1/me/notifications/v10-count-1').send({ read: false }).expect(200);
  expect((await owner.get('/api/v1/me/notifications')).body.unreadCount).toBe(104);
});
it('calculates quiet boundaries across midnight and Tallinn DST without a fixed 24-hour day', () => {
  expect(
    quietUntil(
      'Europe/Tallinn',
      { from: '23:00', to: '07:00' },
      new Date('2026-03-28T22:00:00Z'),
    )?.toISOString(),
  ).toBe('2026-03-29T04:00:00.000Z');
  expect(
    quietUntil(
      'Europe/Tallinn',
      { from: '23:00', to: '07:00' },
      new Date('2026-10-24T21:00:00Z'),
    )?.toISOString(),
  ).toBe('2026-10-25T05:00:00.000Z');
  expect(
    quietUntil(
      'Europe/Tallinn',
      { from: '12:00', to: '14:00' },
      new Date('2026-12-01T11:00:00Z'),
    )?.toISOString(),
  ).toBe('2026-12-01T12:00:00.000Z');
  expect(quietUntil('Europe/Tallinn', { from: '00:00', to: '00:00' })).toBeNull();
});
it('queues verified opt-in mail once and rechecks quiet hours before sending with a stable id', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
  const send = vi.spyOn(delivery, 'sendEmail').mockResolvedValue(true);
  const row = await notice('v10-email-success');
  config.MOCK_MODE = false;
  config.SMTP_HOST = 'smtp.hommik.test';
  config.SMTP_FROM = 'test@hommik.test';
  await queueNotificationEmail(row.id);
  expect(await db.notificationDelivery.count({ where: { notification: { userId } } })).toBe(0);
  await owner
    .put('/api/v1/me/preferences')
    .send({ notifications: { emailEnabled: true } })
    .expect(200);
  await queueNotificationEmail(row.id);
  expect(await db.notificationDelivery.count({ where: { notification: { userId } } })).toBe(0);
  await db.user.update({ where: { id: userId }, data: { emailVerified: true } });
  await queueNotificationEmail(row.id);
  await queueNotificationEmail(row.id);
  expect(await db.notificationDelivery.count({ where: { notificationId: row.id } })).toBe(1);
  await owner
    .put('/api/v1/me/preferences')
    .send({ notifications: { quietHours: { from: '12:00', to: '14:00' } } })
    .expect(200);
  const now = new Date('2026-12-02T11:00:00Z');
  await deliverQueuedNotifications(now);
  expect(send).not.toHaveBeenCalled();
  await deliverQueuedNotifications(new Date('2026-12-02T13:00:00Z'));
  expect(send).toHaveBeenCalledExactlyOnceWith(
    'v10-notices@hommik.test',
    row.title,
    row.body,
    expect.stringMatching(/^<notification-[a-f0-9]{64}@hommik\.invalid>$/),
    userId,
    { kind: 'alert', title: row.title, body: row.body },
  );
  await deliverQueuedNotifications(new Date('2026-12-03T13:00:00Z'));
  expect(send).toHaveBeenCalledTimes(1);
  await owner
    .put('/api/v1/me/preferences')
    .send({ notifications: { quietHours: { from: '00:00', to: '00:00' } } })
    .expect(200);
});
it('bounds retries, cancels read or revoked mail and cascades delivery records', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
  const send = vi.spyOn(delivery, 'sendEmail').mockResolvedValue(false);
  config.MOCK_MODE = false;
  config.SMTP_HOST = 'smtp.hommik.test';
  config.SMTP_FROM = 'test@hommik.test';
  const row = await notice('v10-email-retry');
  await queueNotificationEmail(row.id);
  for (let i = 0; i < 6; i++)
    await deliverQueuedNotifications(new Date(Date.UTC(2026, 11, 3 + i, 12)));
  expect(send).toHaveBeenCalledTimes(5);
  expect(
    await db.notificationDelivery.findUnique({ where: { notificationId: row.id } }),
  ).toMatchObject({ status: 'failed', attempts: 5 });
  const read = await notice('v10-email-read');
  await queueNotificationEmail(read.id);
  await owner.post(`/api/v1/me/notifications/${read.id}/read`).send({}).expect(200);
  await deliverQueuedNotifications(new Date('2026-12-10T12:00:00Z'));
  expect(
    await db.notificationDelivery.findUnique({ where: { notificationId: read.id } }),
  ).toMatchObject({ status: 'cancelled' });
  const revoked = await notice('v10-email-revoked');
  await queueNotificationEmail(revoked.id);
  await owner
    .put('/api/v1/me/preferences')
    .send({ notifications: { emailEnabled: false } })
    .expect(200);
  await deliverQueuedNotifications(new Date('2026-12-10T12:00:00Z'));
  expect(send).toHaveBeenCalledTimes(5);
  await db.notification.delete({ where: { id: revoked.id } });
  expect(
    await db.notificationDelivery.findUnique({ where: { notificationId: revoked.id } }),
  ).toBeNull();
});
it('sends a current private unread snapshot after reconnect and rejects public count publication', async () => {
  config.MOCK_MODE = true;
  await expect(publishStream('notification.unread', fixture.unread)).rejects.toThrow('recipient');
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const checkpoint = await publishStream(
    'price.tick',
    {
      symbol: 'MSFT',
      price: 1,
      currency: 'USD',
      time: new Date().toISOString(),
      live: false,
      provider: 'test',
      updatedAt: new Date().toISOString(),
      stale: false,
    },
    'MSFT',
    'fixture',
  );
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/stream?lastEventId=${checkpoint.id}`,
      { headers: { cookie }, signal: controller.signal },
    );
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    let text = '';
    while (!text.includes('event: notification.unread')) {
      const chunk = await reader.read();
      if (chunk.done) throw new Error('Missing unread snapshot');
      text += new TextDecoder().decode(chunk.value);
    }
    expect(text).toContain(
      `"unreadCount":${await db.notification.count({ where: { userId, readAt: null } })}`,
    );
    await reader.cancel();
  } finally {
    clearTimeout(timeout);
    controller.abort();
    closeStreams();
  }
});
it('does not write a delayed unread snapshot after the private stream has closed', async () => {
  config.MOCK_MODE = true;
  const delayedServer = app.listen(0, '127.0.0.1');
  await once(delayedServer, 'listening');
  const address = delayedServer.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  let release: () => void = () => {};
  const pending = Object.defineProperty(
    new Promise<number>((resolve) => {
      release = () => resolve(0);
    }),
    Symbol.toStringTag,
    { value: 'PrismaPromise' },
  ) as Promise<number> & { readonly [Symbol.toStringTag]: 'PrismaPromise' };
  vi.spyOn(db.notification, 'count').mockReturnValueOnce(pending);
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/stream`, {
      headers: { cookie },
      signal: controller.signal,
    });
    const reader = response.body!.getReader();
    let text = new TextDecoder().decode((await reader.read()).value);
    closeStreams();
    release();
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      text += new TextDecoder().decode(chunk.value);
    }
    expect(text).not.toContain('notification.unread');
  } finally {
    release();
    clearTimeout(timeout);
    controller.abort();
    closeStreams();
    delayedServer.closeAllConnections();
    await new Promise<void>((resolve) => delayedServer.close(() => resolve()));
  }
});
