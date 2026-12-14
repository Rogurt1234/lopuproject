import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { getNews, precomputeNewsRankings, ingestFeed } from '../src/services/news.js';
import { config } from '../src/config.js';
const mode = config.MOCK_MODE,
  fetchMock = vi.fn<typeof fetch>();
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal('fetch', fetchMock.mockRejectedValue(new Error('Reads must not call upstream')));
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  config.MOCK_MODE = mode;
  await db.$disconnect();
});
it('precomputes and reuses a snapshot without fetching RSS or clustering on reads', async () => {
  await db.newsRanking.deleteMany();
  const result = await precomputeNewsRankings();
  expect(result.combinations).toBeGreaterThan(20);
  const count = await db.newsRanking.count(),
    before = await db.story.count(),
    feedFetches = await db.feedFetch.count();
  const first = await getNews({ sort: 'top', limit: 2 });
  const again = await getNews({ sort: 'top', limit: 2 });
  expect(again.nextCursor).toBe(first.nextCursor);
  const next = await getNews({ sort: 'top', limit: 2, cursor: first.nextCursor! });
  expect(next.items.some((a) => first.items.some((b) => a.id === b.id))).toBe(false);
  await getNews({ sort: 'latest', limit: 2 });
  expect(await db.newsRanking.count()).toBe(count);
  expect(await db.story.count()).toBe(before);
  expect(await db.feedFetch.count()).toBe(feedFetches);
  expect(fetchMock).not.toHaveBeenCalled();
});
it('serves stored data as stale when feed metadata expires', async () => {
  await db.apiCache.updateMany({ where: { key: 'rss:bbc' }, data: { expiresAt: new Date(0) } });
  const data = await getNews({ source: 'bbc', limit: 5 });
  expect(data.items.length).toBeGreaterThan(0);
  expect(data.stale).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
});
it('invalidates old cursors as soon as ingestion stores a new article', async () => {
  const first = await getNews({ limit: 2 });
  const source = await db.newsSource.findUniqueOrThrow({ where: { id: 'bbc' } });
  config.MOCK_MODE = false;
  fetchMock.mockResolvedValue(
    new Response(
      '<rss version="2.0"><channel><title>News</title><item><title>A distinct performance test report</title><link>https://www.bbc.com/news/performance-test</link><pubDate>' +
        new Date().toUTCString() +
        '</pubDate></item></channel></rss>',
    ),
  );
  await ingestFeed(source);
  await expect(getNews({ limit: 2, cursor: first.nextCursor! })).rejects.toMatchObject({
    code: 'CURSOR_EXPIRED',
  });
  const refreshed = await getNews({ limit: 2 });
  expect(refreshed.nextCursor).not.toBe(first.nextCursor);
  config.MOCK_MODE = true;
});
