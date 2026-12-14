import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { outletId } from '../src/services/news-ranking.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';

const viewer = authenticatedRequests();
const app = createApp();
const mock = config.MOCK_MODE;
const retiredArticle = 'fixture-the-hindu-0';
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await db.article.upsert({
    where: { id: retiredArticle },
    create: {
      id: retiredArticle,
      guid: retiredArticle,
      sourceId: 'the-hindu',
      title: 'The Hindu World: Eesti taastuvenergia tootmine kasvas',
      summary: 'Retired fixture article.',
      url: 'https://example.com/hommik/' + retiredArticle,
      publishedAt: new Date(),
      origin: 'fixture',
    },
    update: {},
  });
  await loadFixtures();
}, 60000);

afterAll(async () => {
  config.MOCK_MODE = mock;
  await db.$disconnect();
});

type Story = {
  id: string;
  title: string;
  outletCount: number;
  articles: { id: string; title: string; source: string; sourceName: string }[];
};

it('replaces retired rows and clusters distinct fixture coverage from relevant publishers', async () => {
  expect(await db.article.findUnique({ where: { id: retiredArticle } })).toBeNull();
  const response = await viewer(app).get('/api/v1/news/stories').expect(200);
  const stories = response.body.stories as Story[];
  const energy = stories.find((story) =>
    story.articles.some((row) => row.id === 'fixture-err-et-0'),
  )!;
  expect(energy).toBeDefined();
  expect(energy.articles.map((row) => row.source).sort()).toEqual(['delfi', 'err-et', 'postimees']);
  expect(energy.articles.every((row) => !row.title.startsWith(row.sourceName + ':'))).toBe(true);
  expect(new Set(energy.articles.map((row) => row.title)).size).toBe(3);
  expect(stories.some((story) => story.title.includes('Kopli'))).toBe(true);
  expect(stories.some((story) => story.title.includes('Valencia'))).toBe(true);
});

it('counts editorial outlets consistently in the story list and digest', async () => {
  const agent = viewer(app);
  const stories = (await agent.get('/api/v1/news/stories').expect(200)).body.stories as Story[];
  const rotterdam = stories.find((story) => story.title.includes('Rotterdam'))!;
  expect(rotterdam).toBeDefined();
  const sources = rotterdam.articles.map((row) => row.source);
  expect(new Set(sources).size).toBe(4);
  expect(rotterdam.outletCount).toBe(new Set(sources.map(outletId)).size);
  expect(rotterdam.outletCount).toBe(3);
  const digest = await agent.get('/api/v1/me/digest/today').expect(200);
  expect(digest.body.content.stories).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: rotterdam.id, outletCount: 3 })]),
  );
});
