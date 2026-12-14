import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { feedHealth, newsFeedsStale } from '../src/services/feed-health.js';
import * as policy from '../src/services/official-sources/policy.js';
const prefix = 'feed-freshness-' + randomUUID();
let active: string[] = [];
beforeAll(async () => {
  active = (await db.newsSource.findMany({ where: { active: true }, select: { id: true } })).map(
    (row) => row.id,
  );
  await db.newsSource.updateMany({ where: { id: { in: active } }, data: { active: false } });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.feedFetch.deleteMany({ where: { sourceId: { startsWith: prefix } } });
  await db.newsSource.deleteMany({ where: { id: { startsWith: prefix } } });
});
afterAll(async () => {
  await db.newsSource.updateMany({ where: { id: { in: active } }, data: { active: true } });
  await db.$disconnect();
});
it.each([
  { name: 'successful fetch', history: ['success'], stale: false },
  { name: 'newest attempt failed', history: ['success', 'failed'], stale: true },
  { name: 'recovered source', history: ['failed', 'success'], stale: false },
  { name: 'never successful', history: ['failed'], stale: true },
  { name: 'not fetched', history: [], stale: true },
  { name: 'refresh in progress after success', history: ['success', 'running'], stale: false },
])('matches detailed feed health for $name', async ({ history, stale }) => {
  const id = prefix + '-case';
  await db.newsSource.create({
    data: { id, name: id, feedUrl: 'https://example.invalid/' + id, language: 'en' },
  });
  for (const [index, status] of history.entries()) {
    const time = new Date(Date.now() - 60000 + index * 1000);
    await db.feedFetch.create({
      data: {
        sourceId: id,
        status,
        startedAt: time,
        finishedAt: status === 'running' ? null : time,
      },
    });
  }
  expect(await newsFeedsStale()).toBe(stale);
  expect((await feedHealth()).stale).toBe(stale);
});
it('ignores inactive and intentionally paused official sources', async () => {
  const decision = await policy.officialFeedDecision();
  vi.spyOn(policy, 'officialFeedDecision').mockResolvedValue({
    ...decision,
    enabled: false,
    available: false,
    reason: 'FEATURE_DISABLED',
  });
  for (const [suffix, official, active] of [
    ['inactive', false, false],
    ['paused', true, true],
  ] as const)
    await db.newsSource.create({
      data: {
        id: prefix + suffix,
        name: suffix,
        feedUrl: 'https://example.invalid/' + suffix,
        language: 'en',
        official,
        active,
      },
    });
  expect(await newsFeedsStale()).toBe(false);
  expect((await feedHealth()).stale).toBe(false);
});
it('uses grouped queries instead of per-source lookups for the freshness flag', async () => {
  for (let index = 0; index < 3; index++) {
    const id = prefix + index;
    await db.newsSource.create({
      data: { id, name: id, feedUrl: 'https://example.invalid/' + id, language: 'en' },
    });
    await db.feedFetch.create({
      data: { sourceId: id, status: 'success', finishedAt: new Date() },
    });
  }
  const individual = vi.spyOn(db.feedFetch, 'findFirst'),
    groups = vi.spyOn(db.feedFetch, 'groupBy');
  expect(await newsFeedsStale()).toBe(false);
  expect(individual).not.toHaveBeenCalled();
  expect(groups).toHaveBeenCalledTimes(2);
});
