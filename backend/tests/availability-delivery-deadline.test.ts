import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest';
import { createServer, type Socket } from 'node:net';
import { once } from 'node:events';
import * as dns from 'node:dns/promises';
import * as webPush from 'web-push';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { updatePreferences } from '../src/services/preferences.js';
import { sendEmail, deliverNotification } from '../src/services/delivery.js';
import { deliverQueuedPush } from '../src/services/push/queue.js';
import { testVapidConfig, testPushOptIn, storedTestNotice } from './support/push.js';

vi.mock('web-push', () => ({ sendNotification: vi.fn() }));
vi.mock('../src/lib/deadline.js', async (original) => {
  const module = await original<typeof import('../src/lib/deadline.js')>();
  return {
    ...module,
    withOutboundDeadline: <T>(work: (signal: AbortSignal) => Promise<T>) =>
      module.withOutboundDeadline(work, 200),
  };
});

const original = {
  SMTP_HOST: config.SMTP_HOST,
  SMTP_PORT: config.SMTP_PORT,
  SMTP_SECURE: config.SMTP_SECURE,
  SMTP_REQUIRE_TLS: config.SMTP_REQUIRE_TLS,
  SMTP_USER: config.SMTP_USER,
  SMTP_PASS: config.SMTP_PASS,
  SMTP_FROM: config.SMTP_FROM,
  VAPID_PUBLIC_KEY: config.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: config.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: config.VAPID_SUBJECT,
  MOCK_MODE: config.MOCK_MODE,
};
const userId = 'outbound-deadline-user';
beforeAll(async () => {
  await db.city.upsert({
    where: { id: 'tallinn' },
    update: {},
    create: { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
  });
  await db.user.create({
    data: {
      id: userId,
      email: 'outbound-deadline@hommik.test',
      displayName: 'Deadline test',
      passwordHash: 'unusable-test-password',
    },
  });
  await updatePreferences(userId, {
    notifications: { quietHours: { from: '00:00', to: '00:00' } },
  });
});
afterEach(async () => {
  Object.assign(config, original);
  vi.restoreAllMocks();
  await db.pushSubscription.deleteMany({ where: { userId } });
  await db.notification.deleteMany({ where: { userId } });
  await db.pushPreference.deleteMany({ where: { userId } });
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});

it('aborts progressing SMTP attempts at the overall deadline and closes their sockets', async () => {
  const sockets = new Set<Socket>(),
    timers = new Set<ReturnType<typeof setTimeout>>();
  let connections = 0,
    accepted = 0,
    responseDelay = 0;
  const server = createServer((socket) => {
    sockets.add(socket);
    connections++;
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
    const reply = (text: string) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (!socket.destroyed) socket.write(text + '\r\n');
      }, responseDelay);
      timers.add(timer);
    };
    let input = '',
      data = false;
    reply('220 localhost ESMTP');
    socket.on('data', (chunk: Buffer) => {
      input += chunk.toString();
      for (;;) {
        const boundary = input.indexOf('\r\n');
        if (boundary < 0) break;
        const line = input.slice(0, boundary);
        input = input.slice(boundary + 2);
        if (data) {
          if (line === '.') {
            accepted++;
            data = false;
            reply('250 accepted');
          }
        } else if (/^(EHLO|HELO)/.test(line)) reply('250 localhost');
        else if (/^(MAIL|RCPT)/.test(line)) reply('250 OK');
        else if (line === 'DATA') {
          data = true;
          reply('354 continue');
        } else if (line === 'QUIT') reply('221 bye');
        else reply('500 unknown command');
      }
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing SMTP test address');
  Object.assign(config, {
    MOCK_MODE: false,
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: address.port,
    SMTP_SECURE: false,
    SMTP_REQUIRE_TLS: false,
    SMTP_USER: '',
    SMTP_PASS: '',
    SMTP_FROM: 'sender@hommik.test',
  });
  try {
    expect(await sendEmail('receiver@hommik.test', 'Control', 'Local test only')).toBe(true);
    expect(accepted).toBe(1);
    responseDelay = 75;
    expect(await sendEmail('receiver@hommik.test', 'Deadline', 'Local test only')).toBe(false);
    expect(connections).toBe(3);
    expect(accepted).toBe(1);
    await vi.waitFor(() => expect(sockets.size).toBe(0));
  } finally {
    for (const timer of timers) clearTimeout(timer);
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it('bounds a stalled push provider and retains its subscription for later delivery', async () => {
  Object.assign(config, {
    ...testVapidConfig(),
  });
  await testPushOptIn(userId);
  await db.pushSubscription.create({
    data: {
      userId,
      endpoint: 'https://fcm.googleapis.com/fcm/send/outbound-deadline',
      p256dh: 'a'.repeat(87),
      auth: 'b'.repeat(22),
    },
  });
  const send = vi
    .spyOn(webPush, 'sendNotification')
    .mockImplementation(() => new Promise(() => {}));
  await deliverNotification(
    await storedTestNotice(userId, 'Deadline', 'Stored inbox data remains available.'),
  );
  await deliverQueuedPush();
  await deliverQueuedPush(new Date(Date.now() + 180000));
  expect(send).toHaveBeenCalledTimes(2);
  expect(await db.pushSubscription.count({ where: { userId } })).toBe(1);
});
it('includes an unresponsive DNS resolver in the push attempt deadline', async () => {
  Object.assign(config, {
    ...testVapidConfig(),
  });
  await testPushOptIn(userId);
  await db.pushSubscription.deleteMany({ where: { userId } });
  await db.pushSubscription.create({
    data: {
      userId,
      endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/deadline-dns',
      p256dh: 'a'.repeat(87),
      auth: 'b'.repeat(22),
    },
  });
  vi.spyOn(dns, 'lookup').mockImplementation(() => new Promise(() => {}));
  const send = vi.mocked(webPush.sendNotification).mockClear();
  await deliverNotification(await storedTestNotice(userId, 'DNS deadline', 'Stored notification.'));
  await deliverQueuedPush();
  expect(send).not.toHaveBeenCalled();
  expect(await db.pushSubscription.count({ where: { userId } })).toBe(1);
});
