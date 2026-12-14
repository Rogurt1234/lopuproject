import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { pageQuery } from '../../api/admin-types.js';
import { AppError } from '../../lib/errors.js';

export const metadata = () => ({ updatedAt: new Date().toISOString(), stale: false });
export const adminPage = z.object(pageQuery).strict();
export type AdminPage = z.infer<typeof adminPage>;
export function pageRows<T>(rows: T[], limit: number, identifier: (row: T) => string) {
  return {
    rows: rows.slice(0, limit),
    nextCursor: rows.length > limit ? identifier(rows[limit - 1]!) : null,
  };
}
export function dateCursor(cursor: { id: string; createdAt: Date } | null) {
  return cursor
    ? {
        OR: [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ],
      }
    : {};
}
export function validExpiry(value: string, maxMilliseconds: number) {
  const date = new Date(value),
    now = Date.now();
  if (!Number.isFinite(+date) || +date <= now || +date > now + maxMilliseconds)
    throw new AppError(400, 'EXPIRY_OUT_OF_RANGE', 'Expiry is outside the permitted period.');
  return date;
}
export async function requireCurrentAdmin(tx: Prisma.TransactionClient, actorId: string) {
  const actor = await tx.user.findUnique({
    where: { id: actorId },
    select: {
      role: true,
      emailVerified: true,
      disabledAt: true,
      preferences: { select: { adminModeEnabled: true } },
    },
  });
  if (!actor || actor.role !== 'admin' || !actor.emailVerified || actor.disabledAt)
    throw new AppError(403, 'FORBIDDEN', 'An enabled verified administrator is required.');
  if (actor.preferences?.adminModeEnabled === false)
    throw new AppError(403, 'ADMIN_MODE_OFF', 'Administrator mode is disabled.');
}
