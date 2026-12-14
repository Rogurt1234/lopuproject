import { createHmac } from 'node:crypto';
import { db } from '../../db/client.js';
import { AppError } from '../../lib/errors.js';
import type { Experiment } from '@prisma/client';
import { config } from '../../config.js';
import type { AccountActor } from '../../db/actor.js';
import { experimentSchema } from '../../api/experiment-types.js';
import { evaluateFeature } from '../flags/index.js';
import { analyticsCollectionRule } from '../analytics/settings.js';
export const experimentOrigin = () => 'real';
export const experimentNotice = {
  et: 'Katsetes loendatakse nõusolekul koondatud kasutuspäevi. Usaldusvahemikud on kirjeldavad ega tõesta põhjuslikku mõju.',
  en: 'Consented experiments count aggregate subject-days. Confidence intervals are descriptive and do not establish causal effects.',
};
export function experimentDto(row: Experiment, now = new Date()) {
  return experimentSchema.parse({
    id: row.id,
    key: row.key,
    title: row.title,
    unit: row.unit,
    kind: row.kind,
    conversion: row.conversion,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    variants: row.variants,
    status: row.status,
    active: row.status === 'running' && row.startsAt <= now && row.endsAt > now,
    revision: row.revision,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}
const hmac = (values: unknown[]) =>
  createHmac('sha256', config.SESSION_SECRET).update(JSON.stringify(values)).digest();
function identity(actor: AccountActor) {
  return actor.device
    ? ['device', actor.device.id, actor.device.generation]
    : ['user', actor.userId];
}
export function assignVariant(row: Experiment, actor: AccountActor) {
  const bucket = Math.floor(
      (hmac(['experiment-assignment', row.salt, ...identity(actor)]).readUInt32BE(0) / 4294967296) *
        10000,
    ),
    variants = [...experimentDto(row).variants].sort((a, b) => a.id.localeCompare(b.id));
  return bucket < variants[0]!.weightBps ? variants[0]! : variants[1]!;
}
export function experimentLedgerKey(row: Experiment, actor: AccountActor, day: string) {
  return hmac(['experiment-ledger', row.origin, row.salt, day, ...identity(actor)]).toString('hex');
}
export async function experimentRule(actor: AccountActor) {
  if (
    actor.device &&
    !(await db.device.findFirst({
      where: { id: actor.device.id, generation: actor.device.generation, ownerId: actor.userId },
      select: { id: true },
    }))
  )
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  const subject = { userId: actor.userId, ...(actor.device ? { deviceId: actor.device.id } : {}) },
    [analytics, flag] = await Promise.all([
      analyticsCollectionRule(subject),
      evaluateFeature('data.experiments', subject),
    ]).catch((error: unknown) => {
      if (actor.device && error instanceof AppError && error.code === 'FLAG_CONTEXT_MISMATCH')
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      throw error;
    });
  const permitted = flag.decision.enabled && flag.decision.available;
  return {
    available: analytics.available && permitted,
    reason: !analytics.available
      ? analytics.reason
      : !permitted
        ? flag.decision.reason === 'FLAGS_UNAVAILABLE'
          ? ('FLAGS_UNAVAILABLE' as const)
          : ('FEATURE_DISABLED' as const)
        : null,
    stale: analytics.stale || flag.stale,
  };
}
export function wilsonMetric(variantId: 'a' | 'b', exposures: number, conversions: number) {
  if (
    !Number.isSafeInteger(exposures) ||
    !Number.isSafeInteger(conversions) ||
    exposures < 0 ||
    conversions < 0 ||
    conversions > exposures
  )
    throw new RangeError('Invalid experiment counts');
  const p = exposures ? conversions / exposures : null,
    z = 1.959963984540054,
    z2 = z * z,
    denominator = 1 + z2 / (exposures || 1),
    centre = ((p ?? 0) + z2 / (2 * (exposures || 1))) / denominator,
    half =
      (z *
        Math.sqrt(
          ((p ?? 0) * (1 - (p ?? 0))) / (exposures || 1) + z2 / (4 * (exposures || 1) ** 2),
        )) /
      denominator;
  return {
    variantId,
    exposures,
    conversions,
    conversionRate: p,
    confidence95:
      p === null ? null : { low: Math.max(0, centre - half), high: Math.min(1, centre + half) },
    sufficientSample: exposures >= 30,
  };
}
