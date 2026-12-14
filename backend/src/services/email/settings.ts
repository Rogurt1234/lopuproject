import type { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountActor } from '../../db/actor.js';
import { config } from '../../config.js';
import { emailSettingsPatchSchema, type EmailCategory } from '../../api/email-types.js';
import { getPreferences, persistPreferencesTransaction } from '../preferences.js';
import { evaluateFeature } from '../flags/index.js';
import { invalidateDeviceFeeds } from '../device-feed-updates.js';
import type { PreferencesDocument } from '../../api/preferences-types.js';
import { emailNotice, emailOrigin, recipientHash } from './policy.js';
export async function emailAvailability(userId?: string) {
  const rule = await evaluateFeature('integration.email', userId ? { userId } : undefined);
  const reason =
    !config.SMTP_HOST || !config.SMTP_FROM
      ? ('NOT_CONFIGURED' as const)
      : rule.decision.enabled && rule.decision.available
        ? null
        : rule.decision.reason === 'FLAGS_UNAVAILABLE'
          ? ('FLAGS_UNAVAILABLE' as const)
          : ('FEATURE_DISABLED' as const);
  return { available: reason === null, reason, stale: rule.stale };
}
export async function emailCategorySettings(
  userId: string,
  client: Pick<Prisma.TransactionClient, 'preferences' | 'emailPreference'> = db,
  prepared?: PreferencesDocument,
) {
  const [p, row] = await Promise.all([
    getPreferences(userId, client, prepared),
    client.emailPreference.findUnique({ where: { userId } }),
  ]);
  return {
    digest: p.digestEmailEnabled,
    alerts: p.notifications.emailEnabled,
    invites: row?.invites ?? true,
    weeklyRecap: row?.weeklyRecap ?? false,
  };
}
export async function emailSettings(userId: string) {
  const [categories, user, row, rule] = await Promise.all([
    emailCategorySettings(userId),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } }),
    db.emailPreference.findUnique({ where: { userId } }),
    emailAvailability(userId),
  ]);
  const block = await db.emailSuppression.findFirst({
    where: {
      origin: emailOrigin(),
      recipientHash: recipientHash(user.email),
      category: 'all',
      expiresAt: { gt: new Date() },
    },
  });
  return {
    categories,
    suppressed: Boolean(block),
    available: rule.available && !block,
    reason: block
      ? block.reason === 'complaint'
        ? ('COMPLAINT' as const)
        : ('HARD_BOUNCE' as const)
      : rule.reason,
    notice: emailNotice,
    updatedAt: (row?.updatedAt ?? new Date()).toISOString(),
    stale: rule.stale,
  };
}
export async function saveEmailSettings(userId: string, input: unknown) {
  const patch = emailSettingsPatchSchema.parse(input).categories;
  const prepared = await getPreferences(userId);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, { userId });
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true },
      });
      const categories = { ...(await emailCategorySettings(userId, tx, prepared)), ...patch };
      if (patch.digest !== undefined || patch.alerts !== undefined) {
        const document = await getPreferences(userId, tx, prepared);
        document.notifications.emailEnabled = categories.alerts;
        document.notifications.digest.enabled = categories.digest;
        if (categories.digest) document.notifications.digest.channel = 'email';
        document.digestEmailEnabled = categories.digest;
        await persistPreferencesTransaction(tx, userId, document);
      }
      await tx.emailPreference.upsert({
        where: { userId },
        create: { userId, ...categories },
        update: categories,
      });
      const enabled = Object.entries(patch)
        .filter(([, value]) => value)
        .map(([key]) => key);
      if (enabled.length)
        await tx.emailSuppression.deleteMany({
          where: {
            origin: emailOrigin(),
            recipientHash: recipientHash(user.email),
            category: { in: enabled },
            reason: 'unsubscribe',
          },
        });
    }),
  );
  await invalidateDeviceFeeds('preferences', userId);
  return emailSettings(userId);
}
export async function recipientAllowed(email: string, category: EmailCategory | null) {
  const now = new Date(),
    hash = recipientHash(email);
  if (
    await db.emailSuppression.findFirst({
      where: {
        origin: emailOrigin(),
        recipientHash: hash,
        category: { in: category ? ['all', category] : ['all'] },
        expiresAt: { gt: now },
      },
      select: { id: true },
    })
  )
    return false;
  const user = await db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, disabledAt: true },
  });
  if (user?.disabledAt) return false;
  return !user || !category || (await emailCategorySettings(user.id))[category];
}
