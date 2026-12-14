import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import request from 'supertest';
import { afterEach, expect, test } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { refreshScreenSnapshots } from '../src/services/screen.js';
import { recordSuccessfulFeedFetches } from './helpers/news-feeds.js';
import {
  defaultPreferences,
  persistPreferences,
  updatePreferences,
} from '../src/services/preferences.js';
import { secretToken, tokenHash } from '../src/services/account-security.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { displayImageFile, imageManifestPrefix } from '../src/services/display-images.js';
import { prunePublisherImages, publisherImageBytes } from '../src/services/media-retention.js';
import { readStorageStats, recordStorageSnapshot } from '../src/services/storage-stats.js';

const app = createApp();
const previous = { directory: config.MEDIA_DIR };
afterEach(() => {
  config.MEDIA_DIR = previous.directory;
});

async function account(email: string, role = 'user') {
  const user = await db.user.create({
    data: {
      displayName: 'Mari',
      email,
      passwordHash: 'isolated-test-account',
      role,
      emailVerified: true,
    },
  });
  const token = secretToken();
  await db.session.create({
    data: { id: tokenHash(token), userId: user.id, expiresAt: new Date(Date.now() + 600000) },
  });
  return { user, cookie: 'hommik_session=' + token };
}

test('enforces gzip transfer budgets on populated demo screens, feeds, agenda and remote pages', async () => {
  await seed();
  await loadFixtures();
  await recordSuccessfulFeedFetches();
  const { user, cookie } = await account('budget-demo@example.org');
  const defaults = await defaultPreferences();
  await persistPreferences(user.id, defaults);
  await updatePreferences(user.id, {
    features: {
      enabled: [
        ...new Set([
          ...defaults.features.enabled,
          'markets',
          'map',
          'signals',
          'transport',
          'digest',
        ]),
      ],
    },
    markets: { watchlist: ['TAL1T', 'AAPL'] },
  });
  const token = secretToken();
  const device = await db.device.create({
    data: {
      ownerId: user.id,
      generation: 1,
      serialHash: tokenHash('budget-test-device'),
      serialSuffix: '1234',
      tokenHash: tokenHash(token),
      lastSeenAt: new Date(),
      settings: defaultDisplaySettings(),
    },
  });
  const date = DateTime.now().setZone('Europe/Tallinn').startOf('day');
  const calendar = await db.calendarConnection.create({
    data: {
      userId: user.id,
      kind: 'ics',
      name: 'Pereplaan',
      color: '#4b678c',
      sourceHost: 'calendar.example',
      secret: 'unused-cached-demo-fixture',
      origin: 'fixture',
      connected: true,
      displayOnDevices: true,
    },
  });
  const events = Array.from({ length: 28 }, (_, i) => {
    const from = date.plus({ hours: 8 + i * 4 });
    return {
      uid: randomUUID(),
      externalId: randomUUID(),
      title: 'Pere sündmus ' + (i + 1),
      description: 'Kalendrisse salvestatud demo sündmus.',
      location: 'Tartu',
      url: null,
      allDay: false,
      from: from.toUTC().toISO()!,
      to: from.plus({ minutes: 45 }).toUTC().toISO()!,
      dateFrom: null,
      dateTo: null,
    };
  });
  await db.calendarSnapshot.create({
    data: {
      connectionId: calendar.id,
      from: date.toJSDate(),
      to: date.plus({ days: 7 }).toJSDate(),
      payload: { events, truncated: false },
      expiresAt: new Date(Date.now() + 600000),
    },
  });
  const root = `/api/v1/devices/${device.id}`;
  const qr = await request(app)
    .get(root + '/remote-qr')
    .auth(token, { type: 'bearer' })
    .expect(200);
  const remote = await request(app)
    .get('/api/v1' + new URL(qr.body.url).pathname)
    .expect(200);
  const remoteCookie = (remote.headers['set-cookie'] as unknown as string[])[0]!.split(';')[0]!;
  await request(app)
    .patch('/api/v1/remote/' + device.id + '/profile')
    .set('Cookie', remoteCookie)
    .set('Origin', config.VITE_ORIGIN)
    .send({ theme: 'dark', markets: { heatmaps: { us: false } } })
    .expect(200);
  await db.deviceRemoteShown.createMany({
    data: events.slice(0, 5).map((event) => ({
      deviceId: device.id,
      generation: 1,
      sceneId: event.uid,
      title: event.title,
      phoneUrl: 'https://hommik.example/news/' + event.externalId,
    })),
  });
  await request(app).get('/api/v1/screen?layout=portrait').set('Cookie', cookie).expect(200);
  await refreshScreenSnapshots();
  const responses = await Promise.all([
    request(app)
      .get('/api/v1/screen?layout=portrait')
      .set('Cookie', cookie)
      .set('Accept-Encoding', 'gzip')
      .expect(200),
    request(app)
      .get(root + '/feed')
      .auth(token, { type: 'bearer' })
      .set('Accept-Encoding', 'gzip')
      .expect(200),
    request(app)
      .get('/api/v1/me/agenda?days=7')
      .set('Cookie', cookie)
      .set('Accept-Encoding', 'gzip')
      .expect(200),
    request(app)
      .get('/api/v1/remote/' + device.id)
      .set('Cookie', remoteCookie)
      .set('Accept-Encoding', 'gzip')
      .expect(200),
  ]);
  expect(responses[0]!.body.rotation.length).toBeGreaterThan(0);
  expect(responses[1]!.body.scenes.length).toBeGreaterThan(0);
  expect(responses[1]!.body.cacheBudgetMb).toBe(500);
  expect(responses[1]!.body.displayOptions).toMatchObject({
    theme: 'dark',
    heatmaps: { us: false },
  });
  expect(responses[2]!.body.items).toHaveLength(28);
  expect(responses[3]!.body.nowShowing).toHaveLength(5);
  const labels = ['screen', 'feed', 'agenda', 'remote'];
  const budgets = [80000, 60000, 20000, 40000];
  const metrics = responses.map((response, i) => {
    const bytes = Number(response.headers['content-length']);
    return {
      endpoint: labels[i],
      bytes,
      encoding: response.headers['content-encoding'] ?? 'identity',
      budgetBytes: budgets[i],
    };
  });
  if (process.env.HOMMIK_PAYLOAD_REPORT)
    await writeFile(process.env.HOMMIK_PAYLOAD_REPORT, JSON.stringify(metrics, null, 2) + '\n');
  for (const { endpoint, bytes, budgetBytes } of metrics) {
    expect(bytes, endpoint).toBeGreaterThan(0);
    expect(bytes, endpoint).toBeLessThanOrEqual(budgetBytes!);
  }
}, 60000);

