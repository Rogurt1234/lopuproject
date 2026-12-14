import { db } from '../db/client.js';
import { visibleArticleWhere, visibleStoryWhere } from './admin/curation.js';
export async function visibleStoredStoryId(id: string, origin: 'real' | 'fixture') {
  const alias = await db.storyMerge.findUnique({ where: { id } }),
    row = await db.story.findFirst({
      where: { id: alias?.canonicalId ?? id, ...visibleStoryWhere() },
      select: { id: true },
    });
  if (
    !row ||
    !(await db.article.count({ where: { storyId: row.id, origin, ...visibleArticleWhere() } }))
  )
    return null;
  return row.id;
}
export async function visibleStoryArticleIds(
  storyId: string,
  origin: 'real' | 'fixture',
  ids: string[],
) {
  return (
    ids.length > 0 &&
    (await db.article.count({
      where: { id: { in: ids }, storyId, origin, ...visibleArticleWhere() },
    })) === ids.length
  );
}
