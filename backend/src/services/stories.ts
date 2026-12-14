import { db } from '../db/client.js';
import { serializeArticle } from './news.js';
import { normalizeTitle } from '../lib/news-normalization.js';
import { outletId } from './news-ranking.js';
import { audienceAccepts, newsAudience } from './news-audience.js';
import { articleSchema } from '../api/article.js';
import { visibleArticleWhere, visibleStoryWhere } from './admin/curation.js';
import { projectionFreshness, projectionStoryOrigin } from './story-projection-state.js';
import { dataOrigin } from '../lib/data.js';
export const STOPWORDS = new Set(
  'the and that this with from have has are was were for into over after before will said says their they its our your about news eesti ning kui see on et ka aga või kes mis üks oma üle alla seda selle olnud aasta täna uus uue tõttu eest seda veel kui siis läbi'.split(
    ' ',
  ),
);
export function keywords(text: string) {
  return normalizeTitle(text)
    .split(' ')
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word) && !/^[0-9]+$/.test(word));
}
export { tfidfVectors, cosineSimilarity } from '../lib/story-matching.js';
import { clusterStories } from './story-clusters.js';
export { clusterStories };
export async function getStories(limit = 20, region?: string, userId?: string) {
  await (await import('./flags/index.js')).assertUserFeature('data.news', userId);
  const audience = userId ? await newsAudience(userId) : null;
  const rows = await db.story.findMany({
    where: {
      ...visibleStoryWhere(),
      AND: [projectionStoryOrigin()],
      articles: {
        some: {
          ...dataOrigin(),
          publishedAt: { gte: new Date(Date.now() - 36 * 3600_000) },
          ...(region ? { region } : {}),
        },
      },
    },
    include: {
      articles: {
        where: {
          ...dataOrigin(),
          source: { active: true },
          publishedAt: { gte: new Date(Date.now() - 36 * 3600_000) },
          ...(region ? { region } : {}),
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        include: {
          source: true,
          saved: { where: { userId: userId ?? '' }, select: { userId: true } },
        },
      },
    },
  });
  const stories = rows
    .flatMap((row) => {
      const articles = row.articles
          .filter((article) => !audience || audienceAccepts(article, audience))
          .map((article) => articleSchema.parse(serializeArticle(article))),
        outletCount = new Set(row.articles.map((article) => outletId(article.sourceId))).size;
      if (outletCount < 2 || !articles.length) return [];
      return [
        {
          id: row.id,
          title: articles[0]!.title,
          lead: articles[0]!,
          articles,
          outletCount,
          updatedAt: row.updatedAt.toISOString(),
        },
      ];
    })
    .sort(
      (a, b) =>
        b.outletCount - a.outletCount || b.lead.publishedAt.localeCompare(a.lead.publishedAt),
    )
    .slice(0, limit);
  const freshness = await projectionFreshness(
    'stories',
    rows.length ? new Date(Math.max(...rows.map((row) => +row.updatedAt))) : null,
  );
  return { stories, ...freshness };
}
export async function trendingTopics() {
  const now = Date.now(),
    cutoff = now - 24 * 3600_000;
  const rows = await db.article.findMany({
    where: {
      ...visibleArticleWhere(),
      publishedAt: { gte: new Date(cutoff - 7 * 86400_000) },
      source: { active: true },
    },
    select: { title: true, summary: true, publishedAt: true },
  });
  const current = new Map<string, number>(),
    baseline = new Map<string, number>();
  for (const row of rows) {
    const target = row.publishedAt.getTime() >= cutoff ? current : baseline;
    for (const term of new Set(keywords(`${row.title} ${row.summary}`)))
      target.set(term, (target.get(term) ?? 0) + 1);
  }
  const topics = [...current]
    .filter(([, count]) => count >= 2)
    .map(([keyword, count]) => {
      const baselineDaily = (baseline.get(keyword) ?? 0) / 7;
      return {
        keyword,
        count,
        baselineDaily,
        growthPct: ((count - baselineDaily) / Math.max(1, baselineDaily)) * 100,
      };
    })
    .sort(
      (a, b) =>
        b.growthPct - a.growthPct || b.count - a.count || a.keyword.localeCompare(b.keyword, 'et'),
    )
    .slice(0, 20);
  return { topics, updatedAt: new Date().toISOString(), stale: false };
}
