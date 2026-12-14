import { db } from './client.js';
import {
  normalizeArticleUrl,
  normalizeTitle,
  categoryForTopic,
} from '../lib/news-normalization.js';
export async function backfillArticles() {
  const rows = await db.article.findMany({
    where: { normalizedUrl: null },
    include: { source: true },
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
  });
  for (const row of rows) {
    const normalizedUrl = normalizeArticleUrl(row.url),
      normalizedTitle = normalizeTitle(row.title);
    const existing = await db.article.findFirst({
      where: {
        id: { not: row.id },
        OR: [{ normalizedUrl }, { sourceId: row.sourceId, normalizedTitle }],
      },
    });
    if (existing) {
      await db.$transaction(async (tx) => {
        const saved = await tx.savedArticle.findMany({ where: { articleId: row.id } });
        for (const item of saved)
          await tx.savedArticle.upsert({
            where: { userId_articleId: { userId: item.userId, articleId: existing.id } },
            create: { userId: item.userId, articleId: existing.id, savedAt: item.savedAt },
            update: {},
          });
        await tx.article.delete({ where: { id: row.id } });
      });
    } else
      await db.article.update({
        where: { id: row.id },
        data: {
          normalizedUrl,
          normalizedTitle,
          region: row.source.region,
          category:
            row.source.category === 'world' ? categoryForTopic(row.topic) : row.source.category,
        },
      });
  }
}
