import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import fixture from './fixtures/news-ranking.json' with { type: 'json' };
import topicFlood from './fixtures/news-topic-flood.json' with { type: 'json' };
import {
  rankArticles,
  rankingScore,
  matchesSuppression,
  outletId,
  rankingFingerprint,
  type RankArticle,
} from '../src/services/news-ranking.js';
import { assertDatabaseMode } from '../src/services/runtime.js';
import { cached, writeCache } from '../src/services/cache.js';
import { feedHealth, logFeedHealth } from '../src/services/feed-health.js';
import { ingestFeed, getNews } from '../src/services/news.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';

const viewerRequest = authenticatedRequests();

const now = Date.parse('2026-11-29T12:00:00Z');
const examples: RankArticle[] = fixture.flatMap((item, index) =>
  item.sources.map((sourceId) => ({
    id: `rank-${index}-${sourceId}`,
    sourceId,
    title: item.title,
    summary: '',
    publishedAt: new Date(now - item.ageHours * 3600000),
    category: item.category,
    topic: item.topic,
    storyId: item.cluster ?? null,
  })),
);
it('returns the same leading stories when ranking is bounded for a small preview', () => {
  const complete = rankArticles(examples, [], { now });
  expect(complete.length).toBeGreaterThan(5);
  expect(rankArticles(examples, [], { now, limit: 5 })).toEqual(complete.slice(0, 5));
});
const row = (id: string, sourceId = 'err-et', category = 'world'): RankArticle => ({
  id,
  sourceId,
  category,
  title: id,
  summary: '',
  publishedAt: new Date(now),
  topic: category,
  storyId: null,
});
const app = createApp(),
  member = request.agent(app).set('Origin', 'http://localhost:5173'),
  other = request.agent(app).set('Origin', 'http://localhost:5173');
beforeAll(async () => {
  await seed();
  await loadFixtures();
  for (const [agent, email] of [
    [member, 'ranking-member@hommik.test'],
    [other, 'ranking-other@hommik.test'],
  ] as const)
    await agent
      .post('/api/v1/auth/register')
      .send({ email, password: 'a-private-test-password', displayName: 'Reader' })
      .expect(201);
}, 60000);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await db.$disconnect();
});

