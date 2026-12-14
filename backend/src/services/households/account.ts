import type { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { AppError } from '../../lib/errors.js';
export async function assertHouseholdDeletion(
  userId: string,
  client: Prisma.TransactionClient = db,
) {
  if (
    await client.household.findFirst({
      where: { ownerId: userId, members: { some: { userId: { not: userId } } } },
      select: { id: true },
    })
  )
    throw new AppError(
      409,
      'HOUSEHOLD_TRANSFER_REQUIRED',
      'Transfer or delete shared spaces with other members before deleting this account.',
    );
}
