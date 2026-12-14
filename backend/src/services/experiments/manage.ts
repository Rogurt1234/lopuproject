import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountAdministration } from '../../db/administration-lock.js';
import { AppError } from '../../lib/errors.js';
import {
  experimentInput,
  experimentListQuery,
  experimentPatch,
} from '../../api/experiment-types.js';
import { metadata, dateCursor, requireCurrentAdmin } from '../admin/common.js';
import { finishAdminAudit } from '../admin/audit.js';
import { experimentOrigin, experimentDto } from './policy.js';
export async function findExperiment(id: string, client: Prisma.TransactionClient = db) {
  const row = await client.experiment.findFirst({ where: { id, origin: experimentOrigin() } });
  if (!row) throw new AppError(404, 'EXPERIMENT_NOT_FOUND', 'Experiment not found.');
  return row;
}
export async function listExperiments(value: unknown) {
  const query = experimentListQuery.parse(value),
    cursor = query.cursor ? await findExperiment(query.cursor) : null,
    rows = await db.experiment.findMany({
      where: {
        origin: experimentOrigin(),
        ...(query.status ? { status: query.status } : {}),
        ...dateCursor(cursor),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });
  return {
    experiments: rows.slice(0, query.limit).map((row) => experimentDto(row)),
    nextCursor: rows.length > query.limit ? rows[query.limit - 1]!.id : null,
    ...metadata(),
  };
}
export async function createExperiment(actorId: string, value: unknown, auditId?: string) {
  const input = experimentInput.parse(value),
    now = new Date(),
    startsAt = new Date(input.startsAt),
    endsAt = new Date(input.endsAt);
  if (endsAt <= now || +startsAt > +now + 30 * 86400000)
    throw new AppError(400, 'VALIDATION_ERROR', 'Experiment dates are outside the allowed window.');
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      await requireCurrentAdmin(tx, actorId);
      if (
        await tx.experiment.findUnique({
          where: { origin_key: { origin: experimentOrigin(), key: input.key } },
        })
      )
        throw new AppError(409, 'EXPERIMENT_CONFLICT', 'The experiment key is already in use.');
      const row = await tx.experiment.create({
        data: { ...input, startsAt, endsAt, salt: randomUUID(), origin: experimentOrigin() },
      });
      await finishAdminAudit(tx, auditId, 201);
      return row;
    }),
  );
  return { experiment: experimentDto(row), ...metadata() };
}
export async function changeExperiment(
  actorId: string,
  id: string,
  value: unknown,
  auditId?: string,
) {
  const input = experimentPatch.parse(value);
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      await requireCurrentAdmin(tx, actorId);
      const old = await findExperiment(id, tx),
        now = new Date();
      if (
        old.revision !== input.expectedRevision ||
        old.status === 'completed' ||
        (input.status === 'paused' && old.status !== 'running') ||
        (input.status === 'running' && old.endsAt <= now)
      )
        throw new AppError(
          409,
          'EXPERIMENT_CONFLICT',
          'The experiment changed or cannot enter that state.',
        );
      if (
        input.status === 'running' &&
        (await tx.experiment.count({
          where: {
            id: { not: id },
            origin: old.origin,
            status: 'running',
            unit: old.unit,
            kind: old.kind,
            startsAt: { lt: old.endsAt },
            endsAt: { gt: old.startsAt },
          },
        }))
      )
        throw new AppError(
          409,
          'EXPERIMENT_CONFLICT',
          'Another running experiment overlaps this subject and scene setting.',
        );
      const row =
        input.status === old.status
          ? old
          : await tx.experiment.update({
              where: { id },
              data: { status: input.status, revision: { increment: 1 } },
            });
      await tx.apiCache.deleteMany({
        where: { key: { startsWith: 'experiments:results:' + old.origin + ':' + id + ':' } },
      });
      await finishAdminAudit(tx, auditId, 200);
      return row;
    }),
  );
  return { experiment: experimentDto(row), ...metadata() };
}
