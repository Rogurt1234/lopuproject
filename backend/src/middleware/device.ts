import type { RequestHandler, Request } from 'express';
import { db } from '../db/client.js';
import { tokenHash } from '../services/account-security.js';
import { AppError } from '../lib/errors.js';
declare global {
  namespace Express {
    interface Request {
      device?: { id: string; generation: number; ownerId: string | null };
    }
  }
}
export const authenticateDevice: RequestHandler = async (req, res, next) => {
  const auth = req.get('authorization');
  if (!auth) return next();
  if (!/^Bearer [a-f0-9]{64}$/.test(auth))
    throw new AppError(401, 'DEVICE_TOKEN_INVALID', 'Invalid device credential.');
  const hash = tokenHash(auth.slice(7));
  const recovery = req.method === 'POST' && /^\/devices\/[^/]+\/setup-credential$/.test(req.path);
  const select = {
    id: true,
    generation: true,
    ownerId: true,
    tokenHash: true,
    setupRecoveryHash: true,
    owner: {
      select: {
        displayName: true,
        disabledAt: true,
        preferences: { select: { revision: true, document: true, language: true } },
      },
    },
  } as const;
  const row = recovery
    ? await db.device.findFirst({
        where: { OR: [{ tokenHash: hash }, { setupRecoveryHash: hash }] },
        select,
      })
    : await db.device.findUnique({ where: { tokenHash: hash }, select });
  if (!row) throw new AppError(401, 'DEVICE_TOKEN_INVALID', 'Invalid device credential.');
  req.device = { id: row.id, generation: row.generation, ownerId: row.ownerId };
  req.user = undefined;
  req.role = undefined;
  req.adminModeOff = undefined;
  req.sessionId = undefined;
  res.locals.language = undefined;
  res.locals.formatDocument = row.owner?.preferences?.document;
  res.locals.formatLanguage = row.owner?.preferences?.language;
  res.locals.preferencesRevision = row.owner?.preferences?.revision;
  res.locals.ownerName = row.owner?.displayName;
  if (row.owner?.disabledAt)
    throw new AppError(403, 'ACCOUNT_DISABLED', 'The display owner account has been disabled.');
  const draftPreview =
    req.method === 'GET' && /^\/onboarding\/drafts\/[^/]+\/preview$/.test(req.path);
  const allowed =
    draftPreview ||
    (req.method === 'GET' && !/^\/(?:me|admin|onboarding|auth|devices)(?:\/|$)/.test(req.path)) ||
    (req.method === 'POST' && req.path === '/client-errors') ||
    req.path === '/devices/register' ||
    req.path === '/devices/pairing-code' ||
    req.path === '/stream' ||
    (req.method === 'GET' && req.path === '/capabilities') ||
    req.path.startsWith(`/devices/${row.id}/`) ||
    (req.method === 'GET' &&
      /^\/(img(?:\/info)?|weather|electricity(?:\/window)?|markets|currency|nameday|calendar\/today|layers(?:\/[a-z-]+)?|presets|media\/[^/]+\.webp|narration\/audio\/[a-f0-9]{64})$/.test(
        req.path,
      ));
  if (!allowed)
    throw new AppError(
      403,
      'DEVICE_SCOPE_FORBIDDEN',
      'This device credential cannot access account APIs.',
    );
  if (
    !row.ownerId &&
    !draftPreview &&
    !['/devices/register', '/devices/pairing-code', '/client-errors', '/time'].includes(req.path) &&
    !(req.method === 'GET' && req.path === '/stream' && req.query.topics === 'device') &&
    !/^\/devices\/[^/]+\/(status|heartbeat|update|broadcasts|log-requests|feature-flags|setup-session|setup-credential|actions(?:\/[^/]+\/ack)?)$/.test(
      req.path,
    )
  )
    throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  if (!recovery && row.setupRecoveryHash && row.tokenHash === hash)
    await db.device.updateMany({
      where: { id: row.id, tokenHash: hash, setupRecoveryHash: row.setupRecoveryHash },
      data: { setupRecoveryHash: null },
    });
  next();
};
export const requireDevice: RequestHandler = (req, _res, next) => {
  if (!req.device)
    throw new AppError(401, 'DEVICE_AUTH_REQUIRED', 'Device authentication required.');
  next();
};
export async function ownedDevice(req: Request, id: string, allowAdmin = false) {
  const row = await db.device.findUnique({ where: { id } });
  if (
    !row ||
    !(req.device?.id === id || req.user?.id === row.ownerId || (allowAdmin && req.role === 'admin'))
  )
    throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
  return row;
}
