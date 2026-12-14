import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountActor } from '../../db/actor.js';
import { getPreferences } from '../preferences.js';
import { quietUntil } from '../notification-email.js';
import { pushAvailability, userPushCategories } from './settings.js';
import { pushConfigured, pushOrigin } from './configuration.js';
import { notificationPushPayload, pushCategory } from './policy.js';
import { pushProvider, type PushResult } from './provider.js';
import { withFeatureSubject } from '../flags/index.js';
import { logger } from '../../logger.js';

export async function enqueuePush(notificationId: string, userId: string, now = new Date()) {
  if (!(await pushAvailability(userId)).available) return { queued: 0 };
  const [notice, preferences, categories] = await Promise.all([
    db.notification.findFirst({
      where: { id: notificationId, userId, readAt: null },
      include: { user: { select: { disabledAt: true } } },
    }),
    getPreferences(userId),
    userPushCategories(userId),
  ]);
  if (
    !notice ||
    notice.user.disabledAt ||
    !categories[pushCategory(notice.type)] ||
    +notice.createdAt + 86400000 <= +now
  )
    return { queued: 0 };
  const quiet = quietUntil(
    preferences.location.timezone,
    preferences.notifications.quietHours,
    now,
  );
  const nextAttemptAt = quiet ?? now;
  const expiresAt = new Date(+notice.createdAt + 86400000);
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, { userId });
      const subscriptions = await tx.pushSubscription.findMany({
        where: {
          userId,
          origin: pushOrigin(),
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        take: 10,
      });
      const existing = new Set(
        (
          await tx.pushDelivery.findMany({
            where: { notificationId },
            select: { subscriptionId: true },
          })
        ).map((item) => item.subscriptionId),
      );
      let queued = 0;
      for (const subscription of subscriptions) {
        if (existing.has(subscription.id)) continue;
        await tx.pushDelivery.create({
          data: {
            notificationId,
            subscriptionId: subscription.id,
            revision: subscription.revision,
            nextAttemptAt,
            deferredForQuiet: Boolean(quiet),
            expiresAt,
          },
        });
        queued++;
      }
      return { queued };
    }),
  );
}

