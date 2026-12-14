import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import fixture from './data/v22-coverage.json' with { type: 'json' };
export async function loadCoverageFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Coverage fixtures require explicit non-production mock mode.');
  const data = fixture.coverage;
  await db.storyMerge.deleteMany({ where: { id: data.storyId } });
  await db.story.upsert({
    where: { id: data.storyId },
    create: { id: data.storyId, title: data.title },
    update: {},
  });
  for (const outlet of data.outlets)
    for (const headline of outlet.headlines) {
      await db.newsSource.upsert({
        where: { id: headline.sourceId },
        create: {
          id: headline.sourceId,
          name: headline.sourceName,
          feedUrl: 'https://example.invalid/' + headline.sourceId + '.xml',
          language: headline.language ?? 'en',
          countryIso2: outlet.countryIso2,
          active: false,
        },
        update: {},
      });
      const record = {
        storyId: data.storyId,
        sourceId: headline.sourceId,
        guid: headline.articleId,
        url: headline.url,
        title: headline.title,
        summary: '',
        publishedAt: new Date(headline.publishedAt),
        publishedAtEstimated: headline.publishedAtEstimated,
        firstSeenAt: new Date(headline.firstSeenAt),
        origin: 'fixture',
      };
      await db.article.upsert({
        where: { id: headline.articleId },
        create: { id: headline.articleId, ...record },
        update: record,
      });
    }
}
