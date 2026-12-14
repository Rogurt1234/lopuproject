import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, beforeEach, afterEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { readEnvironment } from '../src/env-schema.js';
import { translationEndpoints } from '../src/api/v20-translations.js';
import {
  translationSingle,
  translationBatch,
  translationInput,
} from '../src/api/translation-types.js';
import { translateArticle, translateArticles } from '../src/services/translations/service.js';
import { translationKey, translationPolicy } from '../src/services/translations/policy.js';
import * as provider from '../src/services/translations/provider.js';
import { reserveTranslationSlot, translationCooldown } from '../src/services/translations/rate.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { loadTranslationFixtures } from '../tests/mocks/v20-translations.js';
import fixture from '../tests/mocks/data/v20-translations.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  prefix = 'tr-' + randomUUID(),
  snapshot = {
    MOCK_MODE: config.MOCK_MODE,
    TARTUNLP_ENABLED: config.TARTUNLP_ENABLED,
    TARTUNLP_API_KEY: config.TARTUNLP_API_KEY,
    TRANSLATION_LOCAL_URL: config.TRANSLATION_LOCAL_URL,
    TRANSLATION_SERVICE_TOKEN: config.TRANSLATION_SERVICE_TOKEN,
    TRANSLATION_TIMEOUT_MS: config.TRANSLATION_TIMEOUT_MS,
    HTTP_RETRIES: config.HTTP_RETRIES,
  },
  ids = [prefix + '-en', prefix + '-et', prefix + '-ru', prefix + '-xx'],
  flags: string[] = [];
let userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0;
const post = (path: string) =>
  viewerRequest(app)
    .post('/api/v1' + path)
    .set('Origin', 'http://localhost:5173');
const headers = () => ({
  Authorization: 'Bearer ' + token,
  'X-Hommik-Generation': String(generation),
});
async function disabled(key: string) {
  flags.push(
    (
      await db.featureFlag.create({
        data: {
          key,
          environment: deploymentEnvironment(),
          scopeType: 'global',
          enabled: false,
        },
      })
    ).id,
  );
  invalidateFeatureRules();
}
const model = () =>
  vi
    .spyOn(provider, 'translateTexts')
    .mockImplementation(async (_provider, texts, _source, target) =>
      texts.map((text) => target + ': ' + text),
    );
