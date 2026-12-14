import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountActor, type AccountActor } from '../../db/actor.js';
import { evaluateFeature } from '../flags/index.js';
import { analyticsNotice } from './policy.js';
import type { FeatureSubject } from '../../api/feature-types.js';
export async function analyticsCollectionRule(subject?: FeatureSubject) {
  const result = await evaluateFeature('data.analytics', subject);
  return {
    available: result.decision.enabled && result.decision.available,
    reason:
      result.decision.enabled && result.decision.available
        ? null
        : result.decision.reason === 'FLAGS_UNAVAILABLE'
          ? ('FLAGS_UNAVAILABLE' as const)
          : ('FEATURE_DISABLED' as const),
    stale: result.stale,
  };
}
export async function analyticsSettings(actor: AccountActor) {
  const [row, rule] = await Promise.all([
    db.analyticsConsent.findUnique({ where: { userId: actor.userId } }),
    analyticsCollectionRule({
      userId: actor.userId,
      ...(actor.device ? { deviceId: actor.device.id } : {}),
    }),
  ]);
  const enabled = row?.enabled ?? false;
  return {
    enabled,
    available: enabled && rule.available,
    reason: rule.reason ?? (enabled ? null : ('CONSENT_REQUIRED' as const)),
    notice: analyticsNotice,
    ...(actor.device ? { generation: actor.device.generation } : {}),
    updatedAt: row?.updatedAt.toISOString() ?? new Date().toISOString(),
    stale: rule.stale,
  };
}
export async function saveAnalyticsSettings(actor: AccountActor, enabled: boolean) {
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, actor);
      await tx.analyticsConsent.upsert({
        where: { userId: actor.userId },
        create: { userId: actor.userId, enabled },
        update: { enabled },
      });
    }),
  );
  return analyticsSettings(actor);
}
