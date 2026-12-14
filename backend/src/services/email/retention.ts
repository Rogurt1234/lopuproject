import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { invalidateEmailReports } from './report.js';
export async function emailRetention(now = new Date()) {
  const [receipts, deliveries, suppressions] = await databaseWrite(() =>
    db.$transaction([
      db.emailBounceReceipt.deleteMany({ where: { expiresAt: { lte: now } } }),
      db.emailDelivery.deleteMany({ where: { expiresAt: { lte: now } } }),
      db.emailSuppression.deleteMany({ where: { expiresAt: { lte: now } } }),
    ]),
  );
  if (deliveries.count || suppressions.count) await invalidateEmailReports();
  return {
    receipts: receipts.count,
    deliveries: deliveries.count,
    suppressions: suppressions.count,
  };
}
