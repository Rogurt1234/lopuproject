import type { PushDelivery } from '@prisma/client';
import { pushDeliverySchema } from '../../api/push-types.js';
export const pushDeliveryDto = (row: PushDelivery) =>
  pushDeliverySchema.parse({
    notificationId: row.notificationId,
    subscriptionId: row.subscriptionId,
    status: row.status,
    attempts: row.attempts,
    nextAttemptAt: row.nextAttemptAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  });
