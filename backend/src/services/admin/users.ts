import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountAdministration } from '../../db/administration-lock.js';
import { adminUserSchema, pageQuery } from '../../api/admin-types.js';
import { AppError } from '../../lib/errors.js';
import { closeUserStreams, closeDeviceStreams } from '../stream.js';
import { finishAdminAudit } from './audit.js';
import { invalidateFeatureRules } from '../flags/index.js';
import { metadata, pageRows, requireCurrentAdmin } from './common.js';

export const adminUserSelect = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  emailVerified: true,
  disabledAt: true,
  createdAt: true,
  _count: { select: { devices: true } },
} satisfies Prisma.UserSelect;
export type SelectedAdminUser = Prisma.UserGetPayload<{ select: typeof adminUserSelect }>;
export function adminUserDto(row: SelectedAdminUser) {
  return adminUserSchema.parse({
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role === 'admin' ? 'admin' : 'user',
    emailVerified: row.emailVerified,
    disabledAt: row.disabledAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    deviceCount: row._count.devices,
  });
}
const usersQuery = z
  .object({ ...pageQuery, search: z.string().trim().max(120).optional() })
  .strict();
export async function listAdminUsers(input: unknown) {
  const query = usersQuery.parse(input),
    search = query.search?.toLowerCase();
  const rows = await db.user.findMany({
    where: {
      ...(search ? { OR: [{ email: { contains: search } }, { id: { contains: search } }] } : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: adminUserSelect,
    orderBy: { id: 'asc' },
    take: query.limit + 1,
  });
  if (
    query.cursor &&
    !(await db.user.findUnique({ where: { id: query.cursor }, select: { id: true } }))
  )
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown user cursor.');
  const page = pageRows(rows, query.limit, (row) => row.id);
  return { users: page.rows.map(adminUserDto), nextCursor: page.nextCursor, ...metadata() };
}
export async function setUserDisabled(
  actorId: string,
  targetId: string,
  disabled: boolean,
  reason: 'security' | 'abuse' | 'requested' | 'other',
  auditId?: string,
) {
  const result = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      await requireCurrentAdmin(tx, actorId);
      const target = await tx.user.findUnique({ where: { id: targetId }, select: adminUserSelect });
      if (!target) throw new AppError(404, 'NOT_FOUND', 'Account not found.');
      if (disabled && !target.disabledAt && target.role === 'admin' && target.emailVerified) {
        const activeAdmins = await tx.user.count({
          where: { role: 'admin', emailVerified: true, disabledAt: null },
        });
        if (activeAdmins <= 1)
          throw new AppError(409, 'LAST_ADMIN_REQUIRED', 'Keep an enabled verified administrator.');
      }
      if (disabled && actorId === targetId)
        throw new AppError(
          409,
          'SELF_DISABLE_FORBIDDEN',
          'An administrator cannot disable their own account.',
        );
      const updated = await tx.user.update({
        where: { id: targetId },
        data: { disabledAt: disabled ? (target.disabledAt ?? new Date()) : null },
        select: adminUserSelect,
      });
      if (disabled) await tx.session.deleteMany({ where: { userId: targetId } });
      const devices = disabled
        ? await tx.device.findMany({ where: { ownerId: targetId }, select: { id: true } })
        : [];
      await finishAdminAudit(
        tx,
        auditId,
        200,
        `users.${disabled ? 'disable' : 'enable'}.${reason}`,
      );
      return { user: adminUserDto(updated), devices };
    }),
  );
  if (disabled) {
    invalidateFeatureRules();
    closeUserStreams(targetId);
    for (const device of result.devices) closeDeviceStreams(device.id);
  }
  if (!disabled) invalidateFeatureRules();
  return { user: result.user, ...metadata() };
}
