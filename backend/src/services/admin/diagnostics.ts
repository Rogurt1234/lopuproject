import { createHash } from 'node:crypto';
import type { DeviceLogConsent, DeviceLogRequest, Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import {
  logConsentSchema,
  logRecordSchema,
  logRequestSchema,
  logResultInput,
} from '../../api/admin-types.js';
import { finishAdminAudit } from './audit.js';
import { metadata, requireCurrentAdmin } from './common.js';
import { diagnosticAvailability } from './devices.js';
import { z } from 'zod';

export const consentDto = (row: DeviceLogConsent) =>
  logConsentSchema.parse({
    id: row.id,
    deviceId: row.deviceId,
    generation: row.generation,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    usedAt: row.usedAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
  });
export function logRequestDto(row: DeviceLogRequest, consent: DeviceLogConsent) {
  let status = row.status,
    reason = row.reason;
  if (consent.revokedAt) {
    status = 'unavailable';
    reason = 'CONSENT_REVOKED';
  } else if (+consent.expiresAt <= Date.now()) {
    status = 'expired';
    reason = 'CONSENT_EXPIRED';
  } else if (status === 'pending' && +row.expiresAt <= Date.now()) {
    status = 'expired';
    reason = 'REQUEST_EXPIRED';
  }
  return logRequestSchema.parse({
    id: row.id,
    deviceId: row.deviceId,
    generation: row.generation,
    consentId: row.consentId,
    status,
    reason,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  });
}
async function lockDevice(tx: Prisma.TransactionClient, id: string) {
  const locked = await tx.device.updateMany({
    where: { id },
    data: { generation: { increment: 0 } },
  });
  if (!locked.count) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  return tx.device.findUniqueOrThrow({
    where: { id },
    include: { owner: { select: { disabledAt: true } } },
  });
}
function requireOwner(
  row: { ownerId: string | null; owner: { disabledAt: Date | null } | null },
  ownerId: string,
) {
  if (row.ownerId !== ownerId) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  if (row.owner?.disabledAt) throw new AppError(403, 'ACCOUNT_DISABLED', 'Account is disabled.');
}
function validConsent(
  row: DeviceLogConsent | null,
  device: { id: string; generation: number; ownerId: string | null },
) {
  if (
    !row ||
    row.deviceId !== device.id ||
    row.generation !== device.generation ||
    row.ownerId !== device.ownerId
  )
    throw new AppError(403, 'DIAGNOSTIC_CONSENT_REQUIRED', 'The current owner must consent.');
  if (row.revokedAt || +row.expiresAt <= Date.now())
    throw new AppError(403, 'DIAGNOSTIC_CONSENT_EXPIRED', 'Consent expired or was revoked.');
  return row;
}
export async function ownerLogConsents(ownerId: string, deviceId: string) {
  const device = await db.device.findFirst({
    where: { id: deviceId, ownerId },
    select: { generation: true },
  });
  if (!device) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  const rows = await db.deviceLogConsent.findMany({
    where: {
      deviceId,
      ownerId,
      generation: device.generation,
      device: { ownerId, generation: device.generation },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return { consents: rows.map(consentDto), ...metadata() };
}
export async function grantLogConsent(ownerId: string, deviceId: string, durationMinutes: number) {
  const minutes = z.number().int().min(5).max(20).parse(durationMinutes);
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const device = await lockDevice(tx, deviceId);
      requireOwner(device, ownerId);
      const active = await tx.deviceLogConsent.findFirst({
        where: {
          deviceId,
          generation: device.generation,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      });
      if (active)
        throw new AppError(
          409,
          'CONSENT_ALREADY_ACTIVE',
          'Revoke the current consent before granting another.',
        );
      return tx.deviceLogConsent.create({
        data: {
          deviceId,
          generation: device.generation,
          ownerId,
          expiresAt: new Date(Date.now() + minutes * 60000),
        },
      });
    }),
  );
  return { consent: consentDto(row), ...metadata() };
}
export async function revokeLogConsent(ownerId: string, deviceId: string, consentId: string) {
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const device = await lockDevice(tx, deviceId);
      requireOwner(device, ownerId);
      const consent = await tx.deviceLogConsent.findFirst({
        where: { id: consentId, deviceId, ownerId, generation: device.generation },
      });
      if (!consent) throw new AppError(404, 'NOT_FOUND', 'Consent not found.');
      await tx.deviceLogConsent.update({
        where: { id: consentId },
        data: { revokedAt: consent.revokedAt ?? new Date() },
      });
      await tx.deviceLogRequest.updateMany({
        where: { consentId },
        data: { records: [], resultHash: null, status: 'unavailable', reason: 'CONSENT_REVOKED' },
      });
    }),
  );
}
export async function requestDeviceLogs(
  actorId: string,
  deviceId: string,
  consentId: string,
  auditId?: string,
) {
  await (await import('../flags/index.js')).assertFeatureRule('device.diagnostics', { deviceId });
  const created = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const device = await lockDevice(tx, deviceId);
      if (device.owner?.disabledAt)
        throw new AppError(403, 'ACCOUNT_DISABLED', 'Owner account is disabled.');
      const consent = validConsent(
        await tx.deviceLogConsent.findUnique({ where: { id: consentId } }),
        device,
      );
      if (consent.usedAt)
        throw new AppError(409, 'DIAGNOSTIC_CONSENT_USED', 'Consent has already been used.');
      const capability = diagnosticAvailability(device);
      if (!capability.available) {
        if (capability.reason === 'AGENT_UPDATE_REQUIRED')
          throw new AppError(409, 'AGENT_UPDATE_REQUIRED', 'Agent update required.');
        throw new AppError(409, 'DEVICE_OFFLINE', 'Display is offline.');
      }
      const row = await tx.deviceLogRequest.create({
        data: {
          deviceId,
          generation: device.generation,
          consentId,
          requestedById: actorId,
          expiresAt: new Date(Math.min(+consent.expiresAt, Date.now() + 300000)),
          records: [],
        },
      });
      await tx.deviceLogConsent.update({ where: { id: consentId }, data: { usedAt: new Date() } });
      await finishAdminAudit(tx, auditId, 202);
      return { row, consent };
    }),
  );
  return { request: logRequestDto(created.row, created.consent), ...metadata() };
}
export async function listLogRequests(deviceId: string, pendingOnly = false) {
  if (pendingOnly)
    await (await import('../flags/index.js')).assertFeatureRule('device.diagnostics', { deviceId });
  const device = await db.device.findUnique({
    where: { id: deviceId },
    select: { ownerId: true, generation: true },
  });
  if (!device) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  if (!device.ownerId) return { requests: [], ...metadata() };
  const rows = await db.deviceLogRequest.findMany({
    where: {
      deviceId,
      generation: device.generation,
      device: { ownerId: device.ownerId, generation: device.generation },
      consent: {
        ownerId: device.ownerId,
        ...(pendingOnly ? { revokedAt: null, expiresAt: { gt: new Date() } } : {}),
      },
      ...(pendingOnly ? { status: 'pending', expiresAt: { gt: new Date() } } : {}),
    },
    include: { consent: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return { requests: rows.map((row) => logRequestDto(row, row.consent)), ...metadata() };
}
export async function readDeviceLogs(deviceId: string, requestId: string) {
  await (await import('../flags/index.js')).assertFeatureRule('device.diagnostics', { deviceId });
  const device = await db.device.findUnique({
    where: { id: deviceId },
    include: { owner: { select: { disabledAt: true } } },
  });
  if (!device) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  if (device.owner?.disabledAt)
    throw new AppError(403, 'ACCOUNT_DISABLED', 'Owner account is disabled.');
  const row = await db.deviceLogRequest.findFirst({
    where: {
      id: requestId,
      deviceId,
      generation: device.generation,
      device: { ownerId: device.ownerId, generation: device.generation },
    },
    include: { consent: true },
  });
  if (!row) throw new AppError(404, 'LOG_REQUEST_NOT_FOUND', 'Log request not found.');
  validConsent(row.consent, device);
  return {
    request: logRequestDto(row, row.consent),
    records: row.status === 'completed' ? z.array(logRecordSchema).parse(row.records) : [],
    ...metadata(),
  };
}
export async function submitDeviceLogs(
  deviceId: string,
  generation: number,
  requestId: string,
  body: unknown,
) {
  await (await import('../flags/index.js')).assertFeatureRule('device.diagnostics', { deviceId });
  const input = logResultInput.parse(body),
    hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const device = await lockDevice(tx, deviceId);
      if (device.generation !== generation)
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      if (device.owner?.disabledAt)
        throw new AppError(403, 'ACCOUNT_DISABLED', 'Owner account is disabled.');
      const row = await tx.deviceLogRequest.findFirst({
        where: { id: requestId, deviceId, generation },
        include: { consent: true },
      });
      if (!row) throw new AppError(404, 'LOG_REQUEST_NOT_FOUND', 'Log request not found.');
      validConsent(row.consent, device);
      if (row.resultHash) {
        if (row.resultHash === hash) return;
        throw new AppError(409, 'LOG_RESULT_CONFLICT', 'A different result was already stored.');
      }
      if (row.status !== 'pending' || +row.expiresAt <= Date.now())
        throw new AppError(409, 'LOG_REQUEST_EXPIRED', 'Log request expired.');
      await tx.deviceLogRequest.update({
        where: { id: requestId },
        data: {
          status: input.status,
          reason: input.reason,
          records: input.records as Prisma.InputJsonValue,
          resultHash: hash,
          completedAt: new Date(),
        },
      });
    }),
  );
  return { accepted: true as const, ...metadata() };
}
export async function expireDiagnosticRecords() {
  await databaseWrite(() =>
    db.deviceLogRequest.updateMany({
      where: {
        OR: [
          { consent: { expiresAt: { lte: new Date() } } },
          { consent: { revokedAt: { not: null } } },
        ],
      },
      data: { records: [], resultHash: null },
    }),
  );
}