export async function deliverQueuedPush(now = new Date()) {
  if (!pushConfigured()) return { sent: 0, failed: 0, cancelled: 0 };
  const started = performance.now(),
    rows = await db.pushDelivery.findMany({
      where: {
        status: { in: ['queued', 'sending'] },
        nextAttemptAt: { lte: now },
        subscription: { origin: pushOrigin() },
        OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
      },
      orderBy: { nextAttemptAt: 'asc' },
      take: 20,
    });
  let sent = 0,
    failed = 0,
    cancelled = 0;
  for (const candidate of rows) {
    if (performance.now() - started > 55000) break;
    const claimAt = new Date(Math.max(+now, Date.now())),
      leaseToken = randomUUID(),
      leaseUntil = new Date(+claimAt + 60000);
    const claimed = await databaseWrite(() =>
      db.pushDelivery.updateMany({
        where: {
          id: candidate.id,
          status: candidate.status,
          attempts: candidate.attempts,
          nextAttemptAt: candidate.nextAttemptAt,
          OR: [{ leaseUntil: null }, { leaseUntil: { lte: claimAt } }],
        },
        data: { status: 'sending', leaseToken, leaseUntil, nextAttemptAt: leaseUntil },
      }),
    );
    if (!claimed.count) continue;
    const row = await db.pushDelivery.findFirst({
      where: { id: candidate.id, leaseToken, status: 'sending' },
      include: {
        subscription: true,
        notification: { include: { user: { select: { disabledAt: true } } } },
      },
    });
    if (!row) continue;
    const userId = row.notification.userId,
      categories = await userPushCategories(userId),
      rule = await pushAvailability(userId);
    const obsolete =
      row.subscription.userId !== userId ||
      row.subscription.revision !== row.revision ||
      row.subscription.origin !== pushOrigin() ||
      Boolean(row.notification.user.disabledAt) ||
      Boolean(row.notification.readAt) ||
      +row.expiresAt <= +claimAt ||
      Boolean(row.subscription.expiresAt && +row.subscription.expiresAt <= +claimAt) ||
      !categories[pushCategory(row.notification.type)] ||
      !rule.available;
    if (obsolete) {
      await databaseWrite(() =>
        db.pushDelivery.updateMany({
          where: { id: row.id, status: 'sending', leaseToken },
          data: { status: 'cancelled', completedAt: claimAt, leaseToken: null, leaseUntil: null },
        }),
      );
      cancelled++;
      continue;
    }
    const preferences = await getPreferences(userId),
      quiet = quietUntil(
        preferences.location.timezone,
        preferences.notifications.quietHours,
        claimAt,
      );
    if (quiet) {
      await databaseWrite(() =>
        db.pushDelivery.updateMany({
          where: { id: row.id, status: 'sending', leaseToken },
          data: {
            status: 'queued',
            nextAttemptAt: quiet,
            deferredForQuiet: true,
            leaseToken: null,
            leaseUntil: null,
          },
        }),
      );
      continue;
    }
    const payload = await withFeatureSubject({ userId }, async () => {
      try {
        return notificationPushPayload(row.notification);
      } catch {
        return null;
      }
    });
    const attempts = row.attempts + 1;
    const fenced = await databaseWrite(() =>
      db.pushDelivery.updateMany({
        where: {
          id: row.id,
          status: 'sending',
          leaseToken,
          subscription: { revision: row.revision, userId },
          notification: { readAt: null, user: { disabledAt: null } },
        },
        data: { attempts, deferredForQuiet: false },
      }),
    );
    if (!fenced.count) continue;
    let result: PushResult = { kind: 'failed' };
    if (payload)
      try {
        result = await pushProvider.send(
          row.subscription,
          JSON.stringify(payload),
          Math.ceil((+row.expiresAt - +claimAt) / 1000),
        );
      } catch {
        result = { kind: 'failed' };
      }
    if (result.kind === 'expired') {
      await databaseWrite(() =>
        db.pushSubscription.deleteMany({
          where: { id: row.subscriptionId, revision: row.revision, userId },
        }),
      );
      cancelled++;
      continue;
    }
    const actualAttempts =
      result.kind === 'rate-limited' && result.attempted === false ? row.attempts : attempts;
    const status = result.kind === 'accepted' ? 'sent' : actualAttempts >= 5 ? 'failed' : 'queued';
    const nextAttemptAt = new Date(
      +claimAt +
        (result.kind === 'rate-limited'
          ? result.retryAfterMs
          : Math.min(3600000, 60000 * 2 ** attempts)),
    );
    await databaseWrite(() =>
      db.$transaction(async (tx) => {
        const completed = await tx.pushDelivery.updateMany({
          where: { id: row.id, status: 'sending', leaseToken },
          data: {
            status,
            attempts: actualAttempts,
            nextAttemptAt,
            completedAt: status === 'queued' ? null : claimAt,
            leaseToken: null,
            leaseUntil: null,
          },
        });
        if (!completed.count) return;
        await tx.pushSubscription.updateMany({
          where: { id: row.subscriptionId, revision: row.revision, userId },
          data:
            result.kind === 'accepted'
              ? { lastSuccessAt: claimAt, lastErrorCode: null }
              : { lastErrorCode: result.kind === 'rate-limited' ? 'RATE_LIMITED' : 'FAILED' },
        });
      }),
    );
    if (result.kind === 'accepted') sent++;
    else if (!(result.kind === 'rate-limited' && result.attempted === false)) {
      failed++;
      logger.warn(
        { deliveryId: row.id, attempts },
        'Web Push provider did not accept the notification',
      );
    }
  }
  return { sent, failed, cancelled };
}