test('removes expired variants, evicts least-recently-used assets and measures weekly storage growth', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'hommik-storage-'));
  config.MEDIA_DIR = directory;
  try {
    const now = new Date();
    const oldest = path.join(directory, 'b'.repeat(64) + '.webp');
    const recent = path.join(directory, 'c'.repeat(64) + '.webp');
    const key = 'a'.repeat(64),
      expired = displayImageFile(key, '720x1280.webp');
    await mkdir(path.dirname(expired), { recursive: true });
    await Promise.all([oldest, recent, expired].map((file) => writeFile(file, Buffer.alloc(60))));
    const older = new Date(+now - 3 * 86400000);
    await utimes(oldest, older, older);
    await db.apiCache.create({
      data: {
        key: imageManifestPrefix + key,
        payload: {},
        fetchedAt: now,
        expiresAt: new Date(+now - 1000),
      },
    });
    expect(await publisherImageBytes()).toBe(180);
    await recordStorageSnapshot(new Date(+now - 8 * 86400000));
    const cleaned = await prunePublisherImages(now, 60);
    expect(cleaned.bytes).toBe(60);
    expect(await publisherImageBytes()).toBe(60);
    expect(await db.apiCache.findUnique({ where: { key: imageManifestPrefix + key } })).toBeNull();
    const measured = await readStorageStats(now);
    expect(measured.weeklyGrowth.imageCacheBytes).toBe(-120);
    expect(measured.postgres.tables.find(({ name }) => name === 'Device')).toBeDefined();
    await request(app).get('/api/v1/admin/stats/storage').expect(401);
    const { cookie } = await account('storage-admin@example.org', 'admin');
    const actual = await request(app)
      .get('/api/v1/admin/stats/storage')
      .set('Cookie', cookie)
      .expect(200);
    expect(actual.body.files.imageCacheBytes).toBe(60);
    expect(actual.body.files.gtfsZipDiskBytes).toBe(0);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
