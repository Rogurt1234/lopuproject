import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import { dataOrigin } from '../lib/data.js';
import { writeCache } from './cache.js';
import { newsFeedsStale } from './feed-health.js';

export type ProjectionKind = 'stories' | 'events';
export { projectionStoryOrigin } from '../lib/data.js';
const attemptSchema = z
  .object({
    version: z.literal(1),
    attemptId: z.uuid(),
    asOf: z.iso.datetime({ offset: true }),
  })
  .strict();
type ProjectionAttempt = z.infer<typeof attemptSchema>;
const origin = () => 'real' as const;
export const projectionKey = (kind: ProjectionKind, stage: 'attempt' | 'completed') =>
  `system:news-projection:${origin()}:${kind}:${stage}`;

export async function beginProjection(kind: ProjectionKind, asOf: Date) {
  const attempt = attemptSchema.parse({
    version: 1,
    attemptId: randomUUID(),
    asOf: asOf.toISOString(),
  });
  await writeCache(projectionKey(kind, 'attempt'), attempt, 365 * 86400_000, origin());
  return attempt;
}
export async function completeProjection(kind: ProjectionKind, attempt: ProjectionAttempt) {
  await writeCache(projectionKey(kind, 'completed'), attempt, 15 * 60_000, origin());
}
export async function projectionFreshness(kind: ProjectionKind, newestStored: Date | null) {
  const attemptedKey = projectionKey(kind, 'attempt'),
    completedKey = projectionKey(kind, 'completed');
  const [markers, lease, newestInput, upstreamStale] = await Promise.all([
    db.apiCache.findMany({
      where: { key: { in: [attemptedKey, completedKey] }, origin: origin() },
    }),
    db.jobLease.findUnique({ where: { name: 'story-clustering' }, select: { name: true } }),
    db.article.findFirst({
      where: { ...dataOrigin(), source: { active: true } },
      orderBy: { fetchedAt: 'desc' },
      select: { fetchedAt: true },
    }),
    newsFeedsStale(),
  ]);
  const completed = markers.find((row) => row.key === completedKey),
    attempted = markers.find((row) => row.key === attemptedKey),
    last = attemptSchema.safeParse(completed?.payload),
    current = attemptSchema.safeParse(attempted?.payload);
  return {
    updatedAt:
      last.success && completed
        ? completed.fetchedAt.toISOString()
        : (newestStored ?? new Date()).toISOString(),
    stale:
      !last.success ||
      !current.success ||
      !completed ||
      last.data.attemptId !== current.data.attemptId ||
      completed.expiresAt.getTime() <= Date.now() ||
      Boolean(lease) ||
      upstreamStale ||
      Boolean(newestInput && newestInput.fetchedAt.getTime() > Date.parse(last.data.asOf)),
  };
}
