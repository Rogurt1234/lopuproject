import { beforeAll, afterAll, it, expect } from 'vitest';
import { db } from '../src/db/client.js';
import { storyGroups, sameStory, storySignature } from '../src/lib/story-matching.js';
import { clusterStories } from '../src/services/stories.js';
import { synchronizeEvents, eventById } from '../src/services/events.js';
import { config } from '../src/config.js';
import fixture from './fixtures/v10-clusters.json' with { type: 'json' };
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { displayStoryHistory } from '../src/services/device-story-history.js';
const now = new Date(),
  mode = config.MOCK_MODE;
beforeAll(() => {
  config.MOCK_MODE = true;
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: 'v10-cluster-display' } });
  await db.article.deleteMany({ where: { sourceId: { startsWith: 'v10-cluster-' } } });
  await db.newsSource.deleteMany({ where: { id: { startsWith: 'v10-cluster-' } } });
  await db.story.deleteMany({ where: { id: { startsWith: 'v10-bridge-' } } });
  config.MOCK_MODE = mode;
  await db.$disconnect();
});
for (const example of fixture.cases)
  it('collapses captured ' + example.id + ' reports across category and region differences', () => {
    const rows = example.articles.map((a, i) => ({
      id: String(i),
      title: a.title,
      summary: a.summary,
      publishedAt: new Date(a.publishedAt),
    }));
    expect(rows.length).toBeGreaterThan(1);
    expect(storyGroups(rows)).toHaveLength(example.expectedClusters);
  });
it('stems EN/ET case endings and keeps unrelated people, actions and countries separate', () => {
  expect(
    sameStory(
      storySignature('Rodrigo Duterte pleads not guilty at ICC trial'),
      storySignature(
        'Dutertele esitati ICC kohtus süüdistus',
        'Rodrigo Duterte ei tunnistanud end süüdi.',
      ),
    ),
  ).toBe(true);
  expect(
    sameStory(
      storySignature('Donald Trump announces new tariffs on imports'),
      storySignature('Donald Trump wins presidential election'),
    ),
  ).toBe(false);
  expect(
    sameStory(
      storySignature('UN accuses Israel of crimes against humanity in Lebanon'),
      storySignature('Former Syrian general arrested for crimes against humanity in Lebanon'),
    ),
  ).toBe(false);
  const row = {
    id: 'a',
    title: 'Judge delays Nidal Hasan execution',
    summary: '',
    publishedAt: now,
  };
  expect(
    storyGroups([row, { ...row, id: 'b', publishedAt: new Date(+now - 49 * 3600000) }]),
  ).toHaveLength(2);
});
it('merges existing clusters through a new bridge, keeps alias links and is idempotent', async () => {
  const a = 'Duterte ICC trial opens in The Hague',
    b = 'Rodrigo Duterte denies murder allegations at court hearing',
    bridge = 'Rodrigo Duterte ICC trial: leader denies murder at The Hague';
  expect(sameStory(storySignature(a), storySignature(b))).toBe(false);
  for (const id of ['v10-bridge-a', 'v10-bridge-z'])
    await db.story.create({ data: { id, title: id } });
  const add = async (title: string, i: number, storyId: string | null) => {
    const sourceId = 'v10-cluster-' + i;
    await db.newsSource.create({
      data: {
        id: sourceId,
        name: sourceId,
        feedUrl: 'https://example.test/' + i,
        language: 'en',
        active: true,
      },
    });
    await db.article.create({
      data: {
        sourceId,
        guid: sourceId,
        title,
        summary: '',
        url: 'https://example.test/article/' + i,
        publishedAt: now,
        storyId,
        region: i % 2 ? 'ee' : 'world',
        category: i % 2 ? 'politics' : 'world',
        countries: [{ iso2: 'PH', confidence: 0.9 }],
        location: { name: 'Philippines', lat: 12.87, lon: 121.77 },
      },
    });
  };
  await add(a, 0, 'v10-bridge-a');
  await add(a, 1, 'v10-bridge-a');
  await add(b, 2, 'v10-bridge-z');
  await add(b, 3, 'v10-bridge-z');
  await synchronizeEvents({ backfill: true });
  await add(bridge, 4, null);
  const bridgeArticle = await db.article.findFirstOrThrow({ where: { sourceId: 'v10-cluster-4' } });
  await db.device.create({
    data: {
      id: 'v10-cluster-display',
      serialHash: 'v10-cluster-serial',
      serialSuffix: 'TEST',
      tokenHash: 'v10-cluster-token',
      settings: defaultDisplaySettings(),
    },
  });
  const latestShown = new Date(+now - 180000);
  await db.deviceShown.createMany({
    data: [
      { storyKey: 'v10-bridge-a', shownAt: new Date(+now - 3600000) },
      { storyKey: 'v10-bridge-z', shownAt: new Date(+now - 600000) },
      { storyKey: bridgeArticle.id, shownAt: latestShown },
    ].map((row) => ({
      ...row,
      deviceId: 'v10-cluster-display',
      generation: 1,
      outletCount: 4,
      importance: 70,
      isBreaking: false,
    })),
  });
  const first = await clusterStories({ now });
  expect(first!.merged).toBe(1);
  const rows = await db.article.findMany({ where: { sourceId: { startsWith: 'v10-cluster-' } } });
  expect(new Set(rows.map((a) => a.storyId))).toEqual(new Set(['v10-bridge-a']));
  const history = await db.deviceShown.findMany({ where: { deviceId: 'v10-cluster-display' } });
  expect(history).toHaveLength(1);
  expect(history[0]).toMatchObject({ storyKey: 'v10-bridge-a', shownAt: latestShown });
  const lateShown = new Date(+now - 30000);
  await db.deviceShown.createMany({
    data: [
      { storyKey: 'v10-bridge-z', shownAt: new Date(+now - 60000) },
      { storyKey: bridgeArticle.id, shownAt: lateShown },
    ].map((row) => ({
      ...row,
      deviceId: 'v10-cluster-display',
      generation: 1,
      outletCount: 4,
      importance: 70,
      isBreaking: false,
    })),
  });
  const lateHistory = await displayStoryHistory(
    await db.deviceShown.findMany({ where: { deviceId: 'v10-cluster-display' } }),
  );
  expect([...lateHistory.keys()]).toEqual(['v10-bridge-a']);
  expect(lateHistory.get('v10-bridge-a')!.shownAt).toEqual(lateShown);
  await synchronizeEvents({ backfill: true });
  expect((await eventById('v10-bridge-z')).id).toBe('v10-bridge-a');
  expect((await clusterStories({ now }))!.changed).toBe(false);
});
