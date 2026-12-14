import { createHash } from 'node:crypto';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { singleFlight } from './cache.js';
import { outletId } from './news-ranking.js';
import { storyGroups } from '../lib/story-matching.js';
import { releaseJobLease } from './job-leases.js';
import { acquireStoryProjectionLease } from './story-projection-lease.js';
import { mergeDisplayStoryHistory } from './device-story-history.js';
import { mergeCurations } from './admin/curation.js';
import { invalidateNewsRankings } from './news-ranking-revision.js';
import { beginProjection, completeProjection } from './story-projection-state.js';
import { dataOrigin } from '../lib/data.js';
export async function clusterStories(options: { now?: Date } = {}) {
  return singleFlight('story-clustering', async () => {
    const lease = await acquireStoryProjectionLease();
    if (!lease) return { articles: 0, groups: 0, merged: 0, changed: false, skipped: true };
    try {
      const now = options.now ?? new Date(),
        cutoff = new Date(+now - 48 * 3600000),
        attempt = await beginProjection('stories', now);
      const rows = await db.article.findMany({
        where: {
          ...dataOrigin(),
          publishedAt: { gte: cutoff, lte: new Date(+now + 300000) },
          source: { active: true },
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: 10000,
      });
      const groups = storyGroups(rows),
        used = new Set<string>();
      const curated = new Set(
        (
          await db.storyCuration.findMany({
            where: { expiresAt: { gt: now } },
            select: { storyId: true },
          })
        ).map((row) => row.storyId),
      );
      let changed = false,
        merged = 0;
      await databaseWrite(() =>
        db.$transaction(
          async (tx) => {
            for (const indices of groups) {
              const articles = indices.map((i) => rows[i]!);
              if (new Set(articles.map((a) => outletId(a.sourceId))).size < 2) {
                if (articles.some((a) => a.storyId && !curated.has(a.storyId))) {
                  await tx.article.updateMany({
                    where: {
                      id: {
                        in: articles
                          .filter((a) => !a.storyId || !curated.has(a.storyId))
                          .map((a) => a.id),
                      },
                    },
                    data: { storyId: null },
                  });
                  changed = true;
                }
                continue;
              }
              const oldIds = [
                ...new Set(
                  articles.flatMap((a) => (a.storyId && !used.has(a.storyId) ? [a.storyId] : [])),
                ),
              ].sort();
              const canonical =
                oldIds[0] ?? (await tx.story.create({ data: { title: articles[0]!.title } })).id;
              for (const id of [canonical, ...oldIds]) used.add(id);
              if (articles.some((a) => a.storyId !== canonical)) {
                await mergeDisplayStoryHistory(tx, canonical, [
                  ...oldIds,
                  ...articles.map((a) => a.id),
                ]);
                changed = true;
                await tx.article.updateMany({
                  where: { id: { in: articles.map((a) => a.id) } },
                  data: { storyId: canonical },
                });
              }
              const discarded = oldIds.slice(1);
              if (discarded.length) {
                await mergeCurations(tx, canonical, discarded);
                const events = await tx.worldEvent.findMany({
                  where: { id: { in: [canonical, ...discarded] } },
                  select: { startedAt: true },
                });
                if (events.length)
                  await tx.worldEvent.updateMany({
                    where: { id: canonical },
                    data: { startedAt: new Date(Math.min(...events.map((e) => +e.startedAt))) },
                  });
                const observations = await tx.eventOutlet.findMany({
                  where: { storyId: { in: [canonical, ...discarded] } },
                });
                for (const observation of observations) {
                  const old = await tx.eventOutlet.findUnique({
                    where: {
                      storyId_outletId: { storyId: canonical, outletId: observation.outletId },
                    },
                  });
                  if (!old || observation.firstSeenAt < old.firstSeenAt)
                    await tx.eventOutlet.upsert({
                      where: {
                        storyId_outletId: { storyId: canonical, outletId: observation.outletId },
                      },
                      create: { ...observation, storyId: canonical },
                      update: {
                        firstSeenAt: observation.firstSeenAt,
                        countryIso2: observation.countryIso2,
                      },
                    });
                }
                await tx.article.updateMany({
                  where: { storyId: { in: discarded } },
                  data: { storyId: canonical },
                });
                await tx.storyMerge.updateMany({
                  where: { canonicalId: { in: discarded } },
                  data: { canonicalId: canonical },
                });
                for (const id of discarded)
                  await tx.storyMerge.upsert({
                    where: { id },
                    create: { id, canonicalId: canonical },
                    update: { canonicalId: canonical },
                  });
                await tx.geoEvent.deleteMany({
                  where: {
                    layer: 'news-events',
                    id: {
                      in: discarded.map(
                        (id) =>
                          'news-events:' +
                          createHash('sha256').update(id).digest('hex').slice(0, 24),
                      ),
                    },
                  },
                });
                await tx.story.deleteMany({ where: { id: { in: discarded } } });
                merged += discarded.length;
              }
            }
            if (changed) await invalidateNewsRankings(tx);
          },
          { timeout: 60000, maxWait: 30000 },
        ),
      );
      await completeProjection('stories', attempt);
      return { articles: rows.length, groups: groups.length, merged, changed, skipped: false };
    } finally {
      await releaseJobLease(lease);
    }
  });
}
