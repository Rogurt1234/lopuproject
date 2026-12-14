import type { Request } from 'express';
import type { ClientError, Prisma } from '@prisma/client';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { lockAccountAdministration } from '../db/administration-lock.js';
import { AppError } from '../lib/errors.js';
import {
  clientErrorInputSchema,
  clientErrorSchema,
  clientErrorRoutes,
  clientErrorNames,
  clientErrorHeadersSchema,
  type ClientErrorInput,
  type ClientErrorDto,
} from '../api/client-error-types.js';
import { tokenHash } from './account-security.js';

export const clientErrorOrigin = () => 'real';
export const clientErrorMeta = (at = new Date().toISOString()) => ({
  updatedAt: at,
  stale: false,
  source: {
    id: 'hommik:client-errors' as const,
    type: 'derived' as const,
    observedAt: at,
  },
});
export function sanitizeClientError(input: ClientErrorInput) {
  let path = '/other';
  try {
    path =
      decodeURIComponent(new URL(input.route, 'https://client.invalid').pathname).replace(
        /\/+$/,
        '',
      ) || '/';
  } catch {
    path = '/other';
  }
  let routeTemplate: ClientErrorDto['routeTemplate'] = '/other';
  if ((clientErrorRoutes as readonly string[]).includes(path) && !path.includes(':'))
    routeTemplate = path as ClientErrorDto['routeTemplate'];
  else if (/^\/turud\/[^/]+$/.test(path)) routeTemplate = '/turud/:symbol';
  else if (/^\/riik\/[^/]+$/.test(path)) routeTemplate = '/riik/:iso2';
  else if (/^\/admin\/[^/]+(?:\/[^/]+)?$/.test(path)) routeTemplate = '/admin/:section';
  const errorName = (clientErrorNames as readonly string[]).includes(input.errorName ?? '')
    ? (input.errorName as ClientErrorDto['errorName'])
    : 'UnknownError';
  const frames = (input.frames ?? []).flatMap((frame) => {
    const file = frame.file.split(/[?#]/)[0]!.split(/[\\/]/).at(-1) ?? '';
    const assetHash = /-([A-Za-z0-9_-]{8})\.m?js$/.exec(file)?.[1];
    return assetHash ? [{ assetHash, line: frame.line, column: frame.column }] : [];
  });
  return { routeTemplate, version: input.version, kind: input.kind, errorName, frames };
}
export const clientErrorDto = (row: ClientError) =>
  clientErrorSchema.parse({
    id: row.id,
    routeTemplate: row.routeTemplate,
    version: row.version,
    kind: row.kind,
    errorName: row.errorName,
    frames: row.frames,
    userId: row.userId,
    deviceId: row.deviceId,
    deviceGeneration: row.deviceGeneration,
    createdAt: row.createdAt.toISOString(),
  });
async function attribution(tx: Prisma.TransactionClient, req: Request, input: ClientErrorInput) {
  const generation = clientErrorHeadersSchema.parse(req.headers)['x-hommik-generation'];
  if (req.device) {
    if (!/^(?:0|[1-9]\d*)$/.test(req.get('X-Hommik-Generation') ?? ''))
      throw new AppError(400, 'VALIDATION_ERROR', 'A display generation is required.');
    if (generation === undefined)
      throw new AppError(400, 'VALIDATION_ERROR', 'A display generation is required.');
    if (input.deviceId && input.deviceId !== req.device.id)
      throw new AppError(403, 'DEVICE_SCOPE_FORBIDDEN', 'The report cannot claim another display.');
    if (generation !== req.device.generation)
      throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
    const current = await tx.device.updateMany({
      where: {
        id: req.device.id,
        ownerId: req.device.ownerId,
        generation: req.device.generation,
        tokenHash: tokenHash(req.get('Authorization')!.slice(7)),
      },
      data: { generation: req.device.generation },
    });
    if (!current.count) throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
    if (
      req.device.ownerId &&
      !(await tx.user.findFirst({
        where: { id: req.device.ownerId, disabledAt: null },
        select: { id: true },
      }))
    )
      throw new AppError(403, 'ACCOUNT_DISABLED', 'The account is disabled.');
    return {
      userId: req.device.ownerId,
      deviceId: req.device.id,
      deviceGeneration: req.device.generation,
    };
  }
  if (req.user) {
    if (!req.sessionId) throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
    const session = await tx.session.findFirst({
      where: {
        id: req.sessionId,
        userId: req.user.id,
        expiresAt: { gt: new Date() },
        user: { disabledAt: null },
      },
      select: { id: true },
    });
    if (!session) throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
    const device = input.deviceId
      ? await tx.device.findFirst({
          where: { id: input.deviceId, ownerId: req.user.id },
          select: { id: true, generation: true },
        })
      : null;
    if (input.deviceId && !device)
      throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
    if (device && generation !== undefined && generation !== device.generation)
      throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
    return {
      userId: req.user.id,
      deviceId: device?.id ?? null,
      deviceGeneration: device?.generation ?? null,
    };
  }
  if (input.deviceId)
    throw new AppError(403, 'DEVICE_SCOPE_FORBIDDEN', 'Sign in or authenticate this display.');
  return { userId: null, deviceId: null, deviceGeneration: null };
}
export async function collectClientError(req: Request, input: ClientErrorInput) {
  if (!config.CLIENT_ERRORS_ENABLED)
    throw new AppError(503, 'FEATURE_DISABLED', 'Client error reporting is disabled.');
  const safe = sanitizeClientError(clientErrorInputSchema.parse(input));
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      const actor = await attribution(tx, req, input),
        origin = clientErrorOrigin();
      await tx.clientError.deleteMany({
        where: {
          origin,
          createdAt: { lt: new Date(Date.now() - config.CLIENT_ERROR_RETENTION_DAYS * 86400000) },
        },
      });
      const boundary = (
        await tx.clientError.findMany({
          where: { origin },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: config.CLIENT_ERROR_MAX_RECORDS - 1,
          take: 1,
          select: { id: true, createdAt: true },
        })
      )[0];
      if (boundary)
        await tx.clientError.deleteMany({
          where: {
            origin,
            OR: [
              { createdAt: { lt: boundary.createdAt } },
              { createdAt: boundary.createdAt, id: { lte: boundary.id } },
            ],
          },
        });
      return tx.clientError.create({ data: { ...safe, ...actor, origin } });
    }),
  );
  return {
    reportId: row.id,
    accepted: true as const,
    ...clientErrorMeta(row.createdAt.toISOString()),
  };
}
