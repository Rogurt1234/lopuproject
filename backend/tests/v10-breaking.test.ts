import { it, expect, afterAll } from 'vitest';
import { db } from '../src/db/client.js';
import { breakingWinners, isBreakingEvent, synchronizeEvents } from '../src/services/events.js';
const now = Date.now();
afterAll(async () => {
  await db.story.deleteMany({ where: { id: { startsWith: 'v10-breaking-' } } });
  await db.article.deleteMany({ where: { id: { startsWith: 'v10-breaking-' } } });
  await db.newsSource.deleteMany({ where: { id: { startsWith: 'v10-breaking-' } } });
  await db.$disconnect();
});
it('requires all thresholds and excludes old/future first publications', () => {
  expect(isBreakingEvent(79, 20, now - 1000, now)).toBe(false);
  expect(isBreakingEvent(100, 2, now - 1000, now)).toBe(false);
  expect(isBreakingEvent(100, 3, now - 3 * 3600000, now)).toBe(false);
  expect(isBreakingEvent(100, 3, now + 1, now)).toBe(false);
  expect(isBreakingEvent(80, 3, now - 1000, now)).toBe(true);
});
it('caps the entire candidate set at two with stable tie breaking', () => {
  const rows = Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    importance: 100 - i,
    growth: 3,
    startedAt: new Date(now - 1000),
  }));
  expect([...breakingWinners(rows, now)]).toEqual(['0', '1']);
  expect([...breakingWinners([...rows].reverse(), now)]).toEqual(['0', '1']);
});
it('persists at most two globally and never resets an old cluster start', async () => {
  for (let i = 0; i < 5; i++) {
    const id = 'v10-breaking-' + i;
    await db.story.create({ data: { id, title: id } });
    for (let j = 0; j < 4; j++) {
      const sourceId = id + '-' + j;
      await db.newsSource.create({
        data: {
          id: sourceId,
          name: sourceId,
          feedUrl: 'https://example.test/' + sourceId,
          language: 'en',
          countryIso2: ['EE', 'GB', 'US', 'FR'][j],
        },
      });
      await db.article.create({
        data: {
          id: sourceId,
          sourceId,
          guid: sourceId,
          url: 'https://example.test/news/' + sourceId,
          title: 'Missile attack ' + i,
          summary: '',
          publishedAt: new Date(now - (i === 4 ? 4 * 3600000 : 60000)),
          firstSeenAt: new Date(now - 1000),
          storyId: id,
          category: 'conflict',
          primaryCountry: 'UA',
          countries: [{ iso2: 'UA', confidence: 0.9 }],
          location: { name: 'Ukraine', lat: 49, lon: 32 },
        },
      });
    }
  }
  await synchronizeEvents();
  expect(await db.worldEvent.count({ where: { isBreaking: true } })).toBe(2);
  expect(
    (await db.worldEvent.findUniqueOrThrow({ where: { id: 'v10-breaking-4' } })).isBreaking,
  ).toBe(false);
  await db.article.updateMany({
    where: { storyId: 'v10-breaking-4' },
    data: { publishedAt: new Date(now) },
  });
  await synchronizeEvents();
  const old = await db.worldEvent.findUniqueOrThrow({ where: { id: 'v10-breaking-4' } });
  expect(old.startedAt.getTime()).toBe(now - 4 * 3600000);
  expect(old.isBreaking).toBe(false);
  expect(await db.worldEvent.count({ where: { isBreaking: true } })).toBeLessThanOrEqual(2);
});
