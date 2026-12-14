import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { within } from '../../lib/deadline.js';
import { logger } from '../../logger.js';
import { storySummaryCache } from '../../api/summary-types.js';
import type { FeatureSubject } from '../../api/feature-types.js';
import { singleFlight } from '../cache.js';
import { visibleArticleWhere } from '../admin/curation.js';
import { visibleStoredStoryId, visibleStoryArticleIds } from '../story-data.js';
import { assertSummaries, summaryOrigin } from './policy.js';
import { buildStorySummary, summaryFingerprint } from './extract.js';
import { sentenceCandidates } from './candidates.js';
type CachedSummary = z.infer<typeof storySummaryCache>;
const select = {
  id: true,
  sourceId: true,
  title: true,
  summary: true,
  url: true,
  publishedAt: true,
  source: { select: { name: true, language: true } },
} as const;
async function story(id: string) {
  const canonical = await visibleStoredStoryId(id, summaryOrigin());
  if (!canonical) throw new AppError(404, 'SUMMARY_NOT_FOUND', 'Story summary not found.');
  return canonical;
}
async function currentSources(payload: CachedSummary) {
  if (!(await visibleStoryArticleIds(payload.data.storyId, summaryOrigin(), payload.articleIds)))
    return false;
  const rows = await db.article.findMany({
    where: {
      id: { in: payload.snapshots.map((row) => row.id) },
      storyId: payload.data.storyId,
      origin: summaryOrigin(),
      ...visibleArticleWhere(),
    },
    select,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  if (byId.get(payload.anchorId)?.title !== payload.data.title) return false;
  if (
    !payload.snapshots.every((snapshot) => {
      const row = byId.get(snapshot.id);
      return row && summaryFingerprint(row) === snapshot.hash;
    })
  )
    return false;
  return payload.data.sentences.every((sentence) => {
    const row = byId.get(sentence.articleId);
    const original =
      row &&
      sentenceCandidates(row).find(
        (item) => item.quote.start === sentence.start && item.quote.end === sentence.end,
      )?.quote;
    return (
      original &&
      Object.entries(original).every(
        ([key, value]) => value === sentence[key as keyof typeof sentence],
      )
    );
  });
}
export async function storySummary(id: string, subject?: FeatureSubject) {
  await assertSummaries(subject);
  const canonical = await story(id),
    key = 'summary:v23:' + summaryOrigin() + ':rss-mmr-2:' + canonical,
    old = await db.apiCache.findUnique({ where: { key } }),
    parsed = storySummaryCache.safeParse(old?.payload);
  let entry =
    old &&
    old.origin === summaryOrigin() &&
    parsed.success &&
    parsed.data.origin === summaryOrigin() &&
    parsed.data.data.storyId === canonical &&
    Date.now() - +old.fetchedAt <= 7 * 86400000 &&
    +old.fetchedAt <= Date.now() + 60000
      ? { row: old, payload: parsed.data }
      : null;
  if (entry && !(await currentSources(entry.payload))) entry = null;
  let result = entry?.payload,
    stale = false;
  if (!entry || +entry.row.expiresAt <= Date.now()) {
    try {
      result = await within(
        singleFlight(key, async () => {
          const rows = await db.article.findMany({
            where: { storyId: canonical, origin: summaryOrigin(), ...visibleArticleWhere() },
            select,
            orderBy: [{ publishedAt: 'asc' }, { id: 'asc' }],
            take: 5001,
          });
          const payload = storySummaryCache.parse({
            origin: summaryOrigin(),
            ...buildStorySummary(canonical, rows),
          });
          await assertSummaries(subject);
          if (!(await currentSources(payload)))
            throw new AppError(
              503,
              'SUMMARY_SOURCES_CHANGED',
              'Story summary sources changed; retry.',
            );
          const now = new Date(),
            data = {
              payload,
              origin: summaryOrigin(),
              fetchedAt: now,
              expiresAt: new Date(+now + 60000),
            };
          await databaseWrite(() =>
            db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data }),
          );
          return payload;
        }),
        2400,
      );
    } catch (error) {
      if (
        error instanceof AppError &&
        ([
          'SUMMARY_CAPACITY_BOUND',
          'SUMMARY_SOURCES_CHANGED',
          'FEATURE_DISABLED',
          'FEATURE_FLAGS_UNAVAILABLE',
          'NOT_CONFIGURED',
        ].includes(error.code) ||
          error.status < 500)
      )
        throw error;
      if (!entry)
        throw new AppError(503, 'SUMMARY_UNAVAILABLE', 'Story summary is temporarily unavailable.');
      result = entry.payload;
      stale = true;
      logger.warn({ storyId: canonical }, 'Story summary cache used after a dataset reload failed');
    }
  }
  await assertSummaries(subject);
  await story(canonical);
  if (!result || !(await currentSources(result)))
    throw new AppError(503, 'SUMMARY_SOURCES_CHANGED', 'Story summary sources changed; retry.');
  return { ...result.data, stale };
}