describe('ranked news fixture regressions', () => {
  it('collapses paraphrased event headlines across fragmented clusters without hiding other events', () => {
    const reports = [
      {
        ...row('paraphrase-a', 'err-et', 'politics'),
        title: 'Minister Kask plays down prospect of forming unity government with Tamm',
        storyId: 'fragment-a',
      },
      {
        ...row('paraphrase-b', 'bbc', 'politics'),
        title: 'Estonian ministers Tamm and Kask meet to discuss forming unity government',
        storyId: 'fragment-b',
      },
      {
        ...row('different-event', 'delfi', 'politics'),
        title: 'Minister Kask announces railway funding after election',
        storyId: 'railway',
      },
    ];
    const ranked = rankArticles(reports, [], { now });
    expect(ranked.filter((item) => item.id.startsWith('paraphrase'))).toHaveLength(1);
    expect(ranked.some((item) => item.id === 'different-event')).toBe(true);
    expect(
      rankingScore(
        { ...row('shopping'), title: 'I bought a new television for the holidays' },
        1,
        now,
      ),
    ).toBeLessThan(rankingScore(row('news'), 1, now));
  });
  it('prioritizes independent outlet coverage, collapses duplicates and stops a topic flood', () => {
    const flood = topicFlood.map((title, i) => ({
      ...row(`flood-${i}`, ['err-et', 'bbc', 'delfi', 'postimees'][i % 4]!, 'politics'),
      title,
      topic: 'estonia',
    }));
    const ranked = rankArticles([...examples, ...flood], [], { now });
    expect(ranked[0]!.storyId).toBe('energy');
    const top = ranked.slice(0, 10);
    expect(top).toHaveLength(10);
    expect(top.filter((item) => item.storyId === 'energy')).toHaveLength(1);
    for (const category of new Set(top.map((item) => item.category)))
      expect(top.filter((item) => item.category === category).length).toBeLessThanOrEqual(2);
    expect(top.filter((item) => item.topic === 'estonia').length).toBeLessThanOrEqual(2);
    expect(new Set(top.map((item) => item.title)).size).toBe(10);
    expect(top.some((item) => /sponsored|press release|yesterday/i.test(item.title))).toBe(false);
    for (const source of new Set(ranked.map((item) => item.sourceId)))
      expect(
        ranked.slice(0, 20).filter((item) => item.sourceId === source).length,
      ).toBeLessThanOrEqual(3);
    for (let i = 2; i < ranked.length; i++)
      expect(
        [ranked[i - 2]!, ranked[i - 1]!, ranked[i]!].every(
          (item) => item.sourceId === ranked[i]!.sourceId,
        ),
      ).toBe(false);
  });
  it('uses six-hour decay and does not count multiple feeds of one outlet twice', () => {
    const recent = row('recent');
    expect(
      rankingScore({ ...recent, publishedAt: new Date(now - 6 * 3600000) }, 1, now),
    ).toBeCloseTo(rankingScore(recent, 1, now) / 2);
    expect(outletId('err-en')).toBe(outletId('err-et'));
    expect(outletId('bbc-business')).toBe(outletId('bbc'));
    expect(outletId('delfi')).toBe('delfi');
    const twins = [
        { ...row('twins', 'err-et'), storyId: 'twins' },
        { ...row('twins-copy', 'err-en'), storyId: 'twins' },
      ],
      independent = [
        { ...row('independent', 'bbc'), storyId: 'independent' },
        { ...row('independent-copy', 'delfi'), storyId: 'independent' },
      ];
    expect(rankArticles([...twins, ...independent], [], { now })[0]!.storyId).toBe('independent');
    expect(
      rankingScore(
        { ...recent, reEmittedAt: new Date(now), publishedAt: new Date(now - 48 * 3600000) },
        1,
        now,
      ),
    ).toBeLessThan(rankingScore({ ...recent, publishedAt: new Date(now - 48 * 3600000) }, 1, now));
    expect(rankingScore({ ...recent, publishedAt: new Date(now + 3600000) }, 1, now)).toBeLessThan(
      rankingScore(recent, 1, now),
    );
  });
  it('collapses normalized titles, near copies and canonical URLs even without clusters', () => {
    const originals = [
      {
        ...row('one'),
        title: 'Major energy policy decision announced by parliament today',
        normalizedUrl: 'https://test.invalid/one',
      },
      {
        ...row('two', 'bbc'),
        title: 'Major energy policy decision announced by parliament today!',
        normalizedUrl: 'https://test.invalid/two',
      },
      {
        ...row('three', 'delfi'),
        title: 'A different title',
        normalizedUrl: 'https://test.invalid/one',
      },
    ];
    expect(rankArticles(originals.slice(0, 2), [], { now })).toHaveLength(1);
    expect(rankArticles([originals[0]!, originals[2]!], [], { now })).toHaveLength(1);
    expect(rankArticles([], [], { now })).toEqual([]);
    expect(
      rankArticles(
        Array.from({ length: 5 }, (_, i) => row(`report ${i}`, `source${i}`)),
        [],
        { now, explicitTopic: true },
      ),
    ).toHaveLength(5);
  });
  it('applies case-insensitive keyword, source and category hides and stable fingerprints', () => {
    expect(
      matchesSuppression({ ...row('energy'), title: 'EESTI energy policy' }, [
        { kind: 'keyword', value: 'eesti' },
      ]),
    ).toBe(true);
    expect(
      rankArticles(
        examples,
        [
          { kind: 'source', value: 'err-et' },
          { kind: 'category', value: 'politics' },
          { kind: 'keyword', value: 'SUMMIT' },
        ],
        { now },
      ).every(
        (item) =>
          item.sourceId !== 'err-et' &&
          item.category !== 'politics' &&
          !item.title.includes('summit'),
      ),
    ).toBe(true);
    expect(
      rankingFingerprint({}, 'u', [
        { kind: 'source', value: 'b' },
        { kind: 'source', value: 'a' },
      ]),
    ).toBe(
      rankingFingerprint({}, 'u', [
        { kind: 'source', value: 'a' },
        { kind: 'source', value: 'b' },
      ]),
    );
    expect(rankingFingerprint({})).not.toBe(rankingFingerprint({}, 'u'));
  });
});

