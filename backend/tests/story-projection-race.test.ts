import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { clusterStories } from '../src/services/story-clusters.js';
import { synchronizeEvents } from '../src/services/events.js';
function deferred() {
  let done: () => void = () => {};
  const promise = new Promise<void>((resolve) => {
    done = resolve;
  });
  return { promise, done };
}
it('does not delete a story while a materializer holds its earlier story snapshot', async () => {
  const prefix = 'projection-' + randomUUID(),
    a = prefix + '-a',
    z = prefix + '-z',
    mode = config.MOCK_MODE,
    read = deferred(),
    resume = deferred(),
    now = new Date();
  config.MOCK_MODE = true;
  await db.story.createMany({
    data: [
      { id: a, title: a },
      { id: z, title: z },
    ],
  });
  const titles = [
    'Duterte ICC trial opens in The Hague',
    'Duterte ICC trial opens in The Hague',
    'Rodrigo Duterte denies murder allegations at court hearing',
    'Rodrigo Duterte denies murder allegations at court hearing',
    'Rodrigo Duterte ICC trial: leader denies murder at The Hague',
  ];
  for (let i = 0; i < titles.length; i++) {
    const sourceId = prefix + '-' + i;
    await db.newsSource.create({
      data: {
        id: sourceId,
        name: sourceId,
        feedUrl: 'https://example.invalid/' + i,
        language: 'en',
        countryIso2: 'PH',
      },
    });
    await db.article.create({
      data: {
        id: sourceId,
        sourceId,
        guid: sourceId,
        url: 'https://example.invalid/' + sourceId,
        title: titles[i]!,
        summary: '',
        publishedAt: now,
        storyId: i < 2 ? a : i < 4 ? z : null,
        origin: 'fixture',
        category: 'politics',
        countries: [{ iso2: 'PH', confidence: 0.9 }],
        location: { name: 'Philippines', lat: 12.87, lon: 121.77 },
      },
    });
  }
  const find = db.story.findMany.bind(db.story);
  // These await-only barriers forward the real query and preserve its result at runtime.
  const capture = vi.spyOn(db.story, 'findMany').mockImplementationOnce((async (
    ...args: Parameters<typeof db.story.findMany>
  ) => {
    const rows = await find(...args);
    read.done();
    await resume.promise;
    return rows;
  }) as typeof db.story.findMany);
  let projection: Promise<unknown> | undefined, clustering: Promise<unknown> | undefined;
  try {
    projection = synchronizeEvents();
    await read.promise;
    const protectedSnapshot = await db.jobLease.findUnique({ where: { name: 'story-clustering' } });
    clustering = clusterStories();
    // Before the fix, clustering finishes/deletes z first. With the shared lease it waits.
    if (!protectedSnapshot) await clustering;
    resume.done();
    await Promise.all([projection, clustering]);
    expect(await db.storyMerge.findUnique({ where: { id: z } })).toMatchObject({ canonicalId: a });
    await synchronizeEvents();
    expect(await db.worldEvent.findUnique({ where: { id: a } })).toMatchObject({
      storyId: a,
      outletCount: 5,
    });
    expect(await db.worldEvent.findUnique({ where: { id: z } })).toBeNull();
  } finally {
    resume.done();
    await Promise.allSettled([projection, clustering]);
    capture.mockRestore();
    config.MOCK_MODE = mode;
    await db.article.deleteMany({ where: { sourceId: { startsWith: prefix } } });
    await db.newsSource.deleteMany({ where: { id: { startsWith: prefix } } });
    await db.story.deleteMany({ where: { id: { in: [a, z] } } });
  }
}, 45000);
it('releases the projection lease after a failed snapshot and permits the next synchronization', async () => {
  const failure = new Error('forced snapshot failure');
  const capture = vi.spyOn(db.story, 'findMany').mockRejectedValueOnce(failure);
  try {
    await expect(synchronizeEvents()).rejects.toBe(failure);
    expect(await db.jobLease.findUnique({ where: { name: 'story-clustering' } })).toBeNull();
    // Isolate the retry snapshot from stories seeded by other integration files.
    capture.mockImplementationOnce((async () => {
      expect(await db.jobLease.findUnique({ where: { name: 'story-clustering' } })).toBeTruthy();
      return [];
    }) as typeof db.story.findMany);
    expect(await synchronizeEvents()).toBe(0);
    expect(await db.jobLease.findUnique({ where: { name: 'story-clustering' } })).toBeNull();
  } finally {
    capture.mockRestore();
  }
});
