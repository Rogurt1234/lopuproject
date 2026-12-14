import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { featureCatalog } from '../src/services/catalogs.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
const app = createApp(),
  mode = config.MOCK_MODE,
  network = vi.fn<typeof fetch>();
const viewerRequest = authenticatedRequests();
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal('fetch', network.mockRejectedValue(new Error('Samples must be cache only')));
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  config.MOCK_MODE = mode;
  vi.unstubAllGlobals();
  await db.user.deleteMany({ where: { email: 'v10-samples@hommik.test' } });
  await db.$disconnect();
});
it('finds every available public feature sample despite more than 100 newer unrelated caches', async () => {
  await db.apiCache.createMany({
    data: Array.from({ length: 125 }, (_, i) => ({
      key: 'v10-noise:' + i,
      fetchedAt: new Date(),
      payload: { unrelated: true },
      origin: 'fixture',
      expiresAt: new Date(Date.now() + 3600000),
    })),
  });
  const result = await featureCatalog();
  for (const id of [
    'news',
    'weather',
    'electricity',
    'markets',
    'currency',
    'map',
    'baltic',
    'signals',
    'transport',
  ])
    expect(result.features.find((f) => f.id === id)!.sample, id).not.toBeNull();
  expect(result.features.find((f) => f.id === 'digest')!.sample).toBeNull();
  expect(network).not.toHaveBeenCalled();
});
it('returns weather and currency in an enabled onboarding preview and respects disabled features', async () => {
  const response = await viewerRequest(app)
    .post('/api/v1/onboarding/preview')
    .send({ preferences: { features: { enabled: ['weather', 'currency'], hidden: [] } } })
    .expect(200);
  expect(response.body.weather.current.tempC).toBeTypeOf('number');
  expect(response.body.currency.base).toBe('EUR');
  expect(response.body.currency.rates.length).toBeGreaterThan(0);
  expect(response.body.news.items).toEqual([]);
  const disabled = await viewerRequest(app)
    .post('/api/v1/onboarding/preview')
    .send({ preferences: { features: { enabled: ['news'], hidden: [] } } })
    .expect(200);
  expect(disabled.body.currency).toBeNull();
  expect(disabled.body.weather).toBeNull();
  expect(network).not.toHaveBeenCalled();
});
it('bounds preview news reads without saving a ranking or ignoring draft suppressions', async () => {
  const articleRead = vi.spyOn(db.article, 'findMany');
  try {
    const before = await db.newsRanking.count();
    const response = await viewerRequest(app)
      .post('/api/v1/onboarding/preview')
      .send({
        preferences: {
          features: { enabled: ['news'], hidden: [] },
          news: { mutedKeywords: ['taastuvenergia'] },
        },
      })
      .expect(200);
    expect(articleRead.mock.calls.some(([query]) => query?.take === 200)).toBe(true);
    expect(response.body.news.items.length).toBeGreaterThan(0);
    expect(response.body.news.items.length).toBeLessThanOrEqual(5);
    expect(
      response.body.news.items.every(
        (article: { title: string }) => !article.title.includes('taastuvenergia'),
      ),
    ).toBe(true);
    expect(await db.newsRanking.count()).toBe(before);
    expect(network).not.toHaveBeenCalled();
  } finally {
    articleRead.mockRestore();
  }
});
it('uses only the requesting account’s own stored digest as a sample', async () => {
  const user = await db.user.create({
    data: { email: 'v10-samples@hommik.test', displayName: 'Test', passwordHash: 'test-only' },
  });
  await db.digest.create({
    data: {
      userId: user.id,
      date: new Date().toISOString().slice(0, 10),
      content: { fixture: true, title: 'Private sample' },
    },
  });
  expect((await featureCatalog(user.id)).features.find((f) => f.id === 'digest')!.sample).toEqual({
    fixture: true,
    title: 'Private sample',
  });
  expect((await featureCatalog()).features.find((f) => f.id === 'digest')!.sample).toBeNull();
});
