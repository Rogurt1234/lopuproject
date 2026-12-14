import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import {
  defaultDisplaySettings,
  engagementSchema,
  deviceStreamSchemas,
} from '../src/api/device-types.js';
import {
  registerDevice,
  pairingCode,
  pairDevice,
  updateDisplay,
  unpairDevice,
} from '../src/services/devices.js';
import {
  defaultPreferences,
  persistPreferences,
  updatePreferences,
} from '../src/services/preferences.js';
import { deviceFeed } from '../src/services/device-feed.js';
import { deviceFeedRevision, invalidateDeviceFeeds } from '../src/services/device-feed-updates.js';
import { tokenHash } from '../src/services/account-security.js';
import { publishDeviceStream, publishStream, closeStreams } from '../src/services/stream.js';
import fixtures from '../tests/mocks/data/v10-device.json' with { type: 'json' };
const app = createApp(),
  mode = config.MOCK_MODE,
  network = vi.fn<typeof fetch>(),
  realFetch = globalThis.fetch;
const devices: { id: string; token: string; userId: string }[] = [];
let server: Server | undefined;
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal(
    'fetch',
    network.mockRejectedValue(new Error('Display tests use cached data only')),
  );
  await seed();
  await loadFixtures();
  for (let i = 0; i < 2; i++) {
    const user = await db.user.create({
      data: {
        email: `v10-display-${i}@hommik.test`,
        displayName: 'Display test',
        passwordHash: 'test-only',
      },
    });
    await persistPreferences(user.id, await defaultPreferences());
    const registered = await registerDevice(
        'v10-display-serial-' + i,
        defaultDisplaySettings({ widthPx: 1080, heightPx: 1920, diagonalInch: 15.6 }),
      ),
      code = await pairingCode(registered.deviceId);
    await pairDevice(code.code, user.id);
    const device = await db.device.update({
      where: { id: registered.deviceId },
      data: { lastSeenAt: new Date() },
    });
    await updateDisplay(device, {
      scenes: defaultDisplaySettings().scenes.map((scene) => ({
        ...scene,
        enabled: scene.type === 'news' || scene.type === 'calendar',
      })),
    });
    devices.push({ id: device.id, token: registered.deviceToken, userId: user.id });
  }
}, 60000);
afterAll(async () => {
  closeStreams();
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  }
  await db.device.deleteMany({ where: { id: { in: devices.map((d) => d.id) } } });
  await db.user.deleteMany({ where: { id: { in: devices.map((d) => d.userId) } } });
  await db.apiCache.deleteMany({
    where: { key: { in: devices.map((d) => 'device:feed-revision:user:' + d.userId) } },
  });
  config.MOCK_MODE = mode;
  vi.unstubAllGlobals();
  await db.$disconnect();
});
const row = (index = 0) => db.device.findUniqueOrThrow({ where: { id: devices[index]!.id } });
it('validates explicit mock requests and the new typed stream frame', () => {
  expect(engagementSchema.parse(fixtures.engagement).events.map((e) => e.type)).toEqual([
    'show-more',
    'qr.shown',
  ]);
  expect(
    deviceStreamSchemas['device.feed.updated'].safeParse(fixtures.stream['device.feed.updated'])
      .success,
  ).toBe(true);
});
it('keeps the calendar scene available with the news feature disabled', async () => {
  await updatePreferences(devices[0]!.userId, { features: { enabled: ['weather'], hidden: [] } });
  try {
    const feed = await deviceFeed(await row());
    expect(feed.scenes.map(({ type }) => type)).toEqual(['calendar']);
    expect(Date.parse(feed.validUntil) - Date.parse(feed.generatedAt)).toBe(1800000);
    expect(network).not.toHaveBeenCalled();
  } finally {
    await updatePreferences(devices[0]!.userId, { features: { enabled: ['news'], hidden: [] } });
  }
});
it('learns explicit show-more once, records QR display without claiming a scan, and refreshes the plan', async () => {
  const device = await row(),
    feed = await deviceFeed(device),
    scene = feed.scenes.find((s) => s.type === 'news')!;
  expect(scene).toBeDefined();
  const article = await db.article.findUniqueOrThrow({ where: { id: scene.articleIds[0]! } }),
    body = {
      events: fixtures.engagement.events.map((e) => ({
        ...e,
        id: randomUUID(),
        sceneId: scene.id,
        articleId: article.id,
        occurredAt: new Date().toISOString(),
      })),
    };
  const post = () =>
    request(app)
      .post('/api/v1/devices/' + device.id + '/events')
      .set('Authorization', 'Bearer ' + devices[0]!.token)
      .send(body);
  const first = await post().expect(202);
  expect(first.body).toEqual({ accepted: 2, duplicates: 0 });
  const weight = await db.interestWeight.findUniqueOrThrow({
    where: {
      userId_kind_value: { userId: device.ownerId!, kind: 'source', value: article.sourceId },
    },
  });
  expect(weight.weight).toBeCloseTo(2);
  expect(
    await db.shortLink.count({
      where: { deviceId: device.id, articleId: article.id, scannedAt: { not: null } },
    }),
  ).toBe(0);
  expect((await post().expect(202)).body).toEqual({ accepted: 0, duplicates: 2 });
  expect(
    (
      await db.interestWeight.findUniqueOrThrow({
        where: {
          userId_kind_value: { userId: device.ownerId!, kind: 'source', value: article.sourceId },
        },
      })
    ).weight,
  ).toBe(weight.weight);
  expect((await deviceFeed(await row())).planId).not.toBe(feed.planId);
});
it('isolates personal revisions and refuses an in-flight plan saved under an old global revision', async () => {
  const first = await deviceFeed(await row()),
    stored = await db.devicePlan.findUniqueOrThrow({ where: { id: first.planId } }),
    otherRevision = await deviceFeedRevision(devices[1]!.userId);
  await invalidateDeviceFeeds('preferences', devices[0]!.userId);
  expect(await deviceFeedRevision(devices[1]!.userId)).toBe(otherRevision);
  const personal = await deviceFeedRevision(devices[0]!.userId);
  await invalidateDeviceFeeds('news');
  expect(await deviceFeedRevision(devices[0]!.userId)).not.toBe(personal);
  expect(await deviceFeedRevision(devices[1]!.userId)).not.toBe(otherRevision);
  await db.devicePlan.create({
    data: {
      deviceId: stored.deviceId,
      generation: stored.generation,
      cacheKey: stored.cacheKey,
      payload: stored.payload!,
      expiresAt: new Date(Date.now() + 1800000),
    },
  });
  expect((await deviceFeed(await row())).planId).not.toBe(first.planId);
});
it('notifies every page of an active fleet while excluding silent displays', async () => {
  const prefix = 'v10-paged-display-',
    now = new Date();
  try {
    await db.device.createMany({
      data: Array.from({ length: 202 }, (_, i) => ({
        id: prefix + i,
        serialHash: tokenHash(prefix + 'serial-' + i),
        serialSuffix: 'TEST',
        tokenHash: tokenHash(prefix + 'token-' + i),
        ownerId: devices[0]!.userId,
        generation: 1,
        settings: defaultDisplaySettings(),
        lastSeenAt: i === 201 ? new Date(+now - 25 * 3600000) : now,
      })),
    });
    const result = await invalidateDeviceFeeds('engagement', devices[0]!.userId);
    expect(result.notified).toBe(202);
    expect(
      await db.streamMessage.count({
        where: { type: 'device.feed.updated', recipientDeviceId: prefix + 201 },
      }),
    ).toBe(0);
  } finally {
    await db.device.deleteMany({ where: { id: { startsWith: prefix } } });
  }
});
it('replays a feed update only to the same display and ownership generation', async () => {
  server = app.listen(0, '127.0.0.1');
  if (!server.listening) await new Promise<void>((resolve) => server!.once('listening', resolve));
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
    abort = new AbortController();
  const open = (token: string, lastId?: number) =>
    realFetch(base + '/api/v1/stream', {
      headers: {
        authorization: 'Bearer ' + token,
        ...(lastId === undefined ? {} : { 'Last-Event-ID': String(lastId) }),
      },
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(6000)]),
    });
  const readUntil = async (reader: ReadableStreamDefaultReader<Uint8Array>, id: number) => {
    let text = '';
    while (!text.includes(`id: ${id}\n`)) {
      const chunk = await reader.read();
      if (chunk.done) break;
      text += new TextDecoder().decode(chunk.value);
    }
    return text;
  };
  try {
    const own = (await open(devices[0]!.token)).body!.getReader(),
      other = (await open(devices[1]!.token)).body!.getReader();
    await Promise.all([own.read(), other.read()]);
    const device = await row(),
      message = await publishDeviceStream(
        'device.feed.updated',
        {
          deviceId: device.id,
          generation: device.generation,
          reason: 'news',
          updatedAt: new Date().toISOString(),
        },
        device.id,
        device.generation,
      );
    const marker = await publishStream('electricity.published', {
      area: 'ee',
      date: new Date().toISOString().slice(0, 10),
      resolutionMinutes: 15,
      slotCount: 96,
      updatedAt: new Date().toISOString(),
      stale: false,
    });
    const [ownText, otherText] = await Promise.all([
      readUntil(own, marker.id),
      readUntil(other, marker.id),
    ]);
    expect(ownText).toContain('event: device.feed.updated');
    expect(otherText).not.toContain('event: device.feed.updated');
    const replay = (await open(devices[0]!.token, message.id - 1)).body!.getReader();
    expect(await readUntil(replay, message.id)).toContain(
      `id: ${message.id}\nevent: device.feed.updated`,
    );
  } finally {
    abort.abort();
  }
});
it('preserves physical screen dimensions across pairing while resetting owner settings', async () => {
  const device = await row();
  expect((await deviceFeed(device)).displaySettings.screenSize).toEqual({
    widthPx: 1080,
    heightPx: 1920,
    diagonalInch: 15.6,
  });
  await updateDisplay(device, { rotationDegrees: 90, orientation: 'landscape', dayBrightness: 15 });
  await unpairDevice(device.id, device.ownerId!);
  const code = await pairingCode(device.id);
  await pairDevice(code.code, devices[1]!.userId);
  const paired = await row();
  expect(paired.settings).toMatchObject({
    screenSize: { widthPx: 1080, heightPx: 1920, diagonalInch: 15.6 },
    rotationDegrees: 0,
    orientation: 'portrait',
    dayBrightness: 80,
  });
  expect(paired.generation).toBeGreaterThan(device.generation);
  expect(paired.ownerId).toBe(devices[1]!.userId);
});
