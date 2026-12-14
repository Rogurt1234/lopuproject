import type { AdminBroadcast, Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { broadcastInput, broadcastSchema, deviceBroadcastSchema } from '../../api/admin-types.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../logger.js';
import {
  adminPage,
  dateCursor,
  metadata,
  pageRows,
  requireCurrentAdmin,
  validExpiry,
} from './common.js';
import { finishAdminAudit } from './audit.js';
import { publishDeviceStream } from '../stream.js';

export const deviceBroadcastDto = (row: AdminBroadcast) =>
  deviceBroadcastSchema.parse({
    id: row.id,
    text: row.text,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  });
export const broadcastDto = (row: AdminBroadcast) =>
  broadcastSchema.parse({
    ...deviceBroadcastDto(row),
    targetKind: row.targetKind,
    recipientCount: row.recipientCount,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
  });
export async function createBroadcast(actorId: string, value: unknown, auditId?: string) {
  const input = broadcastInput.parse(value),
    expiresAt = validExpiry(input.expiresAt, 86400000);
  const row = await databaseWrite(() =>
    db.$transaction(
      async (tx) => {
        await requireCurrentAdmin(tx, actorId);
        const devices = await tx.device.findMany({
          where: {
            ownerId: { not: null },
            owner: { disabledAt: null },
            ...(input.target.kind === 'selected' ? { id: { in: input.target.deviceIds } } : {}),
          },
          select: { id: true, generation: true },
        });
        if (input.target.kind === 'selected' && devices.length !== input.target.deviceIds.length)
          throw new AppError(
            400,
            'BROADCAST_TARGET_INVALID',
            'Every target must be an existing paired display with an enabled owner.',
          );
        const broadcast = await tx.adminBroadcast.create({
          data: {
            authorId: actorId,
            text: input.text as Prisma.InputJsonValue,
            targetKind: input.target.kind,
            recipientCount: devices.length,
            expiresAt,
          },
        });
        for (let offset = 0; offset < devices.length; offset += 200)
          await tx.adminBroadcastRecipient.createMany({
            data: devices.slice(offset, offset + 200).map((device) => ({
              broadcastId: broadcast.id,
              deviceId: device.id,
              generation: device.generation,
            })),
          });
        await finishAdminAudit(tx, auditId, 201);
        return broadcast;
      },
      { timeout: 15000 },
    ),
  );
  wakeBroadcastDelivery();
  return { broadcast: broadcastDto(row), ...metadata() };
}
export async function listBroadcasts(value: unknown) {
  const query = adminPage.parse(value),
    cursor = query.cursor
      ? await db.adminBroadcast.findUnique({ where: { id: query.cursor } })
      : null;
  if (query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown broadcast cursor.');
  const rows = await db.adminBroadcast.findMany({
    where: dateCursor(cursor),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
  });
  const page = pageRows(rows, query.limit, (row) => row.id);
  return { broadcasts: page.rows.map(broadcastDto), nextCursor: page.nextCursor, ...metadata() };
}
export async function cancelBroadcast(actorId: string, id: string, auditId?: string) {
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const row = await tx.adminBroadcast.findUnique({ where: { id } });
      if (!row) throw new AppError(404, 'BROADCAST_NOT_FOUND', 'Broadcast not found.');
      await tx.adminBroadcast.update({
        where: { id },
        data: { cancelledAt: row.cancelledAt ?? new Date() },
      });
      await finishAdminAudit(tx, auditId, 204);
    }),
  );
}
export async function deviceBroadcasts(deviceId: string, generation: number) {
  await (await import('../flags/index.js')).assertFeatureRule('device.broadcasts', { deviceId });
  const device = await db.device.findFirst({
    where: { id: deviceId, generation, ownerId: { not: null }, owner: { disabledAt: null } },
    select: { id: true },
  });
  if (!device) return { broadcasts: [], ...metadata() };
  const rows = await db.adminBroadcast.findMany({
    where: {
      cancelledAt: null,
      expiresAt: { gt: new Date() },
      recipients: { some: { deviceId, generation } },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  return { broadcasts: rows.map(deviceBroadcastDto), ...metadata() };
}
export async function broadcastStillVisible(
  broadcastId: string,
  deviceId: string,
  generation: number,
) {
  if (
    !(await (await import('../flags/index.js')).evaluateFeature('device.broadcasts', { deviceId }))
      .decision.enabled
  )
    return false;
  return Boolean(
    await db.adminBroadcastRecipient.findFirst({
      where: {
        broadcastId,
        deviceId,
        generation,
        device: { generation, ownerId: { not: null }, owner: { disabledAt: null } },
        broadcast: { cancelledAt: null, expiresAt: { gt: new Date() } },
      },
      select: { broadcastId: true },
    }),
  );
}
let delivery: Promise<void> | undefined;
export function deliverBroadcasts() {
  if (delivery) return delivery;
  delivery = (async () => {
    const rows = await db.adminBroadcastRecipient.findMany({
      where: { announcedAt: null, broadcast: { cancelledAt: null, expiresAt: { gt: new Date() } } },
      include: {
        broadcast: true,
        device: {
          select: { generation: true, ownerId: true, owner: { select: { disabledAt: true } } },
        },
      },
      orderBy: [{ broadcastId: 'asc' }, { deviceId: 'asc' }],
      take: 100,
    });
    for (const row of rows) {
      if (
        row.device.ownerId &&
        !row.device.owner?.disabledAt &&
        row.device.generation === row.generation &&
        (
          await (
            await import('../flags/index.js')
          ).evaluateFeature('device.broadcasts', { deviceId: row.deviceId })
        ).decision.available
      ) {
        await publishDeviceStream(
          'device.broadcast',
          {
            deviceId: row.deviceId,
            generation: row.generation,
            broadcast: deviceBroadcastDto(row.broadcast),
            updatedAt: new Date().toISOString(),
          },
          row.deviceId,
          row.generation,
        );
      }
      await databaseWrite(() =>
        db.adminBroadcastRecipient.updateMany({
          where: {
            broadcastId: row.broadcastId,
            deviceId: row.deviceId,
            generation: row.generation,
            announcedAt: null,
          },
          data: { announcedAt: new Date() },
        }),
      );
    }
  })().finally(() => {
    delivery = undefined;
  });
  return delivery;
}
function wakeBroadcastDelivery() {
  setImmediate(
    () =>
      void deliverBroadcasts().catch((error: unknown) =>
        logger.error({ err: error }, 'Broadcast delivery will retry'),
      ),
  );
}
