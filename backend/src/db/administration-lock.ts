import type { Prisma } from '@prisma/client';

export async function lockAccountAdministration(tx: Prisma.TransactionClient) {
  await tx.administrationLock.upsert({
    where: { id: 'account-access' },
    create: { id: 'account-access', revision: 1 },
    update: { revision: { increment: 1 } },
  });
}
