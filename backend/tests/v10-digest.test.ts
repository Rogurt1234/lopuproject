import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import type { Device } from '@prisma/client';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { dailyDigest, buildDailyDigests } from '../src/services/digest.js';
import { digestText } from '../src/services/digest-presentation.js';
import { getElectricity } from '../src/services/electricity.js';
import { calendarChanged } from '../src/services/calendars/manage.js';
import * as snapshots from '../src/services/calendars/snapshots.js';
import * as delivery from '../src/services/delivery.js';
import { deliverQueuedNotifications } from '../src/services/notification-email.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import fixture from '../tests/mocks/data/v10-digest.json' with { type: 'json' };
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  original = {
    MOCK_MODE: config.MOCK_MODE,
    SMTP_HOST: config.SMTP_HOST,
    SMTP_FROM: config.SMTP_FROM,
  },
  network = vi.fn<typeof fetch>();
let userId = '',
  device: Device,
  sharedId = '';
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal(
    'fetch',
    network.mockRejectedValue(new Error('Digest tests use explicit fixtures')),
  );
  await seed();
  await loadFixtures();
  const user = await owner
    .post('/api/v1/auth/register')
    .send({
      email: 'v10-digest@hommik.test',
      displayName: 'Digest',
      password: 'Digest-Test!Cedar_River_5294',
    })
    .expect(201);
  userId = user.body.user.id as string;
  device = await db.device.create({
    data: {
      ownerId: userId,
      serialHash: randomUUID(),
      serialSuffix: 'TEST',
      tokenHash: randomUUID(),
      settings: defaultDisplaySettings({ widthPx: 1080, heightPx: 1920, diagonalInch: 15.6 }),
      lastSeenAt: new Date(),
    },
  });
}, 60000);
afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(config, original);
  config.MOCK_MODE = true;
});
afterAll(async () => {
  vi.unstubAllGlobals();
  Object.assign(config, original);
  if (userId) {
    await db.device.deleteMany({ where: { ownerId: userId } });
    await db.user.deleteMany({ where: { id: userId } });
  }
  await db.$disconnect();
});
it('stores one complete personalized digest and uses the same final cheapest window', async () => {
  const first = (await owner.get('/api/v1/me/digest/today').expect(200)).body as Awaited<
    ReturnType<typeof dailyDigest>
  >;
  expect(first.content.schemaVersion).toBe(fixture.schemaVersion);
  expect(first.content.stories.length).toBeGreaterThan(0);
  expect(first.content.stories.length).toBeLessThanOrEqual(5);
  expect(first.content.forecast?.days.length).toBeGreaterThan(0);
  const official = await getElectricity('today', userId);
  expect(first.content.electricity?.avgFinalCentsKwh).toBe(
    official.cheapestWindow?.avgFinalCentsKwh,
  );
  const second = await dailyDigest(userId);
  expect(second.createdAt).toBe(first.createdAt);
  expect(await db.digest.count({ where: { userId } })).toBe(1);
  expect(first.content.text).toContain(first.content.stories[0]!.title);
  const counts = first.content.stories.map((row) => row.outletCount);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
  expect(network).not.toHaveBeenCalled();
});
it('reapplies source and keyword restrictions to stored story leads and narration', async () => {
  const before = await dailyDigest(userId),
    source = before.content.stories[0]!.lead.source;
  await owner
    .put('/api/v1/me/preferences')
    .send({ news: { sources: [source] } })
    .expect(200);
  const selected = await dailyDigest(userId);
  expect(selected.content.stories.length).toBeGreaterThan(0);
  expect(
    selected.content.stories.every((row) =>
      row.articles.every((article) => article.source === source),
    ),
  ).toBe(true);
  const keyword = selected.content.stories[0]!.title.slice(0, 60);
  await owner
    .put('/api/v1/me/preferences')
    .send({ news: { mutedKeywords: [keyword] } })
    .expect(200);
  const muted = await dailyDigest(userId);
  expect(muted.content.stories.some((row) => row.title.includes(keyword))).toBe(false);
  expect(muted.content.text).not.toContain(keyword);
  expect(muted.createdAt).toBe(before.createdAt);
  await owner
    .put('/api/v1/me/preferences')
    .send({
      news: {
        sources: (await db.newsSource.findMany({ where: { active: true } })).map((row) => row.id),
        mutedKeywords: [],
      },
    })
    .expect(200);
});
function calendarMocks() {
  vi.spyOn(snapshots, 'calendarSnapshot').mockImplementation(async (row) => {
    const from = DateTime.now().setZone('Europe/Tallinn').startOf('day').set({ hour: 16 }),
      title = row.id === sharedId ? fixture.sharedTitle : fixture.privateTitle;
    return {
      data: {
        events: [
          {
            uid: row.id,
            externalId: row.id,
            title,
            description: null,
            from: from.toUTC().toISO()!,
            to: from.plus({ hours: 1 }).toUTC().toISO()!,
            dateFrom: null,
            dateTo: null,
            allDay: false,
            location: null,
            url: null,
          },
        ],
        truncated: false,
      },
      updatedAt: new Date().toISOString(),
      stale: false,
    };
  });
}
it('projects only permitted display calendars and regenerates text after sharing is revoked', async () => {
  for (const [name, displayOnDevices] of [
    [fixture.privateTitle, false],
    [fixture.sharedTitle, true],
  ] as const) {
    const row = await db.calendarConnection.create({
      data: {
        userId,
        kind: 'ics',
        name,
        color: '#123456',
        sourceHost: 'calendar.hommik.test',
        secret: 'test-only-not-a-real-credential',
        connected: true,
        displayOnDevices,
        origin: 'fixture',
      },
    });
    if (displayOnDevices) sharedId = row.id;
  }
  calendarMocks();
  await db.digest.deleteMany({ where: { userId } });
  const account = await dailyDigest(userId);
  expect(account.content.text).toContain(fixture.privateTitle);
  expect(account.content.text).toContain(fixture.sharedTitle);
  const stored = await db.digest.findFirstOrThrow({ where: { userId } });
  expect(JSON.stringify(stored.content)).toContain(fixture.privateTitle);
  const display = await dailyDigest(userId, device);
  expect(display.content.text).not.toContain(fixture.privateTitle);
  expect(display.content.text).toContain(fixture.sharedTitle);
  expect(display.content.agenda?.calendars).toHaveLength(1);
  const previous = await db.calendarConnection.findUniqueOrThrow({ where: { id: sharedId } }),
    updated = await db.calendarConnection.update({
      where: { id: sharedId },
      data: { displayOnDevices: false },
    });
  await calendarChanged(updated, previous);
  const revoked = await dailyDigest(userId, device);
  expect(revoked.content.agenda).toBeNull();
  expect(revoked.content.text).not.toContain(fixture.privateTitle);
  expect(revoked.content.text).not.toContain(fixture.sharedTitle);
  expect(
    await db.streamMessage.count({
      where: { type: 'device.feed.updated', recipientDeviceId: device.id },
    }),
  ).toBeGreaterThan(0);
  await expect(dailyDigest('unrelated-user', device)).rejects.toThrow('ownership');
});
it('uses et/en template labels while keeping quoted article and calendar titles intact', async () => {
  calendarMocks();
  const content = (await dailyDigest(userId)).content;
  for (const language of fixture.languages) {
    if (language !== 'et' && language !== 'en') throw new Error('Invalid test language');
    const text = digestText({ ...content, language }, '2026-12-01', 'Europe/Tallinn');
    expect(text).toContain(fixture.narrationLabels[language]);
    expect(text).toContain(fixture.privateTitle);
    if (content.stories[0]) expect(text).toContain(content.stories[0].title);
  }
  await owner.put('/api/v1/me/preferences').send({ language: 'en' }).expect(200);
  const english = await dailyDigest(userId);
  expect(english.content.language).toBe('en');
  expect(english.content.forecast?.language).toBe('en');
  expect(english.content.forecast?.days.some((row) => row.text.includes('forecast'))).toBe(true);
});
it('queues digest email independently of alert email, once per date, and sends readable current-permission text', async () => {
  const send = vi.spyOn(delivery, 'sendEmail').mockResolvedValue(true);
  await db.user.update({ where: { id: userId }, data: { emailVerified: true } });
  await owner
    .put('/api/v1/me/preferences')
    .send({
      notifications: {
        emailEnabled: false,
        quietHours: { from: '00:00', to: '00:00' },
        digest: {
          enabled: true,
          channel: 'email',
          time: DateTime.now().setZone('Europe/Tallinn').toFormat('HH:mm'),
        },
      },
    })
    .expect(200);
  config.MOCK_MODE = false;
  config.SMTP_HOST = 'smtp.hommik.test';
  config.SMTP_FROM = 'test@hommik.test';
  await buildDailyDigests();
  await buildDailyDigests();
  expect(await db.notification.count({ where: { userId, type: 'digest' } })).toBe(1);
  expect(
    await db.notificationDelivery.count({ where: { notification: { userId, type: 'digest' } } }),
  ).toBe(1);
  await deliverQueuedNotifications(new Date(Date.now() + 1000));
  expect(send).toHaveBeenCalledTimes(1);
  const call = send.mock.calls[0]!;
  expect(call[0]).toBe('v10-digest@hommik.test');
  expect(call[1]).toContain('Hommik ·');
  expect(call[2]).toContain('Hommik ·');
  expect(call[2]).not.toContain('schemaVersion');
  expect(call[2]).not.toContain(fixture.privateTitle);
  expect((await db.digest.findFirstOrThrow({ where: { userId } })).emailedAt).not.toBeNull();
});
