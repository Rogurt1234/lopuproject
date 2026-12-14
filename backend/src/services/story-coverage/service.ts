import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { within } from '../../lib/deadline.js';
import { logger } from '../../logger.js';
import { coverageCache } from '../../api/coverage-types.js';
import type { FeatureSubject } from '../../api/feature-types.js';
import { singleFlight } from '../cache.js';
import { visibleArticleWhere } from '../admin/curation.js';
import { visibleStoredStoryId, visibleStoryArticleIds } from '../story-data.js';
import { assertCoverage, coverageOrigin } from './policy.js';
import { buildCoverage } from './rank.js';
async function story(id: string) {
  const canonical = await visibleStoredStoryId(id, coverageOrigin());
  if (!canonical) throw new AppError(404, 'COVERAGE_NOT_FOUND', 'Story coverage not found.');
  return canonical;
}
async function visibleIds(storyId: string, ids: string[]) {
  return visibleStoryArticleIds(storyId, coverageOrigin(), ids);
}
export async function storyCoverage(id: string, subject?: FeatureSubject) {
  await assertCoverage(subject);
  const canonical = await story(id),
    key = 'coverage:v22:' + coverageOrigin() + ':' + canonical,
    old = await db.apiCache.findUnique({ where: { key } }),
    parsed = coverageCache.safeParse(old?.payload);
  let entry =
    old &&
    old.origin === coverageOrigin() &&
    parsed.success &&
    parsed.data.origin === coverageOrigin() &&
    parsed.data.data.storyId === canonical &&
    Date.now() - +old.fetchedAt <= 7 * 86400000
      ? { row: old, payload: parsed.data }
      : null;
  if (entry && !(await visibleIds(canonical, entry.payload.articleIds))) entry = null;
  let result = entry?.payload.data,
    resultIds = entry?.payload.articleIds ?? [],
    stale = false;
  if (!entry || +entry.row.expiresAt <= Date.now()) {
    try {
      const loaded = await within(
        singleFlight(key, async () => {
          const rows = await db.article.findMany({
            where: { storyId: canonical, origin: coverageOrigin(), ...visibleArticleWhere() },
            select: {
              id: true,
              sourceId: true,
              title: true,
              url: true,
              publishedAt: true,
              publishedAtEstimated: true,
              firstSeenAt: true,
              source: { select: { name: true, language: true, countryIso2: true } },
            },
            orderBy: [{ publishedAt: 'asc' }, { id: 'asc' }],
            take: 5001,
          });
          if (rows.length > 5000)
            throw new AppError(
              503,
              'COVERAGE_CAPACITY_BOUND',
              'The story exceeds the coverage capacity bound.',
            );
          const built = buildCoverage(canonical, rows);
          await assertCoverage(subject);
          const payload = coverageCache.parse({ origin: coverageOrigin(), ...built }),
            now = new Date();
          if (!(await visibleIds(canonical, payload.articleIds)))
            throw new AppError(503, 'COVERAGE_SOURCES_CHANGED', 'Story sources changed; retry.');
          await databaseWrite(() =>
            db.apiCache.upsert({
              where: { key },
              create: {
                key,
                payload,
                origin: coverageOrigin(),
                fetchedAt: now,
                expiresAt: new Date(+now + 60000),
              },
              update: {
                payload,
                origin: coverageOrigin(),
                fetchedAt: now,
                expiresAt: new Date(+now + 60000),
              },
            }),
          );
          return payload;
        }),
        2400,
      );
      result = loaded.data;
      resultIds = loaded.articleIds;
    } catch (error) {
      if (
        error instanceof AppError &&
        ([
          'COVERAGE_CAPACITY_BOUND',
          'COVERAGE_SOURCES_CHANGED',
          'FEATURE_DISABLED',
          'FEATURE_FLAGS_UNAVAILABLE',
          'NOT_CONFIGURED',
        ].includes(error.code) ||
          error.status < 500)
      )
        throw error;
      if (!entry)
        throw new AppError(
          503,
          'COVERAGE_UNAVAILABLE',
          'Story coverage is temporarily unavailable.',
        );
      result = entry.payload.data;
      resultIds = entry.payload.articleIds;
      stale = true;
      logger.warn({ storyId: canonical }, 'Coverage cache used after a dataset reload failed');
    }
  }
  await assertCoverage(subject);
  await story(canonical);
  if (!result || !(await visibleIds(canonical, resultIds)))
    throw new AppError(503, 'COVERAGE_SOURCES_CHANGED', 'Story sources changed; retry.');
  return { ...result, stale };
}