describe('real mode provenance and feed evidence', () => {
  it('flags newly fetched articles that could not be stored', async () => {
    const source = await db.newsSource.create({
      data: {
        id: 'write-failure-feed',
        name: 'Write failure',
        feedUrl: 'https://write-failure.invalid/rss',
        language: 'en',
        region: 'world',
        category: 'science',
      },
    });
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(
            `<rss version="2.0"><channel><title>Science</title><item><guid>new</guid><title>Researchers discover an unfamiliar mineral</title><link>https://write-failure.invalid/new</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`,
          ),
        ),
    );
    const transaction = vi
      .spyOn(db, '$transaction')
      .mockRejectedValueOnce(new Error('Storage is locked'));
    try {
      await expect(ingestFeed(source)).rejects.toMatchObject({ status: 503 });
      const entry = (await feedHealth()).feeds.find((feed) => feed.id === source.id)!;
      expect(entry.lagging).toBe(true);
      expect(entry.lastError).toContain('Storage is locked');
    } finally {
      transaction.mockRestore();
      await db.newsSource.update({ where: { id: source.id }, data: { active: false } });
    }
  });
  it('stores concurrent feed batches without losing rows to SQLite writer contention', async () => {
    const snapshotSource = 'parallel-snapshot';
    await db.newsSource.create({
      data: {
        id: snapshotSource,
        name: 'Snapshot fixture',
        feedUrl: 'https://parallel.invalid/snapshot',
        language: 'en',
        category: 'science',
      },
    });
    await db.article.createMany({
      data: [
        {
          id: snapshotSource + '-a',
          sourceId: snapshotSource,
          guid: snapshotSource + '-a',
          url: 'https://parallel.invalid/snapshot/a',
          title: 'Health clinic opens new waiting room in Tallinn',
          summary: '',
          publishedAt: new Date(),
          category: 'health',
        },
        {
          id: snapshotSource + '-b',
          sourceId: snapshotSource,
          guid: snapshotSource + '-b',
          url: 'https://parallel.invalid/snapshot/b',
          title: 'Astronomers measure a distant planet using a telescope',
          summary: '',
          publishedAt: new Date(),
          category: 'science',
        },
      ],
    });
    const query = { source: snapshotSource, limit: 1 },
      page = await getNews(query);
    expect(page.nextCursor).toBeTruthy();
    const { snapshotId } = z
        .object({ snapshotId: z.string() })
        .parse(JSON.parse(Buffer.from(page.nextCursor!, 'base64url').toString('utf8'))),
      snapshot = await db.newsRanking.findUniqueOrThrow({ where: { id: snapshotId } });
    const sources = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        db.newsSource.create({
          data: {
            id: `parallel-${index}`,
            name: `Parallel ${index}`,
            feedUrl: `https://parallel.invalid/${index}`,
            language: 'en',
            region: 'world',
            category: 'science',
          },
        }),
      ),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockImplementation(async (input) => {
        const sourceIndex = new URL(String(input)).pathname.slice(1);
        return new Response(
          `<rss version="2.0"><channel><title>Parallel</title>${Array.from({ length: 20 }, (_, index) => `<item><guid>${sourceIndex}-${index}</guid><title>Research ${index.toString(36).padStart(2, '0').repeat(12)} outlet ${sourceIndex}</title><link>https://parallel.invalid/${sourceIndex}/${index}</link><pubDate>${new Date().toUTCString()}</pubDate></item>`).join('')}</channel></rss>`,
        );
      }),
    );
    try {
      const results = await Promise.all(sources.map(ingestFeed));
      expect(results.every((result) => !result.stale)).toBe(true);
      expect(
        await db.article.count({ where: { sourceId: { in: sources.map((source) => source.id) } } }),
      ).toBe(120);
      expect(
        await db.feedFetch.count({
          where: { sourceId: { in: sources.map((source) => source.id) }, status: 'failed' },
        }),
      ).toBe(0);
      expect(
        (await db.newsRanking.findUniqueOrThrow({ where: { id: snapshotId } })).expiresAt,
      ).toEqual(snapshot.expiresAt);
      await expect(getNews({ ...query, cursor: page.nextCursor! })).rejects.toMatchObject({
        code: 'CURSOR_EXPIRED',
      });
    } finally {
      await db.article.deleteMany({ where: { sourceId: snapshotSource } });
      await db.newsSource.delete({ where: { id: snapshotSource } });
      await db.newsSource.updateMany({
        where: { id: { in: sources.map((source) => source.id) } },
        data: { active: false },
      });
    }
  });
  it('refuses to start the live API against a database containing test data', async () => {
    await expect(assertDatabaseMode()).rejects.toThrow('fixture-backed');
  });
  it('never returns fixture cache data in real mode, but retains real stale data on upstream failure', async () => {
    const environment = config.NODE_ENV,
      mode = config.MOCK_MODE;
    try {
      config.NODE_ENV = 'production';
      config.MOCK_MODE = false;
      await writeCache('audit:fixture-denied', { value: 'fixture' }, 60000, 'fixture');
      await expect(
        cached('audit:fixture-denied', 100, z.object({ value: z.string() }).parse, async () => {
          throw new Error('offline');
        }),
      ).rejects.toMatchObject({ status: 503 });
      await writeCache('audit:real-stale', { value: 'actual provider response' }, -1);
      const result = await cached(
        'audit:real-stale',
        100,
        z.object({ value: z.string() }).parse,
        async () => {
          throw new Error('offline');
        },
      );
      expect(result.stale).toBe(true);
      expect(result.data.value).toBe('actual provider response');
      await writeCache('audit:fixture-replaced', { value: 'fixture' }, 60000, 'fixture');
      const fresh = await cached(
        'audit:fixture-replaced',
        100,
        z.object({ value: z.string() }).parse,
        async () => ({ value: 'live' }),
      );
      expect(fresh.data.value).toBe('live');
    } finally {
      config.NODE_ENV = environment;
      config.MOCK_MODE = mode;
    }
  });
  it('records successful and failed fetches, real insert counts and immutable publication dates', async () => {
    const source = await db.newsSource.create({
      data: {
        id: 'audit-feed',
        name: 'Audit',
        feedUrl: 'https://audit.invalid/rss',
        language: 'en',
        region: 'world',
        category: 'world',
      },
    });
    const xml = (date: string) =>
      `<rss version="2.0"><channel><title>Audit</title><item><guid>stable-guid</guid><title>University discovers a rare species</title><link>https://audit.invalid/species</link><pubDate>${date}</pubDate><description>Science research</description></item></channel></rss>`;
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response(xml('Sat, 28 Nov 2026 08:00:00 GMT')))
        .mockResolvedValueOnce(new Response(xml('Sun, 29 Nov 2026 12:00:00 GMT')))
        .mockResolvedValue(
          new Response('<rss version="2.0"><channel><title>Empty</title></channel></rss>'),
        ),
    );
    await ingestFeed(source);
    const original = await db.article.findFirstOrThrow({ where: { sourceId: source.id } });
    await db.apiCache.deleteMany({ where: { key: 'rss:audit-feed' } });
    await ingestFeed(source);
    const changed = await db.article.findUniqueOrThrow({ where: { id: original.id } });
    expect(changed.publishedAt).toEqual(original.publishedAt);
    expect(changed.firstSeenAt).toEqual(original.firstSeenAt);
    expect(changed.reEmittedAt).not.toBeNull();
    expect((await feedHealth()).feeds.find((feed) => feed.id === source.id)!.lagging).toBe(false);
    await db.apiCache.deleteMany({ where: { key: 'rss:audit-feed' } });
    await expect(ingestFeed(source)).rejects.toMatchObject({ status: 503 });
    const history = await db.feedFetch.findMany({
      where: { sourceId: source.id },
      orderBy: { startedAt: 'asc' },
    });
    expect(history.map((item) => item.createdCount)).toEqual([1, 0, 0]);
    expect(history.map((item) => item.status)).toEqual(['success', 'success', 'failed']);
    const health = await feedHealth(),
      entry = health.feeds.find((item) => item.id === source.id)!;
    expect(entry.newArticles24h).toBe(1);
    expect(entry.lastSuccessAt).not.toBeNull();
    expect(entry.lastError).toContain('no valid articles');
    expect(health.stale).toBe(true);
    await logFeedHealth();
    await db.newsSource.update({ where: { id: source.id }, data: { active: false } });
  });
});

