import { db } from '../db/client.js';
import { getPreferences } from './preferences.js';
import { serializeArticle } from './news.js';
import { AppError } from '../lib/errors.js';
import { matchesSuppression } from './news-ranking.js';
import { visibleArticleWhere } from './admin/curation.js';
import { getHistoryPage, finishHistoryPage } from '../api/conventions/histories.js';
export async function recordRead(userId: string, articleId: string) {
  if (!(await getPreferences(userId)).readingHistoryEnabled) return false;
  if (!(await db.article.findUnique({ where: { id: articleId } })))
    throw new AppError(404, 'ARTICLE_NOT_FOUND', 'Article not found.');
  await db.readingHistory.upsert({
    where: { userId_articleId: { userId, articleId } },
    create: { userId, articleId },
    update: { openedAt: new Date() },
  });
  return true;
}
export async function readingHistory(userId: string) {
  const preferences = await getPreferences(userId);
  const page = getHistoryPage('GET /me/history'),
    after = page?.after;
  const rows = preferences.readingHistoryEnabled
    ? await db.readingHistory.findMany({
        where: {
          userId,
          article: visibleArticleWhere(),
          ...(after
            ? {
                OR: [
                  { openedAt: { lt: after.time } },
                  { openedAt: after.time, articleId: { lt: after.id } },
                ],
              }
            : {}),
        },
        orderBy: page ? [{ openedAt: 'desc' }, { articleId: 'desc' }] : { openedAt: 'desc' },
        take: page ? page.pageSize + 1 : 100,
        include: {
          article: {
            include: { source: true, saved: { where: { userId }, select: { userId: true } } },
          },
        },
      })
    : [];
  return {
    items: finishHistoryPage(page, rows, (row) => ({ time: row.openedAt, id: row.articleId })).map(
      (row) => ({
        article: serializeArticle(row.article),
        openedAt: row.openedAt.toISOString(),
      }),
    ),
    trackingEnabled: preferences.readingHistoryEnabled,
  };
}
export async function recommendations(userId: string) {
  const filters = await db.newsFilter.findMany({
    where: { userId },
    select: { kind: true, value: true },
  });
  const rows = await db.readingHistory.findMany({
    where: { userId },
    take: 100,
    orderBy: { openedAt: 'desc' },
    include: { article: true },
  });
  const categories = new Map<string, number>(),
    sources = new Map<string, number>();
  for (const row of rows) {
    categories.set(row.article.category, (categories.get(row.article.category) ?? 0) + 1);
    sources.set(row.article.sourceId, (sources.get(row.article.sourceId) ?? 0) + 1);
  }
  const candidates = await db.article.findMany({
    where: {
      ...visibleArticleWhere(),
      source: { active: true },
      opened: { none: { userId } },
      saved: { none: { userId } },
    },
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    take: 200,
    include: { source: true, saved: { where: { userId }, select: { userId: true } } },
  });
  const score = (row: (typeof candidates)[number]) =>
    (categories.get(row.category) ?? 0) + (sources.get(row.sourceId) ?? 0) * 1.5;
  return {
    items: candidates
      .filter((row) => !matchesSuppression(row, filters))
      .sort((a, b) => score(b) - score(a) || b.publishedAt.getTime() - a.publishedAt.getTime())
      .slice(0, 20)
      .map(serializeArticle),
    updatedAt: new Date().toISOString(),
    stale: false,
  };
}
