import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountActor, type AccountActor } from '../../db/actor.js';
import { AppError } from '../../lib/errors.js';
import { experimentEvent } from '../../api/experiment-types.js';
import { metadata } from '../admin/common.js';
import {
  experimentOrigin,
  experimentRule,
  experimentNotice,
  experimentDto,
  assignVariant,
  experimentLedgerKey,
} from './policy.js';
import { findExperiment } from './manage.js';
export async function experimentAssignmentsFor(actor: AccountActor) {
  const rule = await experimentRule(actor);
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, actor);
      const consent =
          (await tx.analyticsConsent.findUnique({ where: { userId: actor.userId } }))?.enabled ??
          false,
        available = consent && rule.available,
        reason = rule.reason ?? (consent ? null : ('CONSENT_REQUIRED' as const)),
        now = new Date(),
        rows = available
          ? await tx.experiment.findMany({
              where: {
                origin: experimentOrigin(),
                unit: actor.device ? 'device' : 'user',
                status: 'running',
                startsAt: { lte: now },
                endsAt: { gt: now },
              },
              orderBy: { key: 'asc' },
            })
          : [];
      return {
        assignments: rows.map((row) => {
          const value = experimentDto(row, now);
          return {
            experimentId: row.id,
            key: row.key,
            title: value.title,
            unit: value.unit,
            kind: value.kind,
            variant: assignVariant(row, actor),
            conversion: value.conversion,
            endsAt: value.endsAt,
            revision: row.revision,
          };
        }),
        available,
        reason,
        notice: experimentNotice,
        ...(actor.device ? { generation: actor.device.generation } : {}),
        ...metadata(),
        stale: rule.stale,
      };
    }),
  );
}
export async function recordExperimentEvent(actor: AccountActor, id: string, value: unknown) {
  const input = experimentEvent.parse(value),
    rule = await experimentRule(actor);
  const receipt = (
    reason: typeof rule.reason | 'CONSENT_REQUIRED' | 'EXPERIMENT_INACTIVE',
    counted = false,
    duplicate = false,
  ) => ({
    counted,
    duplicate,
    available: reason === null,
    reason,
    ...metadata(),
    stale: rule.stale,
  });
  return databaseWrite(() =>
    db.$transaction(
      async (tx) => {
        await lockAccountActor(tx, actor);
        const row = await findExperiment(id, tx),
          now = new Date(),
          day = now.toISOString().slice(0, 10);
        if (input.day !== day)
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Experiment events must retain the current UTC day.',
          );
        if (!rule.available) return receipt(rule.reason ?? 'FEATURE_DISABLED');
        if (!(await tx.analyticsConsent.findUnique({ where: { userId: actor.userId } }))?.enabled)
          return receipt('CONSENT_REQUIRED');
        if (!experimentDto(row, now).active || row.unit !== (actor.device ? 'device' : 'user'))
          return receipt('EXPERIMENT_INACTIVE');
        // Account administration serializes consent, experiment state and competing writes across replicas.
        const key = experimentLedgerKey(row, actor, day),
          origin = row.origin,
          where = { origin_key: { origin, key } },
          old = await tx.experimentLedger.findUnique({ where }),
          variant = assignVariant(row, actor),
          dimensions = { origin, experimentId: id, day, variantId: variant.id };
        if (input.kind === 'exposure') {
          if (old) return receipt(null, false, true);
          await tx.experimentLedger.create({
            data: {
              origin,
              key,
              experimentId: id,
              variantId: variant.id,
              expiresAt: new Date(Date.parse(day + 'T00:00:00Z') + 2 * 86400000),
            },
          });
          await tx.experimentCounter.upsert({
            where: { origin_experimentId_day_variantId: dimensions },
            create: { ...dimensions, exposures: 1n },
            update: { exposures: { increment: 1n } },
          });
        } else {
          if (!old)
            throw new AppError(
              409,
              'EXPOSURE_REQUIRED',
              'Display the assigned variant before recording a conversion.',
            );
          if (old.converted) return receipt(null, false, true);
          if (old.variantId !== variant.id)
            throw new AppError(
              409,
              'EXPERIMENT_CONFLICT',
              'Assignment changed; start a new experiment after rotating secrets.',
            );
          await tx.experimentLedger.update({ where, data: { converted: true } });
          await tx.experimentCounter.update({
            where: { origin_experimentId_day_variantId: dimensions },
            data: { conversions: { increment: 1n } },
          });
        }
        await tx.apiCache.deleteMany({
          where: { key: { startsWith: 'experiments:results:' + origin + ':' + id + ':' } },
        });
        return receipt(null, true, false);
      },
      { timeout: 10000, maxWait: 10000 },
    ),
  );
}
