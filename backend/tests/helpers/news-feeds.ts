import { db } from '../../src/db/client.js';

export async function recordSuccessfulFeedFetches() {
  const sources = await db.newsSource.findMany({ where: { active: true }, select: { id: true } });
  const finishedAt = new Date();
  await db.feedFetch.createMany({
    data: sources.map(({ id }) => ({ sourceId: id, status: 'success', finishedAt })),
  });
}
