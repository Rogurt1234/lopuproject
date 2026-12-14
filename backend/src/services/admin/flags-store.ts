import type { FeatureFlag, Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import {
  featureFlagInput,
  featureFlagSchema,
  flagScopeSchema,
  environmentSchema,
  resourceId,
} from '../../api/admin-types.js';
import { flagKeys } from './flag-catalog.js';
import { metadata, requireCurrentAdmin } from './common.js';
import { finishAdminAudit } from './audit.js';
import { invalidateFeatureRules } from '../flags/index.js';

export const flagDto = (row: FeatureFlag) =>
  featureFlagSchema.parse({
    id: row.id,
    key: row.key,
    environment: row.environment,
    scopeType: row.scopeType,
    scopeId: row.scopeType === 'global' ? null : row.scopeId,
    enabled: row.enabled,
    rolloutPercent: row.rolloutPercent,
    revision: row.revision,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
const filters = z
  .object({
    environment: environmentSchema.optional(),
    scopeType: flagScopeSchema.optional(),
    scopeId: resourceId.optional(),
  })
  .strict();
export async function listFeatureFlags(input: unknown) {
  const query = filters.parse(input);
  return {
    flags: (
      await db.featureFlag.findMany({
        where: query,
        orderBy: [{ key: 'asc' }, { environment: 'asc' }, { scopeType: 'asc' }, { scopeId: 'asc' }],
      })
    ).map(flagDto),
    ...metadata(),
  };
}
async function validateFlagTarget(
  tx: Prisma.TransactionClient,
  input: z.infer<typeof featureFlagInput>,
) {
  if (!flagKeys.has(input.key))
    throw new AppError(400, 'UNKNOWN_FEATURE_FLAG', 'Unknown feature flag.');
  const exists =
    input.scopeType === 'global' ||
    (input.scopeType === 'org'
      ? await tx.organization.findUnique({ where: { id: input.scopeId! }, select: { id: true } })
      : input.scopeType === 'user'
        ? await tx.user.findUnique({ where: { id: input.scopeId! }, select: { id: true } })
        : await tx.device.findUnique({ where: { id: input.scopeId! }, select: { id: true } }));
  if (!exists) throw new AppError(404, 'FLAG_TARGET_NOT_FOUND', 'Flag target not found.');
}
export async function saveFeatureFlag(
  actorId: string,
  value: unknown,
  id?: string,
  auditId?: string,
) {
  const input = featureFlagInput.parse(value);
  try {
    const row = await databaseWrite(() =>
      db.$transaction(async (tx) => {
        await requireCurrentAdmin(tx, actorId);
        await validateFlagTarget(tx, input);
        if (id && !(await tx.featureFlag.findUnique({ where: { id }, select: { id: true } })))
          throw new AppError(404, 'FEATURE_FLAG_NOT_FOUND', 'Feature flag not found.');
        const data = { ...input, scopeId: input.scopeId ?? '' };
        const flag = id
          ? await tx.featureFlag.update({
              where: { id },
              data: { ...data, revision: { increment: 1 } },
            })
          : await tx.featureFlag.create({ data: { ...data, createdById: actorId } });
        await finishAdminAudit(
          tx,
          auditId,
          id ? 200 : 201,
          `flags.${input.enabled ? 'enable' : 'disable'}.${input.key}`,
        );
        return flag;
      }),
    );
    invalidateFeatureRules();
    return { flag: flagDto(row), ...metadata() };
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002')
      throw new AppError(409, 'FEATURE_FLAG_CONFLICT', 'A rule already exists for this scope.');
    throw error;
  }
}
export async function removeFeatureFlag(actorId: string, id: string, auditId?: string) {
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const row = await tx.featureFlag.findUnique({ where: { id } });
      if (!row) throw new AppError(404, 'FEATURE_FLAG_NOT_FOUND', 'Feature flag not found.');
      await tx.featureFlag.delete({ where: { id } });
      await finishAdminAudit(tx, auditId, 204, 'flags.delete.' + row.key);
    }),
  );
  invalidateFeatureRules();
}
