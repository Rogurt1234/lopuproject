import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountAdministration } from '../../db/administration-lock.js';
import { AppError } from '../../lib/errors.js';
import { requestContext } from '../../lib/request-context.js';
import { closeUserStreams } from '../stream.js';
import { invalidateFeatureRules } from '../flags/index.js';
import { metadata } from './common.js';

export async function adminMode(userId: string) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      role: true,
      emailVerified: true,
      disabledAt: true,
      preferences: { select: { adminModeEnabled: true } },
    },
  });
  if (user.role !== 'admin' || !user.emailVerified || user.disabledAt)
    throw new AppError(403, 'FORBIDDEN', 'A verified administrator is required.');
  return { adminModeEnabled: user.preferences?.adminModeEnabled ?? true, ...metadata() };
}
export async function setAdminMode(userId: string, enabled: boolean) {
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: { preferences: true },
      });
      if (user.role !== 'admin' || !user.emailVerified || user.disabledAt)
        throw new AppError(403, 'FORBIDDEN', 'A verified administrator is required.');
      const before = user.preferences?.adminModeEnabled ?? true;
      if (!user.preferences)
        throw new AppError(409, 'PREFERENCES_REQUIRED', 'Save account preferences first.');
      await tx.preferences.update({
        where: { userId },
        data: { adminModeEnabled: enabled, revision: { increment: 1 } },
      });
      await tx.adminAudit.create({
        data: {
          actorId: userId,
          method: 'PUT',
          action: 'admin-mode.change',
          targetType: 'preferences',
          targetId: userId,
          requestId: requestContext.getStore()?.requestId ?? 'admin-mode',
          before: { adminModeEnabled: before },
          after: { adminModeEnabled: enabled },
          status: 200,
          finishedAt: new Date(),
        },
      });
    }),
  );
  invalidateFeatureRules();
  closeUserStreams(userId);
  return { adminModeEnabled: enabled, ...metadata() };
}
