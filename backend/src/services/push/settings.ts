import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountActor } from '../../db/actor.js';
import { config } from '../../config.js';
import { pushCategoriesSchema, pushSettingsPatchSchema } from '../../api/push-types.js';
import { getPreferences, persistPreferencesTransaction } from '../preferences.js';
import { evaluateFeature } from '../flags/index.js';
import { invalidateDeviceFeeds } from '../device-feed-updates.js';
import { pushConfigured } from './configuration.js';
import { defaultPushCategories, pushNotice, pushCategory } from './policy.js';
export async function pushAvailability(userId?: string) {
  const rule = await evaluateFeature('integration.web-push', userId ? { userId } : undefined);
  const reason = !pushConfigured()
    ? ('NOT_CONFIGURED' as const)
    : rule.decision.enabled && rule.decision.available
      ? null
      : rule.decision.reason === 'FLAGS_UNAVAILABLE'
        ? ('FLAGS_UNAVAILABLE' as const)
        : ('FEATURE_DISABLED' as const);
  return { available: reason === null, reason, stale: rule.stale };
}
export async function userPushCategories(userId: string) {
  const row = await db.pushPreference.findUnique({ where: { userId } });
  return row ? pushCategoriesSchema.parse(row.categories) : defaultPushCategories();
}
export async function pushSettings(userId: string) {
  const [preferences, row, rule] = await Promise.all([
    getPreferences(userId),
    db.pushPreference.findUnique({ where: { userId } }),
    pushAvailability(userId),
  ]);
  return {
    categories: row ? pushCategoriesSchema.parse(row.categories) : defaultPushCategories(),
    quietHours: preferences.notifications.quietHours,
    timezone: preferences.location.timezone,
    vapidPublicKey: rule.available ? config.VAPID_PUBLIC_KEY : null,
    ...rule,
    notice: pushNotice,
    updatedAt: (row?.updatedAt ?? new Date()).toISOString(),
  };
}
export async function savePushSettings(userId: string, input: unknown) {
  const patch = pushSettingsPatchSchema.parse(input),
    prepared = await getPreferences(userId);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, { userId });
      const row = await tx.pushPreference.findUnique({ where: { userId } }),
        categories = {
          ...(row ? pushCategoriesSchema.parse(row.categories) : defaultPushCategories()),
          ...patch.categories,
        };
      if (patch.quietHours) {
        const preferences = await getPreferences(userId, tx, prepared);
        preferences.notifications.quietHours = patch.quietHours;
        await persistPreferencesTransaction(tx, userId, preferences);
      }
      await tx.pushPreference.upsert({
        where: { userId },
        create: { userId, categories },
        update: { categories },
      });
      const pending = await tx.pushDelivery.findMany({
        where: { notification: { userId }, status: { in: ['queued', 'sending'] } },
        select: { id: true, notification: { select: { type: true } } },
        take: 1000,
      });
      const cancelled = pending
        .filter((item) => !categories[pushCategory(item.notification.type)])
        .map((item) => item.id);
      if (cancelled.length)
        await tx.pushDelivery.updateMany({
          where: { id: { in: cancelled } },
          data: {
            status: 'cancelled',
            leaseToken: null,
            leaseUntil: null,
            completedAt: new Date(),
          },
        });
    }),
  );
  await invalidateDeviceFeeds('preferences', userId);
  return pushSettings(userId);
}
