import { db } from '../src/db/client.js';
import { classifyEditorial } from '../src/lib/news-categories.js';
import { databaseWrite } from '../src/db/write.js';
import { synchronizeEvents } from '../src/services/events.js';
try {
  const rows = await db.article.findMany({ include: { source: true } });
  let changed = 0;
  for (const row of rows) {
    const category = classifyEditorial({
      title: row.title,
      summary: row.summary,
      url: row.url,
      sourceCategory: row.source.category,
    }).category;
    if (row.category !== category) {
      await databaseWrite(() => db.article.update({ where: { id: row.id }, data: { category } }));
      changed++;
    }
  }
  await databaseWrite(() => db.newsRanking.deleteMany());
  await synchronizeEvents({ backfill: true });
  console.log(JSON.stringify({ articles: rows.length, changed }));
} finally {
  await db.$disconnect();
}
