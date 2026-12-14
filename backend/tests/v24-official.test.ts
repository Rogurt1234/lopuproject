import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, afterEach, beforeEach, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { officialSources } from '../src/services/official-sources/catalogue.js';
import { officialSourceCatalogue, officialStatusCache } from '../src/api/official-source-types.js';
import {
  officialDefinitions,
  VERIFIED_OFFICIAL_FEEDS,
} from '../src/services/official-sources/definitions.js';
import { articleSchema } from '../src/api/article.js';
import { ingestFeed, refreshNews, serializeArticle } from '../src/services/news.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { loadOfficialSourceFixtures } from '../tests/mocks/v24-official.js';
import { adminSources } from '../src/services/admin/sources.js';
import { feedHealth } from '../src/services/feed-health.js';
import fixture from '../tests/mocks/data/v24-official.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  prefix = 'official-' + randomUUID().replaceAll('-', '').slice(0, 20),
  key = 'official-source-status:v24:real',
  ids: [string, string] = [VERIFIED_OFFICIAL_FEEDS[0]!.id, VERIFIED_OFFICIAL_FEEDS[1]!.id],
  flags: string[] = [],
  snapshot = {
    MOCK_MODE: config.MOCK_MODE,
    NODE_ENV: config.NODE_ENV,
    HTTP_RETRIES: config.HTTP_RETRIES,
  };
