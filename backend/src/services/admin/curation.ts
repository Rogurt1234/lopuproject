import type { Prisma, StoryCuration } from '@prisma/client';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { curationInput, curationSchema } from '../../api/admin-types.js';
import { adminPage, metadata, requireCurrentAdmin, validExpiry } from './common.js';
import { finishAdminAudit } from './audit.js';
import { randomUUID } from 'node:crypto';
import { config } from '../../config.js';
import { runBackgroundJob } from '../../lib/job-context.js';
import { logger } from '../../logger.js';
import { invalidateNewsRankings } from '../news-ranking-revision.js';
import { projectionStoryOrigin } from '../../lib/data.js';

export const visibleArticleWhere = (): Prisma.ArticleWhereInput => ({
  NOT: { story: { is: { curation: { is: { mode: 'hide', expiresAt: { gt: new Date() } } } } } },
});
export const visibleEventWhere = (): Prisma.WorldEventWhereInput => ({
  NOT: { story: { is: { curation: { is: { mode: 'hide', expiresAt: { gt: new Date() } } } } } },
});
export const visibleStoryWhere = (): Prisma.StoryWhereInput => ({
  NOT: { curation: { is: { mode: 'hide', expiresAt: { gt: new Date() } } } },
});
export const curationDto = (row: StoryCuration) =>
  curationSchema.parse({
    storyId: row.storyId,
    mode: row.mode,
    priority: row.priority,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  });
export async function activeCurations() {
  return db.storyCuration.findMany({
    where: { expiresAt: { gt: new Date() } },
    orderBy: { storyId: 'asc' },
  });
}
export async function curatedStories(value: unknown) {
  const query = adminPage.parse(value);
  if (
    query.cursor &&
    !(await db.storyCuration.findUnique({
      where: { storyId: query.cursor },
      select: { storyId: true },
    }))
  )
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown curation cursor.');
  const rows = await db.storyCuration.findMany({
    where: query.cursor ? { storyId: { gt: query.cursor } } : {},
    orderBy: { storyId: 'asc' },
    take: query.limit + 1,
  });
  return {
    items: rows.slice(0, query.limit).map(curationDto),
    nextCursor: rows.length > query.limit ? rows[query.limit - 1]!.storyId : null,
    ...metadata(),
  };
}
async function invalidateCuration(tx: Prisma.TransactionClient) {
  const key = 'device:feed-revision:global',
    now = new Date(),
    data = {
      payload: { revision: randomUUID() },
      origin: 'real',
      fetchedAt: now,
      expiresAt: new Date(+now + 30 * 86400000),
    };
  await tx.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
  await invalidateNewsRankings(tx);
  await tx.devicePlan.updateMany({
    where: { expiresAt: { gt: new Date() } },
    data: { expiresAt: new Date(0) },
  });
}
export async function saveCuration(
  actorId: string,
  storyId: string,
  value: unknown,
  auditId?: string,
) {
  const input = curationInput.parse(value),
    expiresAt = validExpiry(input.expiresAt, 30 * 86400000);
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const alias = await tx.storyMerge.findUnique({ where: { id: storyId } });
      const id = alias?.canonicalId ?? storyId;
      if (!(await tx.story.findUnique({ where: { id }, select: { id: true } })))
        throw new AppError(404, 'STORY_NOT_FOUND', 'Story not found.');
      const result = await tx.storyCuration.upsert({
        where: { storyId: id },
        create: { storyId: id, actorId, ...input, expiresAt },
        update: { actorId, ...input, expiresAt },
      });
      await invalidateCuration(tx);
      await finishAdminAudit(tx, auditId, 200);
      return result;
    }),
  );
  notifyCuration();
  return { curation: curationDto(row), ...metadata() };
}
export async function removeCuration(actorId: string, storyId: string, auditId?: string) {
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const alias = await tx.storyMerge.findUnique({ where: { id: storyId } });
      const deleted = await tx.storyCuration.deleteMany({
        where: { storyId: alias?.canonicalId ?? storyId },
      });
      if (!deleted.count) throw new AppError(404, 'STORY_NOT_FOUND', 'Curated story not found.');
      await invalidateCuration(tx);
      await finishAdminAudit(tx, auditId, 204);
    }),
  );
  notifyCuration();
}
function notifyCuration() {
  setImmediate(
    () =>
      void runBackgroundJob('curation-notify', async () => {
        await (await import('../device-feed-updates.js')).invalidateDeviceFeeds('news');
      }).catch((error: unknown) =>
        logger.warn(
          { err: error },
          'Curation saved; feed invalidation notification will be recovered by polling',
        ),
      ),
  );
}
export async function mergeCurations(
  tx: Prisma.TransactionClient,
  canonical: string,
  discarded: string[],
) {
  const rows = await tx.storyCuration.findMany({
    where: { storyId: { in: [canonical, ...discarded] }, expiresAt: { gt: new Date() } },
  });
  rows.sort(
    (a, b) =>
      Number(b.mode === 'hide') - Number(a.mode === 'hide') ||
      b.priority - a.priority ||
      +b.updatedAt - +a.updatedAt,
  );
  const winner = rows[0];
  if (!winner) return;
  const { storyId: _storyId, ...data } = winner;
  data.expiresAt = new Date(
    Math.max(...rows.filter((row) => row.mode === winner.mode).map((row) => +row.expiresAt)),
  );
  await tx.storyCuration.upsert({
    where: { storyId: canonical },
    create: { storyId: canonical, ...data },
    update: data,
  });
}
export async function visibleNewsFeatureIds() {
  const hidden = await db.storyCuration.findMany({
    where: { mode: 'hide', expiresAt: { gt: new Date() } },
    select: { storyId: true, story: { select: { aliases: { select: { id: true } } } } },
  });
  const invalidOrigins =
    config.NODE_ENV !== 'test'
      ? await db.story.findMany({
          where: { NOT: projectionStoryOrigin() },
          select: { id: true, aliases: { select: { id: true } } },
        })
      : [];
  return new Set([
    ...hidden.flatMap((row) => [row.storyId, ...row.story.aliases.map((alias) => alias.id)]),
    ...invalidOrigins.flatMap((row) => [row.id, ...row.aliases.map((alias) => alias.id)]),
  ]);
}
export async function filterCuratedDigest<T extends { id: string }>(stories: T[]) {
  if (!stories.length) return stories;
  const hidden = await visibleNewsFeatureIds();
  return stories.filter((story) => !hidden.has(story.id));
}
export const newsFeatureVisible = (properties: Prisma.JsonValue, hidden: Set<string>) => {
  const parsed = z.object({ eventId: z.string() }).safeParse(properties);
  return !parsed.success || !hidden.has(parsed.data.eventId);
};
