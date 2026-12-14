import type { Prisma } from '@prisma/client';
import { config } from '../../config.js';
import { requestContext } from '../../lib/request-context.js';

export async function grantBootstrapAdmin(tx: Prisma.TransactionClient, userId: string) {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, role: true, emailVerified: true, disabledAt: true },
  });
  if (
    !user.emailVerified ||
    user.disabledAt ||
    user.role === 'admin' ||
    !config.ADMIN_EMAILS.includes(user.email.toLowerCase())
  )
    return false;
  await tx.user.update({ where: { id: userId }, data: { role: 'admin' } });
  await tx.adminAudit.create({
    data: {
      actorId: userId,
      method: 'SYSTEM',
      action: 'accounts.bootstrap-admin',
      targetType: 'users',
      targetId: userId,
      requestId: requestContext.getStore()?.requestId ?? 'admin-bootstrap',
      before: { role: user.role },
      after: { role: 'admin' },
      status: 200,
      finishedAt: new Date(),
    },
  });
  return true;
}