const get = () => viewerRequest(app).get('/api/v1/reference/official-sources');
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
const xml = () =>
  `<rss version="2.0"><channel><title>Test</title><item><guid>${prefix}</guid><title>Tallinnas avati ohutuskontrolli järel ootesaal</title><link>https://www.valitsus.ee/uudised/${prefix}</link><description>Väljamõeldud testitekst kinnitatud allika märgise ja salvestamise kontrolliks.</description><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
beforeAll(async () => {
  await seed();
});
beforeEach(() => {
  config.MOCK_MODE = false;
  config.HTTP_RETRIES = 0;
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
        { key: { startsWith: 'official-source-status:v24:' } },
        { key: { in: ids.map((id) => 'rss:' + id) } },
      ],
    },
  });
  await db.savedArticle.deleteMany({ where: { article: { sourceId: { in: ids } } } });
  await db.article.deleteMany({
    where: {
      OR: [{ id: fixture.article.id }, { sourceId: { in: ids }, url: { contains: prefix } }],
    },
  });
  await db.feedFetch.deleteMany({ where: { sourceId: { in: ids } } });
  for (const source of VERIFIED_OFFICIAL_FEEDS)
    await db.newsSource.update({
      where: { id: source.id },
      data: { active: true, official: true },
    });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.$disconnect();
});
it('validates every exact mock shape and leaves legacy Article bytes unchanged', () => {
  for (const value of [fixture.catalogue, fixture.stale, fixture.paused])
    officialSourceCatalogue.parse(value);
  articleSchema.parse(fixture.article);
  const { official: _official, ...legacy } = fixture.article,
    parsed = articleSchema.parse(legacy);
  expect(parsed).toEqual(legacy);
  expect(Object.hasOwn(parsed, 'official')).toBe(false);
  expect(JSON.stringify(parsed)).toBe(JSON.stringify(legacy));
  expect(articleSchema.safeParse({ ...legacy, official: false }).success).toBe(false);
});
it('seeds only verified authority feeds with correct publisher country/timezone', async () => {
  expect(VERIFIED_OFFICIAL_FEEDS).toHaveLength(2);
  for (const source of await db.newsSource.findMany({ where: { id: { in: ids } } }))
    expect(source).toMatchObject({
      official: true,
      countryIso2: 'EE',
      timeZone: 'Europe/Tallinn',
      active: true,
    });
  expect(
    officialDefinitions.sources.filter((source) => !source.sourceId).map((source) => source.id),
  ).toEqual(['ppa', 'rescue']);
  expect(
    await db.newsSource.count({ where: { id: { in: ['official-ppa', 'official-rescue'] } } }),
  ).toBe(0);
});
it('returns public verified metadata and explicit unsupported sources without contacting a provider', async () => {
  const fetcher = vi.fn(() => {
    throw new Error('No external call');
  });
  vi.stubGlobal('fetch', fetcher);
  const result = await get().expect(200);
  officialSourceCatalogue.parse(result.body);
  expect(result.body.sources).toHaveLength(4);
  expect(result.body.sources.filter((row: { available: boolean }) => row.available)).toHaveLength(
    2,
  );
  expect(result.body.sources.find((row: { id: string }) => row.id === 'ppa')).toMatchObject({
    available: false,
    reason: 'RSS_NOT_VERIFIED',
    sourceId: null,
    feedUrl: null,
  });
  expect(
    result.body.sources.find((row: { id: string }) => row.id === 'health').verification
      .newestItemAt,
  ).toBe('2026-11-19T09:45:57.000Z');
  expect(fetcher).not.toHaveBeenCalled();
  expect(result.headers['cache-control']).toBe('private, max-age=0, must-revalidate');
  expect(result.headers.vary).toContain('Cookie');
  expect(result.headers.vary).toContain('Authorization');
  expect(result.headers.etag).toBeTruthy();
});
it('adds only true markers to source entries and ordinary Article serialization', async () => {
  const sources = (await viewerRequest(app).get('/api/v1/news/sources').expect(200)).body.sources;
  expect(sources.find((source: { id: string }) => source.id === ids[0]).official).toBe(true);
  expect(
    Object.hasOwn(
      sources.find((source: { id: string }) => source.id === 'err-et'),
      'official',
    ),
  ).toBe(false);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(xml(), { headers: { 'content-type': 'application/rss+xml' } })),
  );
  await ingestFeed(await db.newsSource.findUniqueOrThrow({ where: { id: ids[0] } }));
  const row = await db.article.findFirstOrThrow({
    where: { sourceId: ids[0], url: { contains: prefix } },
    include: { source: true, saved: true },
  });
  expect(serializeArticle(row).official).toBe(true);
  expect(
    Object.hasOwn(
      serializeArticle({ ...row, source: { ...row.source, official: false } }),
      'official',
    ),
  ).toBe(false);
});
it('fetches real-mode RSS after rejecting a fixture cache entry even in the test environment', async () => {
  await db.apiCache.create({
    data: {
      key: 'rss:' + ids[0],
      payload: { count: 4444 },
      fetchedAt: new Date(),
      origin: 'fixture',
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  const fetcher = vi.fn(
    async () => new Response(xml(), { headers: { 'content-type': 'application/rss+xml' } }),
  );
  vi.stubGlobal('fetch', fetcher);
  const result = await ingestFeed(await db.newsSource.findUniqueOrThrow({ where: { id: ids[0] } }));
  expect(result.data.count).toBe(1);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect((await db.apiCache.findUniqueOrThrow({ where: { key: 'rss:' + ids[0] } })).origin).toBe(
    'real',
  );
  expect(
    await db.article.count({
      where: { sourceId: ids[0], origin: 'real', url: { contains: prefix } },
    }),
  ).toBe(1);
});
it('does not use a fixture as stale fallback when a real RSS upstream fails', async () => {
  await db.apiCache.create({
    data: {
      key: 'rss:' + ids[0],
      payload: { count: 4444 },
      fetchedAt: new Date(),
      origin: 'fixture',
      expiresAt: new Date(0),
    },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('upstream unavailable');
    }),
  );
  await expect(
    ingestFeed(await db.newsSource.findUniqueOrThrow({ where: { id: ids[0] } })),
  ).rejects.toMatchObject({ status: 503 });
});
it('uses a matching real stale RSS cache after an upstream failure', async () => {
  const source = await db.newsSource.findUniqueOrThrow({ where: { id: ids[1] } });
  await db.apiCache.create({
    data: {
      key: 'rss:' + source.id,
      payload: { count: 7 },
      fetchedAt: new Date(),
      origin: 'real',
      expiresAt: new Date(0),
    },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('upstream unavailable');
    }),
  );
  expect(await ingestFeed(source)).toMatchObject({ data: { count: 7 }, stale: true });
});
it.each(['data.news', 'integration.official-feeds'])(
  'keeps reference metadata accessible while %s is off',
  async (flag) => {
    await disabled(flag);
    const response = await get().expect(200);
    expect(
      response.body.sources
        .filter((row: { sourceId: string | null }) => row.sourceId)
        .every(
          (row: { available: boolean; reason: string }) =>
            !row.available && row.reason === 'FEATURE_DISABLED',
        ),
    ).toBe(true);
    expect(response.body.sources.find((row: { id: string }) => row.id === 'ppa').reason).toBe(
      'RSS_NOT_VERIFIED',
    );
  },
);
it('pauses direct fetches and skips official refreshes without manufactured failures', async () => {
  await disabled('integration.official-feeds');
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  await expect(
    ingestFeed(await db.newsSource.findUniqueOrThrow({ where: { id: ids[0] } })),
  ).rejects.toMatchObject({ code: 'FEATURE_DISABLED' });
  expect(await refreshNews(ids, true)).toEqual([]);
  expect(fetcher).not.toHaveBeenCalled();
  expect(await db.feedFetch.count({ where: { sourceId: { in: ids } } })).toBe(0);
  const health = await adminSources();
  expect(health.sources.find((row) => row.id === ids[0])).toMatchObject({
    available: false,
    lastError: 'FEATURE_DISABLED',
  });
  const report = await feedHealth();
  expect(report.feeds.find((row) => row.id === ids[0])).toMatchObject({
    active: true,
    lastError: 'FEATURE_DISABLED',
    lagging: false,
  });
});
it('reports inactive, misclassified and failed source states without public raw errors', async () => {
  await db.newsSource.update({ where: { id: ids[0] }, data: { active: false } });
  let result = await officialSources();
  expect(result.sources.find((row) => row.sourceId === ids[0])).toMatchObject({
    available: false,
    reason: 'SOURCE_DISABLED',
  });
  await db.apiCache.deleteMany({ where: { key } });
  await db.newsSource.update({ where: { id: ids[0] }, data: { active: true, official: false } });
  result = await officialSources();
  expect(result.sources.find((row) => row.sourceId === ids[0])!.reason).toBe('NOT_CONFIGURED');
  await db.apiCache.deleteMany({ where: { key } });
  await db.newsSource.update({ where: { id: ids[0] }, data: { official: true } });
  await db.feedFetch.create({
    data: {
      sourceId: ids[0],
      status: 'failed',
      error: 'private diagnostic text',
      finishedAt: new Date(),
    },
  });
  result = await officialSources();
  expect(result.sources.find((row) => row.sourceId === ids[0])!.reason).toBe(
    'UPSTREAM_UNAVAILABLE',
  );
  expect(JSON.stringify(result)).not.toContain('private diagnostic');
});
it('caches status60seconds and returns real stale status after reload failure', async () => {
  await get().expect(200);
  const row = await db.apiCache.findUniqueOrThrow({ where: { key } });
  expect(+row.expiresAt - +row.fetchedAt).toBe(60000);
  await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(0) } });
  vi.spyOn(db.newsSource, 'findMany').mockRejectedValue(new Error('status reload failed'));
  expect((await get().expect(200)).body.stale).toBe(true);
});
it('does not serve status older than24hours after reload failure', async () => {
  await get().expect(200);
  await db.apiCache.update({
    where: { key },
    data: { expiresAt: new Date(0), fetchedAt: new Date(Date.now() - 25 * 3600000) },
  });
  vi.spyOn(db.newsSource, 'findMany').mockRejectedValue(new Error('status reload failed'));
  expect((await get().expect(503)).body.error.code).toBe('OFFICIAL_SOURCES_UNAVAILABLE');
});
it.each(['row', 'payload'])('rejects a wrong-origin %s status cache', async (kind) => {
  await get().expect(200);
  const row = await db.apiCache.findUniqueOrThrow({ where: { key } }),
    payload = officialStatusCache.parse(row.payload);
  await db.apiCache.update({
    where: { key },
    data: kind === 'row' ? { origin: 'fixture' } : { payload: { ...payload, origin: 'fixture' } },
  });
  vi.spyOn(db.newsSource, 'findMany').mockRejectedValue(new Error('status reload failed'));
  await get().expect(503);
});
it('evaluates pause policy outside the shared status cache', async () => {
  await get().expect(200);
  await disabled('integration.official-feeds');
  const result = await get().expect(200);
  expect(
    result.body.sources.find((row: { sourceId: string }) => row.sourceId === ids[0]),
  ).toMatchObject({ available: false, reason: 'FEATURE_DISABLED' });
});
it('validates the empty query and protects the explicit mock loader', async () => {
  await viewerRequest(app).get('/api/v1/reference/official-sources?source=ppa').expect(400);
  await expect(loadOfficialSourceFixtures()).rejects.toThrow('explicit non-production mock mode');
  config.MOCK_MODE = true;
  await loadOfficialSourceFixtures();
  const result = await get().expect(200);
  expect(result.body.sources).toEqual(fixture.catalogue.sources);
  const mockRow = await db.article.findUniqueOrThrow({
    where: { id: fixture.article.id },
    include: { source: true, saved: true },
  });
  expect(serializeArticle(mockRow)).toEqual(fixture.article);
  config.MOCK_MODE = false;
  const real = await officialSources();
  expect(
    real.sources
      .filter((source) => source.sourceId)
      .every((source) => source.lastSuccessfulFetch === null),
  ).toBe(true);
});
