import type { Prisma } from '@prisma/client';
import { lockAccountAdministration } from './administration-lock.js';
import { AppError } from '../lib/errors.js';
export type AccountActor = { userId: string; device?: { id: string; generation: number } };
export async function lockAccountActor(tx: Prisma.TransactionClient, actor: AccountActor) {
  await lockAccountAdministration(tx);
  if (
    !(await tx.user.findFirst({
      where: { id: actor.userId, disabledAt: null },
      select: { id: true },
    }))
  )
    throw new AppError(403, 'ACCOUNT_DISABLED', 'The account is disabled.');
  if (
    actor.device &&
    !(
      await tx.device.updateMany({
        where: { id: actor.device.id, generation: actor.device.generation, ownerId: actor.userId },
        data: { generation: actor.device.generation },
      })
    ).count
  )
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
}
