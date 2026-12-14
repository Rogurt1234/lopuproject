import type { Article, NewsSource } from '@prisma/client';
import { coverageResponse } from '../../api/coverage-types.js';
import { outletId } from '../news-ranking.js';
import { eligibleStoryArticles } from '../story-articles.js';
import { coverageNotice } from './policy.js';
import { coverageCredit, publisherRegion, regionNames } from './regions.js';
import { AppError } from '../../lib/errors.js';
export type CoverageRow = Pick<
  Article,
  'id' | 'sourceId' | 'title' | 'url' | 'publishedAt' | 'publishedAtEstimated' | 'firstSeenAt'
> & { source: Pick<NewsSource, 'name' | 'language' | 'countryIso2'> };
export function buildCoverage(storyId: string, rows: CoverageRow[], now = new Date()) {
  if (rows.length > 5000)
    throw new AppError(
      503,
      'COVERAGE_CAPACITY_BOUND',
      'The story exceeds the coverage capacity bound.',
    );
  const { articles: eligible, observations } = eligibleStoryArticles(rows),
    groups = new Map<string, CoverageRow[]>();
  for (const row of eligible) {
    const id = outletId(row.sourceId),
      items = groups.get(id) ?? [];
    items.push(row);
    groups.set(id, items);
  }
  if (eligible.length > 5000 || groups.size > 100)
    throw new AppError(
      503,
      'COVERAGE_CAPACITY_BOUND',
      'The story exceeds the coverage capacity bound.',
    );
  if (!eligible.length) throw new AppError(404, 'COVERAGE_NOT_FOUND', 'Story coverage not found.');
  const outlets = [...groups]
    .map(([id, items]) => {
      const first = items[0]!,
        observed = observations.get(id)!;
      return {
        id,
        name: first.source.name,
        sourceIds: [...new Set(observed.map((item) => item.sourceId))].sort(),
        sourceNames: [...new Set(observed.map((item) => item.source.name))].sort(),
        ...publisherRegion(observed.map((item) => item.source.countryIso2)),
        firstReportedAt: first.publishedAt.toISOString(),
        firstReportedEstimated: first.publishedAtEstimated,
        firstObservedAt: new Date(
          Math.min(...observed.map((item) => +item.firstSeenAt)),
        ).toISOString(),
        articleCount: items.length,
        headlines: items.slice(0, 10).map((item) => ({
          articleId: item.id,
          title: item.title,
          url: item.url,
          sourceId: item.sourceId,
          sourceName: item.source.name,
          language:
            /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(item.source.language.toLowerCase()) &&
            item.source.language.length <= 20
              ? item.source.language.toLowerCase()
              : null,
          publishedAt: item.publishedAt.toISOString(),
          publishedAtEstimated: item.publishedAtEstimated,
          firstSeenAt: item.firstSeenAt.toISOString(),
        })),
        headlinesTruncated: items.length > 10,
      };
    })
    .sort((a, b) => a.firstReportedAt.localeCompare(b.firstReportedAt) || a.id.localeCompare(b.id));
  const regions = (Object.keys(regionNames) as (keyof typeof regionNames)[]).flatMap((id) => {
    const outletIds = outlets.filter((row) => row.region === id).map((row) => row.id);
    return outletIds.length
      ? [{ id, name: regionNames[id], outletCount: outletIds.length, outletIds }]
      : [];
  });
  return {
    data: coverageResponse.parse({
      storyId,
      title: eligible.at(-1)!.title,
      outletCount: outlets.length,
      articleCount: eligible.length,
      firstReportedAt: eligible[0]!.publishedAt.toISOString(),
      latestReportedAt: eligible.at(-1)!.publishedAt.toISOString(),
      outlets,
      regions,
      notice: coverageNotice,
      attribution: coverageCredit,
      updatedAt: now.toISOString(),
      stale: false,
    }),
    articleIds: [...observations.values()].flatMap((items) => items.map((row) => row.id)),
  };
}
