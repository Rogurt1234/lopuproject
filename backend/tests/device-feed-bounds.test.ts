import { randomUUID } from 'node:crypto';
import { setImmediate as immediate } from 'node:timers/promises';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import {
  defaultPreferences,
  getPreferences,
  persistPreferences,
} from '../src/services/preferences.js';
import { registerDevice, pairingCode, pairDevice } from '../src/services/devices.js';
import { deviceFeed } from '../src/services/device-feed.js';
import { getWeather } from '../src/services/weather.js';
import { fetchPublicImage } from '../src/services/device-media.js';
import { deviceFeedSchema } from '../src/api/device-types.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { endpoints } from '../src/api/schemas.js';
import fixture from '../tests/mocks/data/v28-device-feed-bounds.json' with { type: 'json' };
type Weather = Awaited<ReturnType<typeof getWeather>>;
const control = vi.hoisted(() => ({
  newsCount: 0,
  blockWeather: false,
  blockNextWeather: false,
  weatherStarted: null as (() => void) | null,
  weatherWaiters: [] as ((value: Weather) => void)[],
}));
vi.mock('../src/services/device-media.js', async (original) => ({
  ...(await original<typeof import('../src/services/device-media.js')>()),
  fetchPublicImage: vi.fn(() => {
    throw new Error('Image preparation must run in ingestion.');
  }),
}));
vi.mock('../src/services/weather.js', async (original) => {
  const module = await original<typeof import('../src/services/weather.js')>();
  return {
    ...module,
    getWeather: vi.fn((...args: Parameters<typeof module.getWeather>) => {
      if (!control.blockWeather && !control.blockNextWeather) return module.getWeather(...args);
      control.blockNextWeather = false;
      const pending = new Promise<Weather>((resolve) => control.weatherWaiters.push(resolve));
      control.weatherStarted?.();
      return pending;
    }),
  };
});
vi.mock('../src/services/news.js', async (original) => {
  const module = await original<typeof import('../src/services/news.js')>();
  return {
    ...module,
    getNews: vi.fn(async (...args: Parameters<typeof module.getNews>) => {
      const result = await module.getNews(...args);
      control.newsCount = result.items.length;
      return result;
    }),
  };
});
const app = createApp();
const prefix = 'feed-bounds-' + randomUUID();
const initialMock = config.MOCK_MODE;
let userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  preferenceRevision = 0;
let weather: Weather;
const feedEndpoint = endpoints.find(
  (row) => row.method === 'get' && row.path === '/devices/:id/feed',
)!;
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
  for (const suffix of ['', '-other']) {
    const user = await db.user.create({
      data: {
        email: prefix + suffix + '@hommik.test',
        displayName: 'Owned feed tests',
        passwordHash: 'no-login-test-account',
        emailVerified: true,
      },
    });
    await persistPreferences(user.id, await defaultPreferences());
    if (suffix) otherId = user.id;
    else userId = user.id;
  }
  const registration = await registerDevice(prefix);
  deviceId = registration.deviceId;
  token = registration.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  preferenceRevision = (await db.preferences.findUniqueOrThrow({ where: { userId } })).revision;
  weather = await getWeather((await getPreferences(userId)).city, 'et');
}, 60000);
beforeEach(async () => {
  control.blockWeather = control.blockNextWeather = false;
  control.weatherStarted = null;
  control.newsCount = 0;
  vi.mocked(fetchPublicImage).mockClear();
  await db.device.update({ where: { id: deviceId }, data: { ownerId: userId, generation: 1 } });
  await db.preferences.update({ where: { userId }, data: { revision: preferenceRevision } });
  await db.devicePlan.deleteMany({ where: { deviceId } });
  await db.deviceShown.deleteMany({ where: { deviceId } });
  await db.shortLink.deleteMany({ where: { deviceId } });
});
afterEach(async () => {
  control.weatherWaiters.splice(0).forEach((resolve) => resolve(weather));
  vi.restoreAllMocks();
  await immediate();
});
afterAll(async () => {
  config.MOCK_MODE = initialMock;
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId].filter(Boolean) } } });
  await db.$disconnect();
});
it('validates exact native/canonical degraded-feed fixtures', () => {
  deviceFeedSchema.parse(fixture.response);
  canonicalModel(feedEndpoint).schema.parse(fixture.canonicalResponse);
  expect(canonicalModel(feedEndpoint).convert(fixture.response)).toEqual(
    fixture.canonicalResponse.data,
  );
  expect(fixture.response.stale).toBe(true);
  expect(fixture.response.scenes.length).toBeGreaterThan(0);
});
it('uses text-only for unprepared images and returns conditional and delta responses', async () => {
  const path = '/api/v1/devices/' + deviceId + '/feed';
  const read = () =>
    request(app)
      .get(path)
      .set('Authorization', 'Bearer ' + token);
  const response = await read().expect(200);
  const feed = deviceFeedSchema.parse(response.body);
  expect(feed.feedVersion).toBe(feed.planId);
  const news = feed.scenes.filter(({ type }) => type === 'news');
  expect(news.length).toBeGreaterThan(0);
  expect(news.every((scene) => scene.images?.length === 0 && scene.dwellMs! >= 10000)).toBe(true);
  expect(vi.mocked(fetchPublicImage)).not.toHaveBeenCalled();
  expect(response.headers.etag).toBeDefined();
  await read().set('If-None-Match', response.headers.etag!).expect(304);
  const delta = await read().query({ since: feed.feedVersion }).expect(200);
  expect(delta.body.scenes).toEqual([]);
  expect(delta.body.delta).toMatchObject({
    fromVersion: feed.feedVersion,
    removedSceneIds: [],
    sceneOrder: feed.scenes.map(({ id }) => id),
  });
  const unknown = await read().query({ since: randomUUID() }).expect(200);
  expect(unknown.body.delta).toBeUndefined();
});
it('returns remaining real-data-shaped scenes when a weather provider never resolves', async () => {
  control.blockWeather = true;
  try {
    const response = await request(app)
      .get(`/api/v1/devices/${deviceId}/feed`)
      .set('Authorization', 'Bearer ' + token)
      .expect(200);
    const feed = deviceFeedSchema.parse(response.body);
    expect(feed.stale).toBe(true);
    expect(feed.available).toBe(true);
    expect(feed.scenes.some((scene) => scene.type === 'weather')).toBe(false);
    const plan = await db.devicePlan.findUniqueOrThrow({ where: { id: feed.planId } });
    expect(+plan.expiresAt - Date.parse(feed.generatedAt)).toBeLessThanOrEqual(60000);
    control.blockWeather = false;
    control.weatherWaiters.splice(0).forEach((resolve) => resolve(weather));
    await immediate();
    const cached = await request(app)
      .get(`/api/v1/devices/${deviceId}/feed`)
      .set('Authorization', 'Bearer ' + token)
      .expect(200);
    expect(cached.body.planId).toBe(feed.planId);
    expect(cached.body.scenes.some((scene: { type: string }) => scene.type === 'weather')).toBe(
      false,
    );
  } finally {
    control.blockWeather = false;
    control.weatherWaiters.splice(0).forEach((resolve) => resolve(weather));
  }
});
it('refuses a cached plan if ownership changes after it was selected', async () => {
  await deviceFeed(await db.device.findUniqueOrThrow({ where: { id: deviceId } }));
  const find = db.devicePlan.findFirst.bind(db.devicePlan);
  vi.spyOn(db.devicePlan, 'findFirst').mockImplementationOnce(
    (args) =>
      find(args).then(async (plan) => {
        await db.device.update({
          where: { id: deviceId },
          data: { ownerId: otherId, generation: 2 },
        });
        return plan;
      }) as ReturnType<typeof find>,
  );
  const response = await request(app)
    .get(`/api/v1/devices/${deviceId}/feed`)
    .set('Authorization', 'Bearer ' + token)
    .expect(409);
  expect(response.body.error.code).toBe('OWNERSHIP_CHANGED');
  expect(response.body.scenes).toBeUndefined();
});
it('refuses a cached plan if the preference revision changes after selection', async () => {
  await deviceFeed(await db.device.findUniqueOrThrow({ where: { id: deviceId } }));
  const find = db.devicePlan.findFirst.bind(db.devicePlan);
  vi.spyOn(db.devicePlan, 'findFirst').mockImplementationOnce(
    (args) =>
      find(args).then(async (plan) => {
        await db.preferences.update({ where: { userId }, data: { revision: { increment: 1 } } });
        return plan;
      }) as ReturnType<typeof find>,
  );
  const response = await request(app)
    .get(`/api/v1/devices/${deviceId}/feed`)
    .set('Authorization', 'Bearer ' + token)
    .expect(409);
  expect(response.body.error.code).toBe('FEED_CHANGED');
});
it('keeps new-generation builds separate and does not persist old-owner short links', async () => {
  control.blockNextWeather = true;
  const started = new Promise<void>((resolve) => {
    control.weatherStarted = resolve;
  });
  const old = deviceFeed(await db.device.findUniqueOrThrow({ where: { id: deviceId } })).then(
    (value) => ({ value, error: null }),
    (error: unknown) => ({ value: null, error }),
  );
  try {
    await started;
    const device = await db.device.update({
      where: { id: deviceId },
      data: { ownerId: otherId, generation: 2 },
    });
    const current = await deviceFeed(device);
    expect(current.generation).toBe(2);
    control.weatherWaiters.splice(0).forEach((resolve) => resolve(weather));
    expect((await old).error).toMatchObject({ code: 'OWNERSHIP_CHANGED' });
    expect(await db.shortLink.count({ where: { deviceId, generation: 1 } })).toBe(0);
  } finally {
    control.weatherWaiters.splice(0).forEach((resolve) => resolve(weather));
    await old;
  }
});
