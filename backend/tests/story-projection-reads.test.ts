import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { recordSuccessfulFeedFetches } from './helpers/news-feeds.js';
import { seed } from '../src/db/seed.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { CANONICAL_JSON } from '../src/api/conventions/negotiation.js';
import {
  beginProjection,
  completeProjection,
  projectionFreshness,
  projectionKey,
} from '../src/services/story-projection-state.js';
import * as clusters from '../src/services/story-clusters.js';
import * as events from '../src/services/events.js';
import * as geotags from '../src/services/geotagging.js';
import { saveObservations, storedFeatures } from '../src/services/maps/store.js';
import fixture from '../tests/mocks/data/v27-projection-reads.json' with { type: 'json' };

const viewerRequest = authenticatedRequests();

const app = createApp(),
  prefix = 'projection-' + randomUUID(),
  originalEnvironment = config.NODE_ENV,
  observedAt = new Date(Date.now() - 60000),
  sourceIds = Array.from({ length: 4 }, (_, i) => prefix + '-' + i),
  leaseOwner = prefix + '-owner';
let previous: Awaited<ReturnType<typeof db.apiCache.findMany>> = [];
let markerKeys: string[] = [];
let activeSourceIds: string[] = [];

beforeAll(async () => {
  await seed();
  for (const kind of ['stories', 'events'] as const)
    for (const stage of ['attempt', 'completed'] as const)
      markerKeys.push(projectionKey(kind, stage));
  previous = await db.apiCache.findMany({ where: { key: { in: markerKeys } } });
  await db.apiCache.deleteMany({ where: { key: { in: markerKeys } } });
  activeSourceIds = (
    await db.newsSource.findMany({ where: { active: true }, select: { id: true } })
  ).map((row) => row.id);
  await db.newsSource.updateMany({
    where: { id: { in: activeSourceIds } },
    data: { active: false },
  });
  await db.story.create({ data: { id: prefix, title: 'Stored projection test' } });
  await db.newsSource.createMany({
    data: sourceIds.map((id) => ({
      id,
      name: id,
      feedUrl: 'https://example.invalid/' + id,
      language: 'en',
      region: 'world',
    })),
  });
  await db.article.createMany({
    data: sourceIds.map((sourceId) => ({
      id: sourceId,
      sourceId,
      storyId: prefix,
      guid: sourceId,
      url: 'https://example.invalid/' + sourceId,
      title: 'Stored projection test',
      summary: 'A stored test observation.',
      origin: 'fixture',
      category: 'world',
      publishedAt: observedAt,
      firstSeenAt: observedAt,
      countries: [{ iso2: 'EE', confidence: 1 }],
      location: { name: 'Tallinn', lat: 59.437, lon: 24.7536 },
    })),
  });
  await db.worldEvent.create({
    data: {
      id: prefix,
      storyId: prefix,
      title: 'Stored projection test',
      category: 'world',
      importance: 100,
      isBreaking: false,
      location: { name: 'Tallinn', lat: 59.437, lon: 24.7536 },
      countries: [{ iso2: 'EE', confidence: 1 }],
      articleIds: sourceIds,
      outletCount: sourceIds.length,
      startedAt: observedAt,
      signature: prefix,
    },
  });
});
beforeEach(async () => {
  await recordSuccessfulFeedFetches();
  await db.article.updateMany({
    where: { id: { in: sourceIds } },
    data: { firstSeenAt: observedAt, fetchedAt: observedAt },
  });
  for (const kind of ['stories', 'events'] as const)
    await completeProjection(kind, await beginProjection(kind, new Date()));
});
afterEach(async () => {
  vi.restoreAllMocks();
  config.NODE_ENV = originalEnvironment;
  await db.jobLease.deleteMany({ where: { name: 'story-clustering', owner: leaseOwner } });
});
afterAll(async () => {
  await db.article.deleteMany({ where: { sourceId: { in: sourceIds } } });
  await db.story.deleteMany({ where: { id: prefix } });
  await db.newsSource.deleteMany({ where: { id: { in: sourceIds } } });
  await db.newsSource.updateMany({
    where: { id: { in: activeSourceIds } },
    data: { active: true },
  });
  await db.apiCache.deleteMany({ where: { key: { in: markerKeys } } });
  for (const row of previous)
    await db.apiCache.create({
      data: { ...row, payload: row.payload === null ? Prisma.JsonNull : row.payload },
    });
  await db.$disconnect();
});

