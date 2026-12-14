import type { Device, Prisma } from '@prisma/client';
import { valid, gte } from 'semver';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { deviceDto } from '../devices.js';
import { deviceHealthSchema } from '../../api/device-types.js';
import { resourceId } from '../../api/admin-types.js';
import { AppError } from '../../lib/errors.js';
import { metadata, pageRows } from './common.js';
import { clockCorrection } from '../../lib/wall-clock.js';

export function administrativeDevice(row: Device, actorId: string) {
  const dto = deviceDto({ ...row, health: null });
  const health = deviceHealthSchema.safeParse(row.health);
  if (health.success) {
    dto.health =
      row.ownerId === actorId
        ? health.data
        : { ...health.data, currentScene: null, lastError: null };
    dto.clockNeedsAttention = clockCorrection(health.data.clockOffsetMs) !== null;
  }
  return dto;
}
export function diagnosticAvailability(row: Device, ownerDisabled = false) {
  if (!row.ownerId) return { available: false, reason: 'DEVICE_UNPAIRED' };
  if (ownerDisabled) return { available: false, reason: 'ACCOUNT_DISABLED' };
  if (!row.lastSeenAt || Date.now() - +row.lastSeenAt > 600000)
    return { available: false, reason: 'DEVICE_OFFLINE' };
  const health = deviceHealthSchema.safeParse(row.health);
  if (
    !health.success ||
    !health.data.agentVersion ||
    !valid(health.data.agentVersion) ||
    !gte(health.data.agentVersion, '7.2.0')
  )
    return { available: false, reason: 'AGENT_UPDATE_REQUIRED' };
  return { available: true, reason: null };
}
const deviceQuery = z
  .object({
    cursor: z.string().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    ownerId: resourceId.optional(),
    paired: z.enum(['true', 'false']).optional(),
    online: z.enum(['true', 'false']).optional(),
  })
  .strict();
export async function listAdminDevices(actorId: string, input: unknown) {
  const query = deviceQuery.parse(input),
    conditions: Prisma.DeviceWhereInput[] = [];
  if (query.ownerId) conditions.push({ ownerId: query.ownerId });
  if (query.paired) conditions.push({ ownerId: query.paired === 'true' ? { not: null } : null });
  const cutoff = new Date(Date.now() - 600000);
  if (query.online)
    conditions.push(
      query.online === 'true'
        ? { lastSeenAt: { gte: cutoff } }
        : { OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: cutoff } }] },
    );
  if (query.cursor) {
    if (!(await db.device.findUnique({ where: { id: query.cursor }, select: { id: true } })))
      throw new AppError(400, 'INVALID_CURSOR', 'Unknown device cursor.');
    conditions.push({ id: { gt: query.cursor } });
  }
  const rows = await db.device.findMany({
    where: { AND: conditions },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
  });
  const page = pageRows(rows, query.limit, (row) => row.id);
  return {
    devices: page.rows.map((row) => administrativeDevice(row, actorId)),
    nextCursor: page.nextCursor,
    ...metadata(),
  };
}
export async function adminDeviceDetail(actorId: string, id: string) {
  const row = await db.device.findUnique({
    where: { id },
    include: { owner: { select: { id: true, email: true, displayName: true, disabledAt: true } } },
  });
  if (!row) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  const consent = row.ownerId
    ? await db.deviceLogConsent.findFirst({
        where: {
          deviceId: id,
          generation: row.generation,
          ownerId: row.ownerId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { expiresAt: 'desc' },
        select: { expiresAt: true },
      })
    : null;
  return {
    device: administrativeDevice(row, actorId),
    owner: row.owner
      ? { ...row.owner, disabledAt: row.owner.disabledAt?.toISOString() ?? null }
      : null,
    generation: row.generation,
    diagnostics: {
      ...diagnosticAvailability(row, Boolean(row.owner?.disabledAt)),
      latestConsentExpiresAt: consent?.expiresAt.toISOString() ?? null,
    },
    ...metadata(),
  };
}
