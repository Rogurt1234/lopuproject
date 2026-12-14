import type { EmailDelivery, EmailSuppression, Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import {
  emailDeliveriesQuerySchema,
  emailDeliveriesSchema,
  emailDeliverySchema,
  emailSuppressionSchema,
  emailSuppressionsQuerySchema,
  emailSuppressionsSchema,
} from '../../api/email-types.js';
import { cached } from '../cache.js';
import { emailOrigin } from './policy.js';
import { AppError } from '../../lib/errors.js';
export const emailDeliveryDto = (row: EmailDelivery) =>
  emailDeliverySchema.parse({
    id: row.id,
    template: row.template,
    language: row.language,
    status: row.status,
    attempts: row.attempts,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
    lastError: row.lastError,
  });
export const emailSuppressionDto = (row: EmailSuppression) =>
  emailSuppressionSchema.parse({
    id: row.id,
    category: row.category,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  });
const cursorSchema = z.tuple([z.iso.datetime(), z.uuid()]);
function boundary(cursor?: string) {
  if (!cursor) return {};
  try {
    const [at, id] = cursorSchema.parse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    );
    return {
      OR: [{ createdAt: { lt: new Date(at) } }, { createdAt: new Date(at), id: { lt: id } }],
    };
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid email cursor.');
  }
}
const cursorFor = (row: { id: string; createdAt: Date }) =>
  Buffer.from(JSON.stringify([row.createdAt.toISOString(), row.id])).toString('base64url');
export async function invalidateEmailReports() {
  await databaseWrite(() =>
    db.apiCache.deleteMany({ where: { key: { startsWith: 'email:reports:' } } }),
  );
}
export async function emailDeliveries(input: unknown) {
  const q = emailDeliveriesQuerySchema.parse(input),
    filter = boundary(q.cursor),
    origin = emailOrigin(),
    key = 'email:reports:deliveries:' + origin + ':' + JSON.stringify(q);
  const result = await cached(key, 30000, emailDeliveriesSchema.parse, async () => {
    const rows = await db.emailDelivery.findMany({
      where: {
        origin,
        ...filter,
        ...(q.status ? { status: q.status } : {}),
        ...(q.template ? { template: q.template } : {}),
        expiresAt: { gt: new Date() },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
    });
    return {
      items: rows.slice(0, q.limit).map(emailDeliveryDto),
      nextCursor: rows.length > q.limit ? cursorFor(rows[q.limit - 1]!) : null,
      updatedAt: new Date().toISOString(),
      stale: false,
    };
  });
  return { ...result.data, updatedAt: result.updatedAt, stale: result.stale };
}
export async function emailSuppressions(input: unknown) {
  const q = emailSuppressionsQuerySchema.parse(input),
    filter = boundary(q.cursor),
    origin = emailOrigin(),
    key = 'email:reports:suppressions:' + origin + ':' + JSON.stringify(q);
  const result = await cached(key, 30000, emailSuppressionsSchema.parse, async () => {
    const where: Prisma.EmailSuppressionWhereInput = {
      origin,
      ...filter,
      ...(q.reason ? { reason: q.reason } : {}),
      expiresAt: { gt: new Date() },
    };
    const rows = await db.emailSuppression.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
    });
    return {
      items: rows.slice(0, q.limit).map(emailSuppressionDto),
      nextCursor: rows.length > q.limit ? cursorFor(rows[q.limit - 1]!) : null,
      updatedAt: new Date().toISOString(),
      stale: false,
    };
  });
  return { ...result.data, updatedAt: result.updatedAt, stale: result.stale };
}
export async function releaseEmailSuppression(id: string) {
  await databaseWrite(() =>
    db.emailSuppression.deleteMany({ where: { id: z.uuid().parse(id), origin: emailOrigin() } }),
  );
  await invalidateEmailReports();
}
