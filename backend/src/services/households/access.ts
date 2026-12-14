import type { Device, Household, Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { dataOrigin } from '../../lib/data.js';
import { AppError } from '../../lib/errors.js';
export async function householdMember(
  userId: string,
  id: string,
  client: Prisma.TransactionClient = db,
) {
  const row = await client.household.findFirst({
    where: { id, ...dataOrigin(), members: { some: { userId } } },
  });
  if (!row) throw new AppError(404, 'HOUSEHOLD_NOT_FOUND', 'Shared space not found.');
  return row;
}
export async function householdWrite<T>(
  userId: string,
  id: string,
  ownerOnly: boolean,
  work: (tx: Prisma.TransactionClient, row: Household) => Promise<T>,
) {
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      if (
        !(
          await tx.household.updateMany({
            where: { id, ...dataOrigin() },
            data: { updatedAt: new Date() },
          })
        ).count
      )
        throw new AppError(404, 'HOUSEHOLD_NOT_FOUND', 'Shared space not found.');
      const row = await householdMember(userId, id, tx);
      if (ownerOnly && row.ownerId !== userId)
        throw new AppError(
          403,
          'HOUSEHOLD_OWNER_REQUIRED',
          'Only the shared-space owner can do this.',
        );
      return work(tx, row);
    }),
  );
}
export async function deviceHousehold(device: Device) {
  if (!device.ownerId) return null;
  return db.householdDevice.findFirst({
    where: {
      deviceId: device.id,
      userId: device.ownerId,
      household: { ...dataOrigin(), members: { some: { userId: device.ownerId } } },
    },
    include: { household: true },
  });
}
export async function sharingTarget(userId: string, id: string | null | undefined) {
  if (id) await householdMember(userId, id);
  return id ?? null;
}
export async function lockSharingTarget(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string | null | undefined,
) {
  if (!id) return;
  if (
    !(
      await tx.household.updateMany({
        where: { id, ...dataOrigin() },
        data: { updatedAt: new Date() },
      })
    ).count
  )
    throw new AppError(404, 'HOUSEHOLD_NOT_FOUND', 'Shared space not found.');
  await householdMember(userId, id, tx);
}