describe('ranking pagination and per-user show less API', () => {
  it('continues latest pagination when a whole scan batch is hidden by a keyword', async () => {
    const user = await db.user.create({
      data: {
        email: 'scan-reader@hommik.test',
        passwordHash: 'test-only-unused-hash',
        displayName: 'Scan reader',
      },
    });
    await db.newsFilter.create({ data: { userId: user.id, kind: 'keyword', value: 'hide me' } });
    await db.article.createMany({
      data: Array.from({ length: 2001 }, (_, index) => ({
        id: `scan-${String(index).padStart(4, '0')}`,
        guid: `scan-${index}`,
        url: `https://scan.invalid/${index}`,
        sourceId: 'err-et',
        title: index ? 'Hidden article' : 'Visible article',
        summary: index ? 'hide-me' : '',
        publishedAt: new Date('2030-01-01'),
        category: 'economy',
      })),
    });
    try {
      const first = await getNews({ sort: 'latest', source: 'err-et', limit: 10 }, user.id);
      expect(first.items).toHaveLength(0);
      expect(first.nextCursor).not.toBeNull();
      const second = await getNews(
        { sort: 'latest', source: 'err-et', limit: 10, cursor: first.nextCursor! },
        user.id,
      );
      expect(second.items.some((item) => item.id === 'scan-0000')).toBe(true);
    } finally {
      await db.newsFilter.deleteMany({ where: { userId: user.id } });
      await db.user.delete({ where: { id: user.id } });
      await db.article.deleteMany({ where: { id: { startsWith: 'scan-' } } });
    }
  });
  it('keeps ranked pages stable, disjoint, filter-bound and user-bound', async () => {
    const first = await getNews({ limit: 2 });
    expect(first.nextCursor).not.toBeNull();
    const second = await getNews({ limit: 2, cursor: first.nextCursor! });
    expect(
      second.items.some((item) => first.items.some((previous) => previous.id === item.id)),
    ).toBe(false);
    await expect(
      getNews({ limit: 2, category: 'world', cursor: first.nextCursor! }),
    ).rejects.toMatchObject({ code: 'CURSOR_EXPIRED' });
    const user = await db.user.findUniqueOrThrow({
      where: { email: 'ranking-member@hommik.test' },
    });
    await expect(getNews({ limit: 2, cursor: first.nextCursor! }, user.id)).rejects.toMatchObject({
      code: 'CURSOR_EXPIRED',
    });
    await expect(getNews({ limit: 2, cursor: 'not-a-cursor' })).rejects.toMatchObject({
      code: 'INVALID_CURSOR',
    });
    await db.newsRanking.updateMany({ data: { expiresAt: new Date(0) } });
    await expect(getNews({ limit: 2, cursor: first.nextCursor! })).rejects.toMatchObject({
      code: 'CURSOR_EXPIRED',
    });
    await viewerRequest(app).get('/api/v1/news?sort=bogus').expect(400);
  });
  it('persists and isolates source, category and keyword hides in both sorts', async () => {
    await request(app).get('/api/v1/me/news-filters').expect(401);
    await request(app).get('/api/v1/admin/feeds').expect(401);
    await member.get('/api/v1/admin/feeds').expect(403);
    const created = await member
      .post('/api/v1/me/news-filters')
      .send({ kind: 'source', value: 'ERR-ET' })
      .expect(201);
    const id = created.body.filter.id as string;
    expect(
      (
        await member
          .post('/api/v1/me/news-filters')
          .send({ kind: 'source', value: 'err-et' })
          .expect(201)
      ).body.filter.id,
    ).toBe(id);
    await member
      .post('/api/v1/me/news-filters')
      .send({ kind: 'category', value: 'economy' })
      .expect(201);
    await member
      .post('/api/v1/me/news-filters')
      .send({ kind: 'keyword', value: 'ENERGY' })
      .expect(201);
    expect((await member.get('/api/v1/me/news-filters').expect(200)).body.filters).toHaveLength(3);
    expect((await other.get('/api/v1/me/news-filters').expect(200)).body.filters).toHaveLength(0);
    for (const sort of ['top', 'latest']) {
      const response = await member.get(`/api/v1/news?sort=${sort}&limit=100`).expect(200);
      for (const item of response.body.items as {
        source: string;
        category: string;
        title: string;
      }[]) {
        expect(item.source).not.toBe('err-et');
        expect(item.category).not.toBe('economy');
        expect(item.title.toLowerCase()).not.toContain('energy');
      }
    }
    await other.delete(`/api/v1/me/news-filters/${id}`).expect(204);
    expect((await member.get('/api/v1/me/news-filters')).body.filters).toHaveLength(3);
    await member.delete(`/api/v1/me/news-filters/${id}`).expect(204);
    await member
      .post('/api/v1/me/news-filters')
      .send({ kind: 'source', value: 'not-a-source' })
      .expect(400);
    await member
      .post('/api/v1/me/news-filters')
      .send({ kind: 'category', value: 'nonsense' })
      .expect(400);
    await member
      .post('/api/v1/me/news-filters')
      .send({ kind: 'keyword', value: 'x', extra: true })
      .expect(400);
    const user = await db.user.findUniqueOrThrow({
      where: { email: 'ranking-member@hommik.test' },
    });
    await db.user.update({ where: { id: user.id }, data: { role: 'admin', emailVerified: true } });
    await member.get('/api/v1/admin/feeds').expect(200);
  });
});
