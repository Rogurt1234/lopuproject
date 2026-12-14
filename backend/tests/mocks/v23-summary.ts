import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import fixture from './data/v23-summary.json' with { type: 'json' };
export async function loadStorySummaryFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Summary fixtures require explicit non-production mock mode.');
  await db.storyMerge.deleteMany({ where: { id: fixture.summary.storyId } });
  await db.story.upsert({
    where: { id: fixture.summary.storyId },
    create: { id: fixture.summary.storyId, title: fixture.summary.title },
    update: {},
  });
  for (const article of fixture.articles) {
    await db.newsSource.upsert({
      where: { id: article.sourceId },
      create: {
        id: article.sourceId,
        name: article.sourceName,
        feedUrl: 'https://example.invalid/' + article.sourceId + '.xml',
        language: article.language,
        active: false,
      },
      update: {},
    });
    const record = {
      sourceId: article.sourceId,
      storyId: fixture.summary.storyId,
      guid: article.id,
      url: article.url,
      title: article.title,
      summary: article.summary,
      publishedAt: new Date(article.publishedAt),
      origin: 'fixture',
    };
    await db.article.upsert({
      where: { id: article.id },
      create: { id: article.id, ...record },
      update: record,
    });
  }
}
