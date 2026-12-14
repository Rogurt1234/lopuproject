import type { PushSubscription } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountActor } from '../../db/actor.js';
import { AppError } from '../../lib/errors.js';
import { dataMeta } from '../../lib/data.js';
import { pushSubscriptionInputSchema, pushSubscriptionSchema } from '../../api/push-types.js';
import { pushService, validPushPoint, pushOrigin } from './configuration.js';
import { pushAvailability } from './settings.js';
export function pushSubscriptionDto(row: PushSubscription) {
  return pushSubscriptionSchema.parse({
    id: row.id,
    service: pushService(row.endpoint),
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    lastSuccessAt: row.lastSuccessAt?.toISOString() ?? null,
    lastErrorCode: row.lastErrorCode,
    active: !row.expiresAt || +row.expiresAt > Date.now(),
  });
}
export async function listPushSubscriptions(userId: string) {
  return {
    subscriptions: (
      await db.pushSubscription.findMany({
        where: { userId, origin: pushOrigin() },
        orderBy: { createdAt: 'desc' },
        take: 10,
      })
    ).map(pushSubscriptionDto),
    ...dataMeta(),
  };
}
export async function registerPushSubscription(userId: string, input: unknown) {
  const body = pushSubscriptionInputSchema.parse(input),
    auth = Buffer.from(body.keys.auth, 'base64url');
  if (
    !pushService(body.endpoint) ||
    !validPushPoint(body.keys.p256dh) ||
    auth.length !== 16 ||
    auth.toString('base64url') !== body.keys.auth ||
    (body.expirationTime !== undefined &&
      body.expirationTime !== null &&
      body.expirationTime <= Date.now())
  )
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid or expired push subscription.');
  if (!(await pushAvailability(userId)).available)
    throw new AppError(503, 'PUSH_DISABLED', 'Web Push is unavailable.');
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, { userId });
      const existing = await tx.pushSubscription.findUnique({ where: { endpoint: body.endpoint } });
      if (existing && (existing.userId !== userId || existing.origin !== pushOrigin()))
        throw new AppError(
          409,
          'SUBSCRIPTION_IN_USE',
          'Subscription already belongs to another account.',
        );
      if (!existing && (await tx.pushSubscription.count({ where: { userId } })) >= 10)
        throw new AppError(
          409,
          'PUSH_SUBSCRIPTION_LIMIT',
          'At most ten push subscriptions are supported.',
        );
      if (existing)
        await tx.pushDelivery.updateMany({
          where: { subscriptionId: existing.id, status: { in: ['queued', 'sending'] } },
          data: {
            status: 'cancelled',
            leaseToken: null,
            leaseUntil: null,
            completedAt: new Date(),
          },
        });
      return tx.pushSubscription.upsert({
        where: { endpoint: body.endpoint },
        create: {
          userId,
          origin: pushOrigin(),
          endpoint: body.endpoint,
          ...body.keys,
          expiresAt: body.expirationTime ? new Date(body.expirationTime) : null,
        },
        update: {
          ...body.keys,
          expiresAt: body.expirationTime ? new Date(body.expirationTime) : null,
          lastSeenAt: new Date(),
          lastErrorCode: null,
          revision: { increment: 1 },
        },
      });
    }),
  );
  return { id: row.id };
}
export async function deletePushSubscription(userId: string, id: string) {
  await databaseWrite(() =>
    db.pushSubscription.deleteMany({ where: { id, userId, origin: pushOrigin() } }),
  );
}