beforeAll(async () => {
  await seed();
  for (const [i, language] of ['en', 'et', 'ru', 'xx'].entries()) {
    const sourceId = prefix + '-source-' + language;
    await db.newsSource.create({
      data: {
        id: sourceId,
        name: sourceId,
        language,
        feedUrl: 'https://example.invalid/' + sourceId,
      },
    });
    await db.article.create({
      data: {
        id: ids[i]!,
        sourceId,
        guid: ids[i]!,
        url: 'https://example.invalid/' + ids[i],
        title: 'The train arrives in Tallinn.',
        summary: 'The sea is calm.',
        publishedAt: new Date(),
        origin: 'real',
      },
    });
  }
  for (const [i, name] of ['owner', 'other'].entries()) {
    const row = await db.user.create({
      data: {
        email: prefix + name + '@hommik.test',
        displayName: name,
        passwordHash: 'no-login-test-account',
      },
    });
    if (i === 0) userId = row.id;
    else otherId = row.id;
  }
  const d = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = d.deviceId;
  token = d.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
});
beforeEach(() => {
  Object.assign(config, {
    TARTUNLP_ENABLED: true,
    TARTUNLP_API_KEY: '',
    TRANSLATION_LOCAL_URL: '',
    TRANSLATION_SERVICE_TOKEN: '',
    HTTP_RETRIES: 0,
  });
  invalidateFeatureRules();
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.assign(config, snapshot);
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  await db.apiCache.deleteMany({
    where: {
      OR: [
        { key: { startsWith: 'translation:v20:' } },
        { key: { startsWith: 'translation:budget:' } },
      ],
    },
  });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await db.article.deleteMany({ where: { id: { in: [...ids, fixture.single.articleId] } } });
  await db.newsSource.deleteMany({
    where: { OR: [{ id: { startsWith: prefix } }, { id: 'fixture-translation-source' }] },
  });
  await db.$disconnect();
});
it('validates every exact mock shape and rejects arbitrary text, bodies, URLs and duplicate ids', () => {
  for (const sample of [
    fixture.single,
    fixture.english,
    fixture.unavailable,
    fixture.sameLanguage,
    fixture.stale,
    fixture.argos,
  ])
    translationSingle.parse(sample);
  translationBatch.parse(fixture.batch);
  translationEndpoints[2]!.response!.parse(fixture.deviceBatch);
  for (const body of [
    { articleIds: [], language: 'et' },
    { ...fixture.input, language: 'ru' },
    { ...fixture.input, text: 'private' },
    { articleIds: ['a', 'a'], language: 'et' },
    { articleIds: Array.from({ length: 21 }, (_, i) => String(i)), language: 'et' },
  ])
    expect(translationInput.safeParse(body).success).toBe(false);
});
it('translates only stored RSS snippets, retains originals and serves a fresh database cache', async () => {
  const call = model(),
    original = await db.article.findUniqueOrThrow({ where: { id: ids[0] } });
  const r = await viewerRequest(app)
    .get('/api/v1/news/' + ids[0] + '/translation?language=et')
    .expect(200);
  translationSingle.parse(r.body);
  expect(r.body).toMatchObject({
    available: true,
    stale: false,
    original: fixture.single.original,
    translation: { title: 'et: ' + original.title, machineTranslated: true },
  });
  expect(call.mock.calls[0]!.slice(0, 4)).toEqual([
    'tartunlp',
    [original.title, original.summary],
    'en',
    'et',
  ]);
  expect(await db.article.findUniqueOrThrow({ where: { id: ids[0] } })).toEqual(original);
  expect((await translateArticle(ids[0]!, 'et')).translation).toEqual(r.body.translation);
  expect(call).toHaveBeenCalledTimes(1);
});
it('batches by source language, preserving requested order and missing ids', async () => {
  const call = model(),
    result = await post('/news/translations')
      .send({ articleIds: [ids[1], 'missing-article', ids[0]], language: 'et' })
      .expect(200);
  translationBatch.parse(result.body);
  expect(result.body.items.map((row: { articleId: string }) => row.articleId)).toEqual([
    ids[1],
    ids[0],
  ]);
  expect(result.body.notFound).toEqual(['missing-article']);
  expect(call).toHaveBeenCalledTimes(1);
});
it('separates language and content revisions in cache keys', async () => {
  const call = model();
  await translateArticle(ids[0]!, 'et');
  await translateArticle(ids[1]!, 'en');
  const row = await db.article.findUniqueOrThrow({
      where: { id: ids[0]! },
      include: { source: true },
    }),
    policy = await translationPolicy();
  expect(translationKey(row, 'et', policy)).not.toBe(translationKey(row, 'en', policy));
  await db.article.update({ where: { id: ids[0] }, data: { title: 'Updated public headline' } });
  try {
    expect((await translateArticle(ids[0]!, 'et')).translation!.title).toBe(
      'et: Updated public headline',
    );
  } finally {
    await db.article.update({
      where: { id: ids[0] },
      data: { title: fixture.single.original.title },
    });
  }
  expect(call).toHaveBeenCalledTimes(3);
});
it('falls back to matching stale real translations and never fixtures on a cold failure', async () => {
  const call = model();
  await translateArticle(ids[0]!, 'et');
  await db.apiCache.updateMany({
    where: { key: { startsWith: 'translation:v20:' } },
    data: { expiresAt: new Date(0) },
  });
  call.mockRejectedValue(new Error('upstream down'));
  expect(await translateArticle(ids[0]!, 'et')).toMatchObject({
    available: true,
    stale: true,
    translation: { provider: 'tartunlp' },
  });
  expect(await translateArticle(ids[1]!, 'en')).toMatchObject({
    available: false,
    stale: false,
    reason: 'UPSTREAM_UNAVAILABLE',
    translation: null,
  });
});
it.each(['data.translations', 'integration.tartunlp-translation'])(
  'never resurrects a cached translation after %s is disabled',
  async (key) => {
    const call = model();
    await translateArticle(ids[0]!, 'et');
    await disabled(key);
    expect(await translateArticle(ids[0]!, 'et')).toMatchObject({
      available: false,
      translation: null,
      reason: 'FEATURE_DISABLED',
    });
    expect(call).toHaveBeenCalledTimes(1);
  },
);
it('blocks original content as well when news is disabled', async () => {
  await disabled('data.news');
  await viewerRequest(app)
    .get('/api/v1/news/' + ids[0] + '/translation?language=et')
    .expect(503);
});
it('distinguishes unchanged language, unsupported language and absent provider without calls', async () => {
  const call = model();
  config.TARTUNLP_ENABLED = false;
  invalidateFeatureRules();
  expect(await translateArticle(ids[1]!, 'et')).toMatchObject({
    available: true,
    reason: null,
    translation: null,
  });
  expect(await translateArticle(ids[3]!, 'et')).toMatchObject({
    available: false,
    reason: 'UNSUPPORTED_LANGUAGE',
  });
  expect(await translateArticle(ids[0]!, 'et')).toMatchObject({
    available: false,
    reason: 'NOT_CONFIGURED',
  });
  expect(call).not.toHaveBeenCalled();
});
it('uses local models when the hosted service fails and marks missing installed models honestly', async () => {
  config.TRANSLATION_LOCAL_URL = 'http://127.0.0.1:8020';
  config.TRANSLATION_SERVICE_TOKEN = 'x'.repeat(32);
  invalidateFeatureRules();
  const call = model().mockRejectedValueOnce(new Error('host down'));
  expect(await translateArticle(ids[0]!, 'et')).toMatchObject({
    translation: { provider: 'argos' },
  });
  expect(call.mock.calls.map((v) => v[0])).toEqual(['tartunlp', 'argos']);
  call.mockRejectedValue(new provider.TranslationFailure('MODEL_NOT_INSTALLED'));
  expect(await translateArticle(ids[1]!, 'en')).toMatchObject({
    available: false,
    reason: 'MODEL_NOT_INSTALLED',
  });
});
it('rechecks curation before serving a cached original or an in-flight translation', async () => {
  const story = await db.story.create({ data: { title: 'isolated curation test' } });
  await db.article.update({ where: { id: ids[0] }, data: { storyId: story.id } });
  model().mockImplementationOnce(async (_p, texts) => {
    await db.storyCuration.create({
      data: {
        storyId: story.id,
        actorId: userId,
        mode: 'hide',
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    return texts.map((text) => 'et: ' + text);
  });
  try {
    await expect(translateArticle(ids[0]!, 'et')).rejects.toMatchObject({
      code: 'TRANSLATION_ARTICLE_NOT_FOUND',
    });
    await viewerRequest(app)
      .get('/api/v1/news/' + ids[0] + '/translation?language=et')
      .expect(404);
  } finally {
    await db.article.update({ where: { id: ids[0] }, data: { storyId: null } });
    await db.story.delete({ where: { id: story.id } });
  }
});
it('rejects unknown ids, invalid targets, unexpected input and missing device authority', async () => {
  await viewerRequest(app).get('/api/v1/news/missing/translation?language=et').expect(404);
  await viewerRequest(app)
    .get('/api/v1/news/' + ids[0] + '/translation?language=ru')
    .expect(400);
  await post('/news/translations')
    .send({ articleIds: [ids[0]], language: 'et', body: 'private' })
    .expect(400);
  await post('/devices/' + deviceId + '/translations')
    .set('X-Hommik-Generation', String(generation))
    .send(fixture.input)
    .expect(401);
  await post('/devices/' + deviceId + '/translations')
    .set('Authorization', 'Bearer ' + token)
    .send(fixture.input)
    .expect(400);
});
it('fences paired translation responses with the captured generation', async () => {
  model();
  const r = await post('/devices/' + deviceId + '/translations')
    .set(headers())
    .send({ articleIds: [ids[0]], language: 'et' })
    .expect(200);
  translationEndpoints[2]!.response!.parse(r.body);
  expect(r.body.generation).toBe(generation);
  expect(r.headers['cache-control']).toBe('no-store');
  await post('/devices/' + deviceId + '/translations')
    .set({ ...headers(), 'X-Hommik-Generation': String(generation + 1) })
    .send(fixture.input)
    .expect(409);
});
it('rejects a transfer that happens during inference even if the old flag context also fails', async () => {
  model().mockImplementationOnce(async () => {
    await unpairDevice(deviceId, userId);
    await pairDevice((await pairingCode(deviceId)).code, otherId);
    throw new Error('in-flight old context');
  });
  try {
    const r = await post('/devices/' + deviceId + '/translations')
      .set(headers())
      .send({ articleIds: [ids[0]], language: 'et' })
      .expect(409);
    expect(r.body.error.code).toBe('OWNERSHIP_CHANGED');
  } finally {
    await unpairDevice(deviceId, otherId);
    await pairDevice((await pairingCode(deviceId)).code, userId);
    generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
  }
});
it('separates fixture origins and never contacts a provider in mock mode', async () => {
  await expect(loadTranslationFixtures()).rejects.toThrow('explicit non-production mock mode');
  const call = model();
  config.MOCK_MODE = true;
  invalidateFeatureRules();
  await loadTranslationFixtures();
  expect((await translateArticle(fixture.single.articleId, 'et')).translation).toEqual(
    fixture.single.translation,
  );
  expect((await translateArticle(fixture.english.articleId, 'en')).translation).toEqual(
    fixture.english.translation,
  );
  expect((await translateArticles({ articleIds: [ids[0]], language: 'et' })).notFound).toEqual([
    ids[0],
  ]);
  expect(call).not.toHaveBeenCalled();
  config.MOCK_MODE = false;
  invalidateFeatureRules();
  await expect(translateArticle(fixture.single.articleId, 'et')).rejects.toMatchObject({
    code: 'TRANSLATION_ARTICLE_NOT_FOUND',
  });
});
it('validates cached shape, origin and attribution before serving any translation', async () => {
  const row = await db.article.findUniqueOrThrow({
      where: { id: ids[0] },
      include: { source: true },
    }),
    policy = await translationPolicy(),
    key = translationKey(row, 'et', policy);
  const call = model().mockRejectedValue(new Error('offline'));
  for (const [origin, attribution] of [
    ['fixture', fixture.single.translation.attribution],
    ['real', { name: 'unknown', url: 'https://evil.invalid/' }],
  ] as const) {
    const data = {
      origin,
      payload: {
        ...fixture.single.translation,
        attribution,
        generatedAt: new Date().toISOString(),
      },
      fetchedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    };
    await db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
    expect((await translateArticle(ids[0]!, 'et')).translation).toBeNull();
  }
  expect(call).toHaveBeenCalledTimes(2);
});
it('posts bounded arrays to the verified hosted endpoint and observes actual calls only', async () => {
  const fetcher = vi.fn(
    async () =>
      new Response(JSON.stringify({ result: ['Tõlge'] }), {
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  vi.stubGlobal('fetch', fetcher);
  expect(
    await provider.translateTexts('tartunlp', ['public title'], 'en', 'et', Date.now() + 2000),
  ).toEqual(['Tõlge']);
  const [url, options] = fetcher.mock.calls[0] as unknown as [URL, RequestInit];
  expect(String(url)).toBe('https://api.tartunlp.ai/translation/v2');
  expect(JSON.parse(String(options.body))).toEqual({
    text: ['public title'],
    src: 'en',
    tgt: 'et',
    domain: 'general',
    application: 'hommik',
  });
  expect(options.redirect).toBe('manual');
  expect(options.signal).toBeInstanceOf(AbortSignal);
  expect(await db.dataSourceState.findUnique({ where: { id: 'api.tartunlp.ai' } })).toMatchObject({
    available: true,
  });
});
it('respects provider Retry-After across subsequent requests without fake error observations', async () => {
  const fetcher = vi.fn(
    async () => new Response('{}', { status: 429, headers: { 'Retry-After': '60' } }),
  );
  vi.stubGlobal('fetch', fetcher);
  await expect(
    provider.translateTexts('tartunlp', ['public'], 'en', 'et', Date.now() + 2000),
  ).rejects.toMatchObject({ status: 429 });
  const count = await db.sourceQualitySample.count({ where: { sourceId: 'api.tartunlp.ai' } });
  await expect(
    provider.translateTexts('tartunlp', ['public'], 'en', 'et', Date.now() + 2000),
  ).rejects.toMatchObject({ reason: 'UPSTREAM_UNAVAILABLE' });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(await db.sourceQualitySample.count({ where: { sourceId: 'api.tartunlp.ai' } })).toBe(
    count,
  );
});
it('serializes replica budgets and never shortens a cooldown', async () => {
  const started = Date.now();
  await Promise.all([
    reserveTranslationSlot('test', started + 3000),
    reserveTranslationSlot('test', started + 3000),
  ]);
  expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  await translationCooldown('test', '120');
  await translationCooldown('test', '1');
  await expect(reserveTranslationSlot('test', Date.now() + 2000)).rejects.toThrow(
    'TRANSLATION_BUDGET_EXHAUSTED',
  );
});
it('rejects hosted redirects even within the same origin before sending text again', async () => {
  const fetcher = vi.fn(
    async () =>
      new Response(null, {
        status: 302,
        headers: { Location: 'https://api.tartunlp.ai/other' },
      }),
  );
  vi.stubGlobal('fetch', fetcher);
  await expect(
    provider.translateTexts('tartunlp', ['public'], 'en', 'et', Date.now() + 2000),
  ).rejects.toMatchObject({ reason: 'UPSTREAM_UNAVAILABLE' });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('uses the private worker token without exposing it in output and recognizes model absence', async () => {
  config.TRANSLATION_LOCAL_URL = 'http://127.0.0.1:8020';
  config.TRANSLATION_SERVICE_TOKEN = 'x'.repeat(32);
  invalidateFeatureRules();
  const fetcher = vi.fn(async (_url: URL | RequestInfo, options?: RequestInit) => {
    expect(new Headers(options?.headers).get('Authorization')).toBe(
      'Bearer ' + config.TRANSLATION_SERVICE_TOKEN,
    );
    expect(JSON.parse(String(options?.body))).toEqual({
      texts: ['public'],
      source: 'en',
      target: 'et',
    });
    return Response.json(
      { error: { code: 'MODEL_NOT_INSTALLED', message: 'No local weights' } },
      { status: 503 },
    );
  });
  vi.stubGlobal('fetch', fetcher);
  await expect(
    provider.translateTexts('argos', ['public'], 'en', 'et', Date.now() + 2000),
  ).rejects.toMatchObject({ reason: 'MODEL_NOT_INSTALLED' });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('disables invalid optional configuration without failing core startup', () => {
  const result = readEnvironment({
    ...process.env,
    TRANSLATION_LOCAL_URL: 'https://user:password@example.com/path',
    TRANSLATION_SERVICE_TOKEN: 'short',
  });
  expect(result.result.success).toBe(true);
  if (!result.result.success) throw result.result.error;
  expect(result.result.data.TRANSLATION_LOCAL_URL).toBe('');
  expect(result.result.data.TRANSLATION_SERVICE_TOKEN).toBe('');
});
