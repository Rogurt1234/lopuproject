import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
export async function cleanupPush(now = new Date()) {
  const [subscriptions, expired, removed] = await databaseWrite(() =>
    db.$transaction([
      db.pushSubscription.deleteMany({ where: { expiresAt: { lte: now } } }),
      db.pushDelivery.updateMany({
        where: { status: { in: ['queued', 'sending'] }, expiresAt: { lte: now } },
        data: { status: 'cancelled', leaseToken: null, leaseUntil: null, completedAt: now },
      }),
      db.pushDelivery.deleteMany({
        where: {
          status: { in: ['sent', 'failed', 'cancelled'] },
          completedAt: { lt: new Date(+now - 30 * 86400000) },
        },
      }),
    ]),
  );
  return { subscriptions: subscriptions.count, expired: expired.count, removed: removed.count };
}
