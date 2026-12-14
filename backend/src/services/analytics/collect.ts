import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountActor, type AccountActor } from '../../db/actor.js';
import { tokenHash } from '../account-security.js';
import { AppError } from '../../lib/errors.js';
import { analyticsCollectionRule } from './settings.js';
import { analyticsOrigin, analyticsPolicy, normalizeAnalytics } from './policy.js';
import { metadata } from '../admin/common.js';
export async function collectAnalytics(value: unknown, actor?: AccountActor, now = new Date()) {
  const input = normalizeAnalytics(value, now),
    rule = await analyticsCollectionRule(
      actor ? { userId: actor.userId, ...(actor.device ? { deviceId: actor.device.id } : {}) } : {},
    );
  const ignored = (reason: 'CONSENT_REQUIRED' | 'FEATURE_DISABLED' | 'FLAGS_UNAVAILABLE') => ({
    accepted: 0,
    ignored: input.units,
    duplicate: false,
    available: false,
    reason,
    ...metadata(),
    stale: rule.stale,
  });
  if (!rule.available) return ignored(rule.reason ?? 'FEATURE_DISABLED');
  const origin = analyticsOrigin(),
    key = tokenHash('analytics-batch\0' + input.batchId),
    countsHash = tokenHash('analytics-counts\0' + JSON.stringify(input.buckets));
  return databaseWrite(() =>
    db.$transaction(
      async (tx) => {
        if (actor) {
          await lockAccountActor(tx, actor);
          if (!(await tx.analyticsConsent.findUnique({ where: { userId: actor.userId } }))?.enabled)
            return ignored('CONSENT_REQUIRED');
        }
        await tx.administrationLock.upsert({
          where: { id: 'analytics-batches' },
          create: { id: 'analytics-batches', revision: 1 },
          update: { revision: { increment: 1 } },
        });
        const old = await tx.analyticsBatch.findUnique({ where: { origin_key: { origin, key } } });
        if (old && old.expiresAt > now) {
          if (old.countsHash !== countsHash)
            throw new AppError(
              409,
              'ANALYTICS_BATCH_CONFLICT',
              'The batch id was used for different counts.',
            );
          return {
            accepted: 0,
            ignored: 0,
            duplicate: true,
            available: true,
            reason: null,
            ...metadata(),
          };
        }
        if (old) await tx.analyticsBatch.delete({ where: { origin_key: { origin, key } } });
        await tx.analyticsBatch.create({
          data: {
            origin,
            key,
            countsHash,
            expiresAt: new Date(+now + analyticsPolicy.ledgerHours * 3600000),
          },
        });
        for (const bucket of input.buckets) {
          const { count, ...dimensions } = bucket;
          await tx.analyticsCounter.upsert({
            where: { origin_day_kind_feature_scene: { origin, ...dimensions } },
            create: { origin, ...dimensions, count: BigInt(count) },
            update: { count: { increment: BigInt(count) } },
          });
        }
        await tx.apiCache.deleteMany({ where: { key: { startsWith: 'analytics:trends:' } } });
        return {
          accepted: input.units,
          ignored: 0,
          duplicate: false,
          available: true,
          reason: null,
          ...metadata(),
        };
      },
      { timeout: 10000, maxWait: 10000 },
    ),
  );
}
