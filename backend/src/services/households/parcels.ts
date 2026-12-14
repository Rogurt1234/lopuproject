import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import type { ParcelBookmark } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { dataMeta, dataOrigin } from '../../lib/data.js';
import { parcelInput, parcelBookmarkSchema } from '../../api/household-types.js';
import { sealIntegration, openIntegration } from '../integration-crypto.js';
import { sharingTarget, lockSharingTarget } from './access.js';
import { householdChanged } from './stream.js';
export const parcelCarriers = [
  {
    id: 'omniva' as const,
    name: 'Omniva',
    trackingUrl: 'https://www.omniva.ee/en/track-and-receive-parcels/',
    reason: 'NO_VERIFIED_FREE_API' as const,
    automaticTracking: false,
  },
  {
    id: 'dpd' as const,
    name: 'DPD',
    trackingUrl: 'https://www.dpd.com/ee/en/faq/how-can-a-parcel-be-tracked/',
    reason: 'NO_VERIFIED_FREE_API' as const,
    automaticTracking: false,
  },
  {
    id: 'smartposti' as const,
    name: 'SmartPosti',
    trackingUrl: 'https://www.smartposti.ee/en/tracking',
    reason: 'NO_VERIFIED_FREE_API' as const,
    automaticTracking: false,
  },
];
const scope = (row: Pick<ParcelBookmark, 'id' | 'userId'>) => 'parcel:' + row.userId + ':' + row.id;
export function parcelDto(row: ParcelBookmark) {
  const { trackingCode } = z
      .object({ trackingCode: z.string() })
      .parse(openIntegration(row.secret, scope(row))),
    carrier = parcelCarriers.find((c) => c.id === row.carrier);
  if (!carrier) throw new AppError(500, 'PARCEL_CARRIER_INVALID', 'Stored carrier is invalid.');
  return parcelBookmarkSchema.parse({
    id: row.id,
    ownerId: row.userId,
    householdId: row.householdId,
    carrier: row.carrier,
    label: row.label,
    trackingCode,
    trackingUrl: carrier.trackingUrl,
    mode: 'manual',
    createdAt: row.createdAt.toISOString(),
  });
}
export async function accountParcels(userId: string) {
  const rows = await db.parcelBookmark.findMany({
    where: { ...dataOrigin(), OR: [{ userId }, { household: { members: { some: { userId } } } }] },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  return { items: rows.map(parcelDto), ...dataMeta() };
}
export async function saveParcel(userId: string, input: z.input<typeof parcelInput>) {
  const body = parcelInput.parse(input),
    householdId = await sharingTarget(userId, body.householdId),
    id = randomUUID(),
    trackingCode = body.trackingCode.toUpperCase(),
    codeHash = createHash('sha256').update(trackingCode).digest('hex');
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { id: userId } });
      if ((await tx.parcelBookmark.count({ where: { userId } })) >= 100)
        throw new AppError(409, 'PARCEL_LIMIT', 'An account supports 100 saved tracking codes.');
      await lockSharingTarget(tx, userId, householdId);
      if (
        await tx.parcelBookmark.findUnique({
          where: { userId_carrier_codeHash: { userId, carrier: body.carrier, codeHash } },
        })
      )
        throw new AppError(409, 'PARCEL_EXISTS', 'This tracking code is already saved.');
      return tx.parcelBookmark.create({
        data: {
          id,
          userId,
          householdId,
          carrier: body.carrier,
          label: body.label,
          codeHash,
          secret: sealIntegration({ trackingCode }, scope({ id, userId })),
          origin: 'real',
        },
      });
    }),
  );
  if (householdId) await householdChanged(householdId, 'parcel', row.id);
  return { parcel: parcelDto(row), ...dataMeta() };
}
export async function deleteParcel(userId: string, id: string) {
  const row = await db.parcelBookmark.findFirst({ where: { id, userId, ...dataOrigin() } });
  if (!row) throw new AppError(404, 'PARCEL_NOT_FOUND', 'Saved tracking code not found.');
  await databaseWrite(() => db.parcelBookmark.delete({ where: { id, userId } }));
  if (row.householdId) await householdChanged(row.householdId, 'parcel', id);
}
