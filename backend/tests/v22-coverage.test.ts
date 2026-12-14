import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, beforeEach, afterEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { storyCoverage } from '../src/services/story-coverage/service.js';
import { coverageResponse, coverageReference } from '../src/api/coverage-types.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { loadCoverageFixtures } from '../tests/mocks/v22-coverage.js';
import * as coverage from '../src/services/story-coverage/service.js';
import coverageFixture from '../tests/mocks/data/v22-coverage.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  prefix = 'cov-' + randomUUID().replaceAll('-', '').slice(0, 20),
  storyId = prefix + '-story',
  otherStory = prefix + '-other',
  aliasId = prefix + '-alias',
  ids = Array.from({ length: 15 }, (_, i) => prefix + '-' + i),
  sourceIds = [0, 1, 2].map((i) => prefix + '-source-' + i),
  flags: string[] = [],
  originalMode = config.MOCK_MODE,
  key = 'coverage:v22:real:' + storyId;
let userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0;
const get = (id = storyId) => viewerRequest(app).get('/api/v1/news/stories/' + id + '/coverage');
const post = (id = deviceId) =>
  viewerRequest(app)
    .post('/api/v1/devices/' + id + '/coverage')
    .set('Origin', 'http://localhost:5173');
const headers = () => ({
  Authorization: 'Bearer ' + token,
  'X-Hommik-Generation': String(generation),
});
async function disabled(flag: string) {
  flags.push(
    (
      await db.featureFlag.create({
        data: {
          key: flag,
          environment: deploymentEnvironment(),
          scopeType: 'global',
          enabled: false,
        },
      })
    ).id,
  );
  invalidateFeatureRules();
}
beforeAll(async () => {
  await seed();
  for (const [i, id] of sourceIds.entries())
    await db.newsSource.create({
      data: {
        id,
        name: 'Coverage source ' + i,
        language: ['et', 'en', 'en'][i]!,
        countryIso2: ['EE', 'JP', 'US'][i]!,
        feedUrl: 'https://example.invalid/' + id,
      },
    });
  await db.story.createMany({
    data: [
      { id: storyId, title: 'Public story' },
      { id: otherStory, title: 'Other story' },
    ],
  });
  await db.storyMerge.create({ data: { id: aliasId, canonicalId: storyId } });
  for (const [i, id] of ids.entries())
    await db.article.create({
      data: {
        id,
        storyId,
        sourceId: sourceIds[i < 12 ? 0 : i < 14 ? 1 : 2]!,
        guid: id,
        url: 'https://example.invalid/' + id,
        title: 'Coverage headline ' + i,
        summary: 'Public RSS summary.',
        publishedAt: new Date(Date.now() - (15 - i) * 60000),
        origin: 'real',
      },
    });
  for (const name of ['owner', 'other']) {
    const user = await db.user.create({
      data: {
        email: prefix + name + '@hommik.test',
        displayName: name,
        passwordHash: 'no-login-test-account',
      },
    });
    if (name === 'owner') userId = user.id;
    else otherId = user.id;
  }
  const d = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = d.deviceId;
  token = d.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
});
beforeEach(() => {
  config.MOCK_MODE = false;
  invalidateFeatureRules();
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  config.MOCK_MODE = originalMode;
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'coverage:v22:' } } });
  await db.storyCuration.deleteMany({ where: { storyId } });
  await db.article.updateMany({ where: { id: { in: ids } }, data: { storyId, origin: 'real' } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await db.article.deleteMany({
    where: { OR: [{ id: { in: ids } }, { storyId: 'fixture-coverage-story' }] },
  });
  await db.story.deleteMany({
    where: { id: { in: [storyId, otherStory, 'fixture-coverage-story'] } },
  });
  await db.newsSource.deleteMany({ where: { id: { in: sourceIds } } });
  await db.$disconnect();
});
it('returns all factual counts, aliases and disjoint regional totals with a bounded fresh cache', async () => {
  const call = vi.spyOn(db.article, 'findMany'),
    first = await get().expect(200);
  coverageResponse.parse(first.body);
  expect(first.body).toMatchObject({ storyId, outletCount: 3, articleCount: 15, stale: false });
  expect(
    first.body.outlets.find((row: { id: string }) => row.id === sourceIds[0]).headlines,
  ).toHaveLength(10);
  expect(first.headers['cache-control']).toBe('private, max-age=0, must-revalidate');
  expect(first.headers.vary).toContain('Cookie');
  expect(first.headers.vary).toContain('Authorization');
  expect(first.headers.etag).toBeTruthy();
  expect((await get(aliasId).expect(200)).body).toEqual(first.body);
  expect(call).toHaveBeenCalledTimes(1);
  const cache = await db.apiCache.findUniqueOrThrow({ where: { key } });
  expect(+cache.expiresAt - +cache.fetchedAt).toBe(60000);
  expect(JSON.stringify(cache.payload)).not.toContain(userId);
});
it('serves real stale data only after a failed reload while visibility can still be checked', async () => {
  await get().expect(200);
  await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(0) } });
  vi.spyOn(db.article, 'findMany').mockRejectedValue(new Error('reload unavailable'));
  expect((await get().expect(200)).body).toMatchObject({ articleCount: 15, stale: true });
});
it('returns a graceful cold/expired failure instead of fixtures', async () => {
  await get().expect(200);
  await db.apiCache.update({
    where: { key },
    data: { expiresAt: new Date(0), fetchedAt: new Date(Date.now() - 8 * 86400000) },
  });
  vi.spyOn(db.article, 'findMany').mockRejectedValue(new Error('reload unavailable'));
  expect((await get().expect(503)).body.error.code).toBe('COVERAGE_UNAVAILABLE');
});
it('checks invisible contributions beyond the first ten headlines even on a fresh cached read', async () => {
  await get().expect(200);
  await db.article.update({ where: { id: ids[11] }, data: { storyId: otherStory } });
  const response = await get().expect(200);
  expect(response.body.articleCount).toBe(14);
});
it('checks every contributing id again after cache publication', async () => {
  const upsert = db.apiCache.upsert.bind(db.apiCache);
  vi.spyOn(db.apiCache, 'upsert').mockImplementationOnce((async (args) => {
    const result = await upsert(args);
    await db.article.update({ where: { id: ids[11] }, data: { storyId: otherStory } });
    return result;
  }) as typeof db.apiCache.upsert);
  expect((await get().expect(503)).body.error.code).toBe('COVERAGE_SOURCES_CHANGED');
});
it.each([false, true])(
  'never serves a hidden story from a cached reply (expired=%s)',
  async (expired) => {
    await get().expect(200);
    if (expired) await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(0) } });
    await db.storyCuration.create({
      data: { storyId, mode: 'hide', expiresAt: new Date(Date.now() + 60000) },
    });
    await get().expect(404);
  },
);
it.each(['data.news', 'data.coverage'])(
  'honours the %s kill switch before fresh and stale reads',
  async (flag) => {
    await get().expect(200);
    await disabled(flag);
    expect((await get().expect(503)).body.error.code).toBe('FEATURE_DISABLED');
    coverageReference.parse(
      (await viewerRequest(app).get('/api/v1/reference/coverage-regions').expect(200)).body,
    );
  },
);
it('applies per-user/device flags without changing public counts or keeping personal state in the cache', async () => {
  await get().expect(200);
  flags.push(
    (
      await db.featureFlag.create({
        data: {
          key: 'data.coverage',
          environment: deploymentEnvironment(),
          scopeType: 'user',
          scopeId: userId,
          enabled: false,
        },
      })
    ).id,
  );
  invalidateFeatureRules();
  await expect(storyCoverage(storyId, { userId })).rejects.toMatchObject({
    code: 'FEATURE_DISABLED',
  });
  expect((await post().set(headers()).send({ storyId }).expect(503)).body.error.code).toBe(
    'FEATURE_DISABLED',
  );
  expect((await get().expect(200)).body.articleCount).toBe(15);
});
it('validates unknown ids, strict inputs, missing credentials and captured generation', async () => {
  await get('missing').expect(404);
  await viewerRequest(app)
    .get('/api/v1/news/stories/' + storyId + '/coverage?extra=1')
    .expect(400);
  await viewerRequest(app).get('/api/v1/reference/coverage-regions?extra=1').expect(400);
  await post().set('X-Hommik-Generation', String(generation)).send({ storyId }).expect(401);
  await post()
    .set('Authorization', 'Bearer ' + token)
    .send({ storyId })
    .expect(400);
  await post().set(headers()).send({ storyId, text: 'private' }).expect(400);
  await post('foreign').set(headers()).send({ storyId }).expect(403);
  await post()
    .set({ ...headers(), 'X-Hommik-Generation': String(generation + 1) })
    .send({ storyId })
    .expect(409);
  const response = await post().set(headers()).send({ storyId }).expect(200);
  coverageResponse.parse(
    Object.fromEntries(Object.entries(response.body).filter(([key]) => key !== 'generation')),
  );
  expect(response.body.generation).toBe(generation);
});
it.each([false, true])(
  'fences transfers during either a success or failure (failure=%s)',
  async (fail) => {
    const original = coverage.storyCoverage;
    vi.spyOn(coverage, 'storyCoverage').mockImplementationOnce(async (...args) => {
      await unpairDevice(deviceId, userId);
      await pairDevice((await pairingCode(deviceId)).code, otherId);
      if (fail) throw new Error('late old owner failure');
      return original(...args);
    });
    try {
      expect((await post().set(headers()).send({ storyId }).expect(409)).body.error.code).toBe(
        'OWNERSHIP_CHANGED',
      );
    } finally {
      await unpairDevice(deviceId, otherId);
      await pairDevice((await pairingCode(deviceId)).code, userId);
      generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
    }
  },
);
it('never imports or serves fixtures in real mode, including incorrectly labelled cached payloads', async () => {
  await expect(loadCoverageFixtures()).rejects.toThrow('explicit non-production mock mode');
  config.MOCK_MODE = true;
  await loadCoverageFixtures();
  await db.article.updateMany({
    where: {
      id: {
        in: coverageFixture.coverage.outlets.flatMap((outlet) =>
          outlet.headlines.map((row) => row.articleId),
        ),
      },
    },
    data: { storyId: otherStory },
  });
  await db.storyMerge.create({ data: { id: 'fixture-coverage-story', canonicalId: otherStory } });
  await loadCoverageFixtures();
  const sample = await storyCoverage('fixture-coverage-story');
  expect(sample.articleCount).toBe(4);
  config.MOCK_MODE = false;
  await get('fixture-coverage-story').expect(404);
  await get().expect(200);
  const cache = await db.apiCache.findUniqueOrThrow({ where: { key } });
  await db.apiCache.update({ where: { key }, data: { origin: 'fixture' } });
  const reload = vi
    .spyOn(db.article, 'findMany')
    .mockRejectedValue(new Error('real source unavailable'));
  await get().expect(503);
  reload.mockRestore();
  await db.apiCache.update({
    where: { key },
    data: { origin: 'real', payload: { ...(cache.payload as object), origin: 'fixture' } },
  });
  vi.spyOn(db.article, 'findMany').mockRejectedValue(new Error('real source unavailable'));
  await get().expect(503);
});
