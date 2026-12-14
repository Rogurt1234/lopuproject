import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, beforeEach, afterEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { storySummary } from '../src/services/story-summary/service.js';
import * as summary from '../src/services/story-summary/service.js';
import { storySummaryResponse, storySummaryCache } from '../src/api/summary-types.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { loadStorySummaryFixtures } from '../tests/mocks/v23-summary.js';
import fixture from '../tests/mocks/data/v23-summary.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  prefix = 'sum-' + randomUUID().replaceAll('-', '').slice(0, 20),
  storyId = prefix + '-story',
  otherStory = prefix + '-other',
  aliasId = prefix + '-alias',
  ids = Array.from({ length: 15 }, (_, i) => prefix + '-' + i),
  sourceIds = [0, 1, 2].map((i) => prefix + '-source-' + i),
  flags: string[] = [],
  originalMode = config.MOCK_MODE,
  key = 'summary:v23:real:rss-mmr-2:' + storyId;
let userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0;
const get = (id = storyId) => viewerRequest(app).get('/api/v1/news/stories/' + id + '/summary');
const post = (id = deviceId) =>
  viewerRequest(app)
    .post('/api/v1/devices/' + id + '/story-summary')
    .set('Origin', 'http://localhost:5173');
const headers = () => ({
  Authorization: 'Bearer ' + token,
  'X-Hommik-Generation': String(generation),
});
async function disabled(flag: string, scopeId?: string) {
  flags.push(
    (
      await db.featureFlag.create({
        data: {
          key: flag,
          environment: deploymentEnvironment(),
          scopeType: scopeId ? 'user' : 'global',
          scopeId: scopeId ?? '',
          enabled: false,
        },
      })
    ).id,
  );
  invalidateFeatureRules();
}
function failReload() {
  const original = db.article.findMany.bind(db.article);
  return vi
    .spyOn(db.article, 'findMany')
    .mockImplementation(((args) =>
      args?.where?.id
        ? original(args)
        : Promise.reject(new Error('Dataset reload unavailable'))) as typeof db.article.findMany);
}
beforeAll(async () => {
  await seed();
  for (const [i, id] of sourceIds.entries())
    await db.newsSource.create({
      data: {
        id,
        name: 'Summary outlet ' + i,
        language: fixture.articles[i]!.language,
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
        sourceId: sourceIds[i % 3]!,
        guid: id,
        url: 'https://example.invalid/' + id,
        title: fixture.articles[i % 3]!.title,
        summary: fixture.articles[i]?.summary ?? '',
        publishedAt: new Date(Date.now() - (15 - i) * 60000),
        origin: 'real',
      },
    });
  for (const name of ['owner', 'other']) {
    const row = await db.user.create({
      data: {
        email: prefix + name + '@hommik.test',
        displayName: name,
        passwordHash: 'no-login-test-account',
      },
    });
    if (name === 'owner') userId = row.id;
    else otherId = row.id;
  }
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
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
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'summary:v23:' } } });
  await db.storyCuration.deleteMany({ where: { storyId } });
  for (const [i, id] of ids.entries())
    await db.article.update({
      where: { id },
      data: {
        storyId,
        origin: 'real',
        summary: fixture.articles[i]?.summary ?? '',
        title: fixture.articles[i % 3]!.title,
      },
    });
  for (const [i, id] of sourceIds.entries())
    await db.newsSource.update({ where: { id }, data: { name: 'Summary outlet ' + i } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await db.article.deleteMany({
    where: { OR: [{ id: { in: ids } }, { storyId: fixture.summary.storyId }] },
  });
  await db.story.deleteMany({
    where: { id: { in: [storyId, otherStory, fixture.summary.storyId] } },
  });
  await db.newsSource.deleteMany({
    where: { id: { in: [...sourceIds, ...fixture.articles.map((row) => row.sourceId)] } },
  });
  await db.$disconnect();
});
it('returns exact multi-source quotations, alias resolution and a fresh cache without actor state', async () => {
  const calls = vi.spyOn(db.article, 'findMany'),
    response = await get().expect(200);
  storySummaryResponse.parse(response.body);
  expect(response.body).toMatchObject({
    available: true,
    outletCount: 3,
    selectedOutlets: 3,
    stale: false,
  });
  for (const sentence of response.body.sentences) {
    const row = await db.article.findUniqueOrThrow({ where: { id: sentence.articleId } });
    expect(sentence.text).toBe(row.summary.slice(sentence.start, sentence.end));
  }
  expect((await get(aliasId).expect(200)).body).toEqual(response.body);
  expect(calls.mock.calls.filter(([args]) => !args?.where?.id)).toHaveLength(1);
  const cached = await db.apiCache.findUniqueOrThrow({ where: { key } });
  expect(+cached.expiresAt - +cached.fetchedAt).toBe(60000);
  expect(JSON.stringify(cached.payload)).not.toContain(userId);
  expect(response.headers['cache-control']).toBe('private, max-age=0, must-revalidate');
  expect(response.headers.vary).toContain('Cookie');
  expect(response.headers.vary).toContain('Authorization');
  expect(response.headers.etag).toBeTruthy();
});
it('collapses concurrent dataset reloads without sharing private state', async () => {
  const calls = vi.spyOn(db.article, 'findMany');
  const [a, b] = await Promise.all([storySummary(storyId), storySummary(storyId)]);
  expect(a).toEqual(b);
  expect(calls.mock.calls.filter(([args]) => !args?.where?.id)).toHaveLength(1);
});
it('serves matching real stale text only after a reload fails and current hashes still match', async () => {
  const first = (await get().expect(200)).body;
  await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(0) } });
  failReload();
  const response = await get().expect(200);
  expect(response.body).toEqual({ ...first, stale: true });
});
it('returns a graceful cold/expired failure instead of fixture or invented prose', async () => {
  failReload();
  expect((await get().expect(503)).body.error.code).toBe('SUMMARY_UNAVAILABLE');
});
it('will not retain stale text beyond seven days', async () => {
  await get().expect(200);
  await db.apiCache.update({
    where: { key },
    data: { fetchedAt: new Date(Date.now() - 8 * 86400000), expiresAt: new Date(0) },
  });
  failReload();
  await get().expect(503);
});
it('invalidates a fresh quote when its stored source summary changes', async () => {
  const first = (await get().expect(200)).body,
    chosen = first.sentences[0];
  await db.article.update({
    where: { id: chosen.articleId },
    data: { summary: 'The replacement is incomplete' },
  });
  const response = await get().expect(200);
  expect(response.body.available).toBe(true);
  expect(response.body.selectedOutlets).toBe(2);
  expect(response.body.text).not.toContain(chosen.text);
});
it('invalidates a changed latest-headline anchor even when its own snippet was not selected', async () => {
  await get().expect(200);
  await db.article.update({
    where: { id: ids[14] },
    data: { title: 'Tartu council approves housing budget after a disputed election review' },
  });
  const response = await get().expect(200);
  expect(response.body).toMatchObject({
    available: false,
    candidateOutlets: 0,
    reason: 'INSUFFICIENT_SOURCE_TEXT',
    sentences: [],
    text: '',
  });
});
it('never falls back to changed quote text after a failed reload', async () => {
  const first = (await get().expect(200)).body;
  await db.article.update({
    where: { id: first.sentences[0].articleId },
    data: { summary: 'Changed, incomplete source text' },
  });
  failReload();
  expect((await get().expect(503)).body.error.code).toBe('SUMMARY_UNAVAILABLE');
});
it('rechecks source labels and links, not just the selected text', async () => {
  const first = (await get().expect(200)).body,
    selected = first.sentences[0];
  await db.newsSource.update({
    where: { id: selected.sourceId },
    data: { name: 'Updated publisher label' },
  });
  const response = await get().expect(200);
  expect(
    response.body.sentences.find(
      (row: { articleId: string }) => row.articleId === selected.articleId,
    ).sourceName,
  ).toBe('Updated publisher label');
});
it('rejects forged cached prose even when stored source hashes remain correct', async () => {
  await get().expect(200);
  const row = await db.apiCache.findUniqueOrThrow({ where: { key } }),
    cached = storySummaryCache.parse(row.payload);
  const sentence = cached.data.sentences[0]!;
  sentence.text = 'x'.repeat(sentence.text.length - 1) + '.';
  cached.data.text = cached.data.sentences.map((item) => item.text).join(' ');
  await db.apiCache.update({ where: { key }, data: { payload: cached } });
  failReload();
  await get().expect(503);
});
it('rechecks all contributing observations, including articles not selected for display', async () => {
  await get().expect(200);
  await db.article.update({ where: { id: ids[11] }, data: { storyId: otherStory } });
  await get().expect(200);
  const cache = storySummaryCache.parse(
    (await db.apiCache.findUniqueOrThrow({ where: { key } })).payload,
  );
  expect(cache.articleIds).not.toContain(ids[11]);
});
it('fences quote changes that race with cache publication', async () => {
  const upsert = db.apiCache.upsert.bind(db.apiCache);
  vi.spyOn(db.apiCache, 'upsert').mockImplementationOnce((async (args) => {
    const result = await upsert(args);
    await db.article.update({
      where: { id: ids[0] },
      data: { summary: 'Changed during publication' },
    });
    return result;
  }) as typeof db.apiCache.upsert);
  expect((await get().expect(503)).body.error.code).toBe('SUMMARY_SOURCES_CHANGED');
});
it.each([false, true])(
  'rechecks global hiding before a cached response (expired=%s)',
  async (expired) => {
    await get().expect(200);
    if (expired) await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(0) } });
    await db.storyCuration.create({
      data: { storyId, mode: 'hide', expiresAt: new Date(Date.now() + 60000) },
    });
    await get().expect(404);
  },
);
it('fails closed when the database cannot verify current source visibility', async () => {
  await get().expect(200);
  const count = db.article.count.bind(db.article);
  vi.spyOn(db.article, 'count')
    .mockImplementationOnce(count)
    .mockRejectedValue(Object.assign(new Error('Database offline'), { code: 'P1001' }));
  expect((await get().expect(503)).body.error.code).toBe('DATABASE_UNAVAILABLE');
});
it.each(['data.news', 'data.summaries'])(
  'honours the %s kill switch for cached responses',
  async (flag) => {
    await get().expect(200);
    await disabled(flag);
    expect((await get().expect(503)).body.error.code).toBe('FEATURE_DISABLED');
  },
);
it('uses its own feature flag without requiring the separate coverage feature', async () => {
  await disabled('data.coverage');
  expect((await get().expect(200)).body.available).toBe(true);
});
it('applies per-owner/device rules without personalising public cache content', async () => {
  await get().expect(200);
  await disabled('data.summaries', userId);
  await expect(storySummary(storyId, { userId })).rejects.toMatchObject({
    code: 'FEATURE_DISABLED',
  });
  await post().set(headers()).send({ storyId }).expect(503);
  await get().expect(200);
});
it('does not count fixture-origin outlets in a real story', async () => {
  await db.article.updateMany({
    where: { id: { in: ids }, sourceId: sourceIds[2] },
    data: { origin: 'fixture' },
  });
  expect((await get().expect(200)).body).toMatchObject({
    outletCount: 2,
    available: false,
    reason: 'INSUFFICIENT_OUTLETS',
    text: '',
    sentences: [],
  });
});
it('returns an explicit insufficient-source-text state without a synthetic fallback', async () => {
  await db.article.updateMany({ where: { id: { in: [ids[1]!, ids[2]!] } }, data: { summary: '' } });
  expect((await get().expect(200)).body).toMatchObject({
    outletCount: 3,
    candidateOutlets: 1,
    available: false,
    reason: 'INSUFFICIENT_SOURCE_TEXT',
    sentences: [],
    text: '',
  });
});
it.each(['row', 'payload'])(
  'rejects a wrong-origin %s cache entry, even under NODE_ENV=test',
  async (kind) => {
    await get().expect(200);
    const row = await db.apiCache.findUniqueOrThrow({ where: { key } }),
      cached = storySummaryCache.parse(row.payload);
    await db.apiCache.update({
      where: { key },
      data: kind === 'row' ? { origin: 'fixture' } : { payload: { ...cached, origin: 'fixture' } },
    });
    failReload();
    await get().expect(503);
  },
);
it('returns an explicit capacity error without a truncated dataset', async () => {
  const row = await db.article.findUniqueOrThrow({
    where: { id: ids[0] },
    include: { source: true },
  });
  vi.spyOn(db.article, 'findMany').mockResolvedValueOnce(Array(5001).fill(row));
  expect((await get().expect(503)).body.error.code).toBe('SUMMARY_CAPACITY_BOUND');
});
it('validates public inputs, paired authority, strict bodies and captured generation', async () => {
  await get('missing').expect(404);
  await viewerRequest(app)
    .get('/api/v1/news/stories/' + storyId + '/summary?language=et')
    .expect(400);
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
  expect(response.body.generation).toBe(generation);
});
it.each([false, true])(
  'fences a transfer during successful or failed work (failure=%s)',
  async (fail) => {
    const original = summary.storySummary;
    vi.spyOn(summary, 'storySummary').mockImplementationOnce(async (...args) => {
      await unpairDevice(deviceId, userId);
      await pairDevice((await pairingCode(deviceId)).code, otherId);
      if (fail) throw new Error('Late old-owner failure');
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
it('serves the documented fixture only in explicit mock mode with no outbound fetch', async () => {
  await expect(loadStorySummaryFixtures()).rejects.toThrow('explicit non-production mock mode');
  const fetcher = vi.fn(() => {
    throw new Error('No external call is permitted');
  });
  vi.stubGlobal('fetch', fetcher);
  config.MOCK_MODE = true;
  await loadStorySummaryFixtures();
  await db.article.updateMany({
    where: { id: { in: fixture.articles.map((row) => row.id) } },
    data: { storyId: otherStory },
  });
  await db.storyMerge.create({ data: { id: fixture.summary.storyId, canonicalId: otherStory } });
  await loadStorySummaryFixtures();
  const data = await storySummary(fixture.summary.storyId);
  expect(data).toMatchObject({ available: true, outletCount: 3, selectedOutlets: 3 });
  expect(data.sentences).toEqual(fixture.summary.sentences);
  config.MOCK_MODE = false;
  await get(fixture.summary.storyId).expect(404);
  expect(fetcher).not.toHaveBeenCalled();
});
it('localises new safe errors in Estonian and English', async () => {
  const messages = [];
  for (const language of ['et', 'en'])
    messages.push(
      (await get('missing').set('Accept-Language', language).expect(404)).body.error.message,
    );
  expect(new Set(messages).size).toBe(2);
});
