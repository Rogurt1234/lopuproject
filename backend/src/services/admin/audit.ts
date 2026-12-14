import { Prisma, type AdminAudit } from '@prisma/client';
import type { AdminSnapshot } from './snapshots.js';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { adminAuditSchema } from '../../api/admin-types.js';

export const auditDto = (row: AdminAudit) =>
  adminAuditSchema.parse({
    id: row.id,
    before: row.before,
    after: row.after,
    actorId: row.actorId,
    method: row.method,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    requestId: row.requestId,
    status: row.status,
    errorCode: row.errorCode,
    createdAt: row.createdAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
  });

export async function finishAdminAudit(
  tx: Prisma.TransactionClient,
  auditId: string | undefined,
  status: 200 | 201 | 202 | 204,
  action?: string,
) {
  if (!auditId) return;
  await tx.adminAudit.update({
    where: { id: auditId },
    data: { status, errorCode: null, finishedAt: new Date(), ...(action ? { action } : {}) },
  });
}

const query = z
  .object({
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    actorId: z.string().max(100).optional(),
    action: z.string().max(160).optional(),
    targetType: z.string().max(80).optional(),
    targetId: z.string().max(100).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();
export async function adminAuditLog(input: unknown) {
  const parsed = query.parse(input);
  if (parsed.from && parsed.to && Date.parse(parsed.from) > Date.parse(parsed.to))
    throw new AppError(400, 'INVALID_PERIOD', 'from must precede to.');
  const cursor = parsed.cursor
    ? await db.adminAudit.findUnique({ where: { id: parsed.cursor } })
    : null;
  if (parsed.cursor && !cursor) throw new AppError(400, 'INVALID_CURSOR', 'Unknown audit cursor.');
  const rows = await db.adminAudit.findMany({
    where: {
      ...(parsed.actorId ? { actorId: parsed.actorId } : {}),
      ...(parsed.action ? { action: parsed.action } : {}),
      ...(parsed.targetType ? { targetType: parsed.targetType } : {}),
      ...(parsed.targetId ? { targetId: parsed.targetId } : {}),
      ...(parsed.from || parsed.to
        ? {
            createdAt: {
              ...(parsed.from ? { gte: new Date(parsed.from) } : {}),
              ...(parsed.to ? { lte: new Date(parsed.to) } : {}),
            },
          }
        : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: parsed.limit + 1,
  });
  return {
    items: rows.slice(0, parsed.limit).map(auditDto),
    nextCursor: rows.length > parsed.limit ? rows[parsed.limit - 1]!.id : null,
    updatedAt: new Date().toISOString(),
    stale: false,
  };
}

export async function finalizeAdminAudit(
  id: string,
  status: number,
  errorCode: string | null,
  after: AdminSnapshot | null = null,
) {
  await databaseWrite(() =>
    db.adminAudit.updateMany({
      where: { id },
      data: {
        status,
        errorCode,
        finishedAt: new Date(),
        after: status < 400 && after ? after : Prisma.DbNull,
      },
    }),
  );
}