it('validates the exact native and canonical stale fixtures', () => {
  for (const responses of [fixture.responses, fixture.rejectedMixedProvenance])
    for (const [operation, value] of Object.entries(responses)) {
      const endpoint = endpoints.find(
        (row) => row.method.toUpperCase() + ' ' + row.path === operation,
      )!;
      expect(endpoint.response!.safeParse(value.native).success).toBe(true);
      expect(canonicalModel(endpoint).schema.safeParse(value.canonical).success).toBe(true);
    }
});
it('reads stored stories and events in both formats without waiting for or changing a held writer lease', async () => {
  const clustering = vi.spyOn(clusters, 'clusterStories'),
    materializing = vi.spyOn(events, 'synchronizeEvents'),
    geotagging = vi.spyOn(geotags, 'backfillGeotags'),
    expiresAt = new Date(Date.now() + 120000);
  await db.jobLease.create({ data: { name: 'story-clustering', owner: leaseOwner, expiresAt } });
  for (const accept of ['application/json', CANONICAL_JSON])
    for (const route of ['/news/stories?limit=1', '/events?limit=1']) {
      const response = await viewerRequest(app)
        .get('/api/v1' + route)
        .set('Accept', accept)
        .timeout({ deadline: 2000 });
      expect(response.status, response.text).toBe(200);
      expect(response.body.stale).toBe(true);
      const data = accept === CANONICAL_JSON ? response.body.data : response.body;
      const items = data.items ?? data.stories ?? data.events;
      expect(items[0].id).toBe(prefix);
      expect(items[0].articles.every((article: { saved: boolean }) => !article.saved)).toBe(true);
    }
  expect(clustering).not.toHaveBeenCalled();
  expect(materializing).not.toHaveBeenCalled();
  expect(geotagging).not.toHaveBeenCalled();
  expect(await db.jobLease.findUnique({ where: { name: 'story-clustering' } })).toMatchObject({
    owner: leaseOwner,
    expiresAt,
  });
});
it('returns the actual completion timestamp and a fresh marker when current input has been projected', async () => {
  const completed = await db.apiCache.findUniqueOrThrow({
    where: { key: projectionKey('events', 'completed') },
  });
  expect(await projectionFreshness('events', observedAt)).toEqual({
    updatedAt: completed.fetchedAt.toISOString(),
    stale: false,
  });
});
it('marks new input stale without rebuilding it from the read path', async () => {
  await db.article.update({
    where: { id: sourceIds[0] },
    data: { fetchedAt: new Date(Date.now() + 1000) },
  });
  expect((await projectionFreshness('events', observedAt)).stale).toBe(true);
});
it('retains the last completed marker after a producer failure and reports it stale', async () => {
  const key = projectionKey('events', 'completed'),
    completed = await db.apiCache.findUniqueOrThrow({ where: { key } }),
    failure = new Error('forced projection snapshot failure');
  vi.spyOn(db.story, 'findMany').mockRejectedValueOnce(failure);
  await expect(events.synchronizeEvents()).rejects.toBe(failure);
  expect(await db.apiCache.findUnique({ where: { key } })).toEqual(completed);
  expect(await projectionFreshness('events', observedAt)).toEqual({
    updatedAt: completed.fetchedAt.toISOString(),
    stale: true,
  });
});
it.each(['missing', 'invalid', 'expired', 'wrong-origin'] as const)(
  'never treats a %s completion marker as a fresh observation',
  async (state) => {
    const key = projectionKey('stories', 'completed');
    if (state === 'missing') await db.apiCache.delete({ where: { key } });
    else
      await db.apiCache.update({
        where: { key },
        data:
          state === 'invalid'
            ? { payload: {} }
            : state === 'expired'
              ? { expiresAt: new Date(0) }
              : { origin: 'fixture' },
      });
    expect((await projectionFreshness('stories', observedAt)).stale).toBe(true);
  },
);
it('keeps real marker lookup separate from the fixture marker namespace', async () => {
  const key = projectionKey('events', 'completed');
  await db.apiCache.update({
    where: { key },
    data: { key: key.replace(':real:', ':fixture:'), origin: 'fixture' },
  });
  expect(await projectionFreshness('events', observedAt)).toEqual({
    updatedAt: observedAt.toISOString(),
    stale: true,
  });
});
it.each([false, true])(
  'quarantines fixture-only and mixed-origin story/event projections in real mode (mixed=%s)',
  async (mixed) => {
    if (mixed)
      await db.article.create({
        data: {
          id: prefix + '-real',
          sourceId: sourceIds[0]!,
          storyId: prefix,
          guid: prefix + '-real',
          url: 'https://example.invalid/' + prefix + '-real',
          title: 'A real-origin test observation',
          summary: '',
          origin: 'real',
          publishedAt: observedAt,
        },
      });
    config.NODE_ENV = 'development';
    try {
      const stories = await viewerRequest(app).get('/api/v1/news/stories').expect(200),
        listed = await viewerRequest(app).get('/api/v1/events').expect(200);
      expect(stories.body.stories.map((row: { id: string }) => row.id)).not.toContain(prefix);
      expect(listed.body.events.map((row: { id: string }) => row.id)).not.toContain(prefix);
      await expect(events.eventById(prefix)).rejects.toMatchObject({
        status: 404,
        code: 'EVENT_NOT_FOUND',
      });
      await saveObservations('news-events', [
        {
          externalId: prefix,
          title: 'Untrusted cached projection test',
          geometry: { type: 'Point', coordinates: [24.7536, 59.437] },
          severity: 50,
          startedAt: observedAt,
          updatedAt: observedAt,
          expiresAt: new Date(Date.now() + 60000),
          source: 'news-events',
          sourceUrl: 'https://example.invalid/' + prefix,
          countries: [],
          data: { eventId: prefix, articleIds: sourceIds },
        },
      ]);
      const untrusted = await db.geoEvent.findUniqueOrThrow({
        where: { layer_externalId: { layer: 'news-events', externalId: prefix } },
      });
      expect(untrusted.origin).toBe('real');
      config.NODE_ENV = 'test';
      const control = await storedFeatures({
        layer: 'news-events',
        from: new Date(+observedAt - 1000),
        to: new Date(Date.now() + 1000),
        limit: 5000,
        current: true,
      });
      expect(control.features.map((row) => row.id)).toContain(untrusted.id);
      config.NODE_ENV = 'development';
      const layer = await viewerRequest(app).get('/api/v1/layers/news-events?zoom=6').expect(200);
      expect(layer.body.features.map((row: { id: string }) => row.id)).not.toContain(untrusted.id);
    } finally {
      await db.geoEvent.deleteMany({ where: { layer: 'news-events', externalId: prefix } });
      await db.article.deleteMany({ where: { id: prefix + '-real' } });
    }
  },
);
it('hydrates a multi-event page in one article query and keeps saved flags scoped to each user', async () => {
  const secondId = prefix + '-bulk';
  const users: string[] = [];
  try {
    await db.story.create({ data: { id: secondId, title: 'Second stored projection' } });
    await db.article.updateMany({
      where: { id: { in: sourceIds.slice(2) } },
      data: { storyId: secondId },
    });
    await db.worldEvent.update({
      where: { id: prefix },
      data: { articleIds: sourceIds.slice(0, 2), outletCount: 2 },
    });
    await db.worldEvent.create({
      data: {
        id: secondId,
        storyId: secondId,
        title: 'Second stored projection',
        category: 'world',
        importance: 90,
        isBreaking: false,
        location: { name: 'Tallinn', lat: 59.437, lon: 24.7536 },
        countries: [{ iso2: 'EE', confidence: 1 }],
        articleIds: sourceIds.slice(2),
        outletCount: 2,
        startedAt: observedAt,
        signature: secondId,
      },
    });
    const articles = vi.spyOn(db.article, 'findMany'),
      individual = vi.spyOn(db.worldEvent, 'findFirst');
    const listed = await viewerRequest(app).get('/api/v1/events?limit=2').expect(200);
    expect(listed.body.events).toHaveLength(2);
    expect(articles).toHaveBeenCalledTimes(1);
    expect(individual).not.toHaveBeenCalled();
    for (const suffix of ['a', 'b']) {
      const user = await db.user.create({
        data: {
          email: prefix + suffix + '@example.invalid',
          displayName: 'Read isolation test',
          passwordHash: 'unusable-test-password-hash',
        },
      });
      users.push(user.id);
    }
    await db.savedArticle.create({ data: { userId: users[0]!, articleId: sourceIds[0]! } });
    const first = await events.getEvents({ limit: 2, language: 'en' }, users[0]),
      second = await events.getEvents({ limit: 2, language: 'en' }, users[1]);
    expect(
      first.events.flatMap((row) => row.articles).find((row) => row.id === sourceIds[0])?.saved,
    ).toBe(true);
    expect(second.events.flatMap((row) => row.articles).every((row) => !row.saved)).toBe(true);
    expect(articles).toHaveBeenCalledTimes(3);
  } finally {
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.article.updateMany({ where: { id: { in: sourceIds } }, data: { storyId: prefix } });
    await db.worldEvent.update({
      where: { id: prefix },
      data: { articleIds: sourceIds, outletCount: 4 },
    });
    await db.story.deleteMany({ where: { id: secondId } });
  }
});
