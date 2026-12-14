import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { dataMeta } from '../../lib/data.js';
import { lockAccountAdministration } from '../../db/administration-lock.js';
import {
  emailNotice,
  emailOrigin,
  readUnsubscribeToken,
  recipientHash,
  suppressionExpiry,
} from './policy.js';
import { getPreferences, persistPreferencesTransaction } from '../preferences.js';
import { invalidateDeviceFeeds } from '../device-feed-updates.js';
import { invalidateEmailReports } from './report.js';
import { AppError } from '../../lib/errors.js';
export function unsubscribePreview(token: string) {
  return {
    category: readUnsubscribeToken(token).category,
    canUnsubscribe: true as const,
    notice: emailNotice,
    ...dataMeta(),
  };
}
export async function unsubscribeEmail(token: string) {
  const { email, category } = readUnsubscribeToken(token),
    hash = recipientHash(email),
    origin = emailOrigin();
  const preparedUser = await db.user.findUnique({ where: { email }, select: { id: true } });
  const prepared = preparedUser ? await getPreferences(preparedUser.id) : undefined;
  const userId = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      const user = await tx.user.findUnique({ where: { email }, select: { id: true } });
      await tx.emailSuppression.upsert({
        where: { origin_recipientHash_category: { origin, recipientHash: hash, category } },
        create: {
          origin,
          recipientHash: hash,
          category,
          reason: 'unsubscribe',
          userId: user?.id,
          expiresAt: suppressionExpiry(),
        },
        update: { expiresAt: suppressionExpiry(), userId: user?.id },
      });
      if (user) {
        if (user.id !== preparedUser?.id)
          throw new AppError(409, 'CONFLICT', 'Account changed; retry this email action.');
        const current = await getPreferences(user.id, tx, prepared);
        if (category === 'alerts' || category === 'digest') {
          if (category === 'alerts') current.notifications.emailEnabled = false;
          else {
            current.notifications.digest.enabled = false;
            current.digestEmailEnabled = false;
          }
          await persistPreferencesTransaction(tx, user.id, current);
        }
        const previous = await tx.emailPreference.findUnique({ where: { userId: user.id } });
        const categories = {
          alerts: category === 'alerts' ? false : current.notifications.emailEnabled,
          digest: category === 'digest' ? false : current.digestEmailEnabled,
          invites: previous?.invites ?? true,
          weeklyRecap: previous?.weeklyRecap ?? false,
          [category]: false,
        };
        await tx.emailPreference.upsert({
          where: { userId: user.id },
          create: { userId: user.id, ...categories },
          update: categories,
        });
      }
      return user?.id;
    }),
  );
  if (userId) await invalidateDeviceFeeds('preferences', userId);
  await invalidateEmailReports();
  return { category, unsubscribed: true as const, ...dataMeta() };
}
