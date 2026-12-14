import type { Prisma, Article, Device } from '@prisma/client';
import type { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { AppError } from '../lib/errors.js';
import { normalizeTitle } from '../lib/news-normalization.js';
import { deviceFeedSchema, engagementSchema } from '../api/device-types.js';
import type { RankArticle } from './news-ranking.js';
import { invalidateDeviceFeeds } from './device-feed-updates.js';
export const decayWeight = (weight: number, updatedAt: Date, now = Date.now()) =>
  weight * 2 ** (-Math.max(0, now - +updatedAt) / (14 * 86400000));
export function learningKeys(a: Pick<Article, 'category' | 'sourceId' | 'title'>) {
  return [
    { kind: 'category', value: a.category },
    { kind: 'source', value: a.sourceId },
    ...[
      ...new Set(
        normalizeTitle(a.title)
          .split(' ')
          .filter((w) => w.length >= 5),
      ),
    ]
      .slice(0, 6)
      .map((value) => ({ kind: 'keyword', value })),
  ];
}
export async function learnedBoost(userId: string) {
  const weights = await db.interestWeight.findMany({ where: { userId } }),
    byKey = new Map(
      weights.map((w) => [w.kind + ':' + w.value, decayWeight(w.weight, w.updatedAt)]),
    );
  return (a: RankArticle) =>
    Math.max(
      0.25,
      Math.min(
        3,
        1 + learningKeys(a).reduce((s, k) => s + (byKey.get(k.kind + ':' + k.value) ?? 0), 0) / 30,
      ),
    );
}
export async function applyInterest(
  tx: Prisma.TransactionClient,
  userId: string,
  article: Pick<Article, 'category' | 'sourceId' | 'title'>,
  delta: number,
) {
  for (const k of learningKeys(article)) {
    const key = { userId, ...k },
      old = await tx.interestWeight.findUnique({ where: { userId_kind_value: key } }),
      weight = Math.max(
        -20,
        Math.min(20, (old ? decayWeight(old.weight, old.updatedAt) : 0) + delta),
      );
    await tx.interestWeight.upsert({
      where: { userId_kind_value: key },
      create: { ...key, weight, updatedAt: new Date() },
      update: { weight, updatedAt: new Date() },
    });
  }
}
export function mayRepeat(
  shown: { shownAt: Date; outletCount: number; importance: number; isBreaking: boolean } | null,
  now: { outletCount: number; importance: number; isBreaking: boolean },
  at = Date.now(),
) {
  return (
    !shown ||
    at - +shown.shownAt >= 6 * 3600000 ||
    (now.isBreaking && !shown.isBreaking) ||
    now.outletCount - shown.outletCount >= 2 ||
    now.importance - shown.importance >= 20
  );
}
export async function acceptEngagement(device: Device, input: z.infer<typeof engagementSchema>) {
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  const plans = await db.devicePlan.findMany({
      where: {
        deviceId: device.id,
        generation: device.generation,
        expiresAt: { gte: new Date(Date.now() - 24 * 3600000) },
      },
    }),
    scenes = new Map(
      plans.flatMap((p) => deviceFeedSchema.parse(p.payload).scenes).map((s) => [s.id, s]),
    );
  for (const e of input.events) {
    if (
      Date.parse(e.occurredAt) > Date.now() + 60000 ||
      Date.parse(e.occurredAt) < Date.now() - 86400000
    )
      throw new AppError(400, 'EVENT_TIME_INVALID', 'Engagement must be within the last 24 hours.');
    const scene = scenes.get(e.sceneId);
    if (!scene || (e.articleId && !scene.articleIds.includes(e.articleId)))
      throw new AppError(400, 'SCENE_INVALID', 'Unknown scene or article.');
  }
  const result = await databaseWrite(() =>
    db.$transaction(
      async (tx) => {
        const current = await tx.device.findUniqueOrThrow({ where: { id: device.id } });
        if (current.ownerId !== device.ownerId || current.generation !== device.generation)
          throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
        let accepted = 0,
          learned = false,
          duplicates = 0;
        for (const e of input.events) {
          const prior = await tx.deviceEngagement.findUnique({ where: { id: e.id } });
          if (prior) {
            if (prior.deviceId !== device.id)
              throw new AppError(400, 'EVENT_ID_CONFLICT', 'Event ID is already in use.');
            duplicates++;
            continue;
          }
          const scene = scenes.get(e.sceneId)!,
            articleId = e.articleId ?? scene.articleIds[0],
            article = articleId ? await tx.article.findUnique({ where: { id: articleId } }) : null;
          await tx.deviceEngagement.create({
            data: {
              id: e.id,
              type: e.type,
              sceneId: e.sceneId,
              articleId: articleId ?? null,
              deviceId: device.id,
              generation: device.generation,
              occurredAt: new Date(e.occurredAt),
            },
          });
          if (article) {
            const world = article.storyId
              ? await tx.worldEvent.findUnique({ where: { storyId: article.storyId } })
              : null;
            if (e.type === 'scene.shown') {
              const storyKey = article.storyId ?? article.id;
              await tx.deviceShown.upsert({
                where: {
                  deviceId_generation_storyKey: {
                    deviceId: device.id,
                    generation: device.generation,
                    storyKey,
                  },
                },
                create: {
                  deviceId: device.id,
                  generation: device.generation,
                  storyKey,
                  shownAt: new Date(e.occurredAt),
                  outletCount: world?.outletCount ?? 1,
                  importance: world?.importance ?? 0,
                  isBreaking: world?.isBreaking ?? false,
                },
                update: {
                  shownAt: new Date(e.occurredAt),
                  outletCount: world?.outletCount ?? 1,
                  importance: world?.importance ?? 0,
                  isBreaking: world?.isBreaking ?? false,
                },
              });
            }
            const delta =
              e.type === 'show-more'
                ? 2
                : e.type === 'tap'
                  ? 1
                  : e.type === 'show-less'
                    ? -4
                    : e.type === 'swipe-away' && e.durationMs !== undefined && e.durationMs <= 2000
                      ? -0.5
                      : e.type === 'qr.scanned'
                        ? 3
                        : 0;
            if (e.type === 'qr.scanned') {
              const scanned = await tx.shortLink.updateMany({
                where: {
                  deviceId: device.id,
                  generation: device.generation,
                  articleId: article.id,
                  scannedAt: null,
                },
                data: { scannedAt: new Date() },
              });
              if (scanned.count) {
                await applyInterest(tx, device.ownerId!, article, delta);
                learned = true;
              }
            } else if (delta) {
              await applyInterest(tx, device.ownerId!, article, delta);
              learned = true;
            }
          }
          accepted++;
        }
        return { accepted, duplicates, learned };
      },
      { timeout: 30000, maxWait: 30000 },
    ),
  );
  if (result.learned) await invalidateDeviceFeeds('engagement', device.ownerId);
  return { accepted: result.accepted, duplicates: result.duplicates };
}
