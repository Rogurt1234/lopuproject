import type { Device, Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import { qrMode } from '../api/remote-display.js';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { ZONE } from '../lib/time.js';
import { secretToken, tokenHash } from './account-security.js';

const windowMs = 30 * 60000;
const overlapMs = 2 * 60000;
export const invalidRemote = () =>
  new AppError(401, 'REMOTE_SESSION_REQUIRED', 'Scan the display QR to open a remote session.');
const locked = () =>
  new AppError(403, 'REMOTE_LOCKED', 'This display is restricted to its signed-in household.');
const notFound = () => new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
const codeHash = (raw: string) => tokenHash('remote:code:' + raw);
const sessionHash = (raw: string) => tokenHash('remote:session:' + raw);
const expiry = () => new Date(Date.now() + windowMs);

export async function lockDisplay(tx: Prisma.TransactionClient, id: string) {
  const matches = await tx.$queryRaw<
    { id: string }[]
  >`SELECT "id" FROM "Device" WHERE "id" = ${id} FOR UPDATE`;
  if (!matches.length) throw notFound();
  const device = await tx.device.findUniqueOrThrow({ where: { id } });
  if (!device.ownerId) throw notFound();
  return device;
}

export function accessMode(device: Device) {
  const mode = qrMode.parse(device.remoteMode);
  return mode === 'locked_24h' && +(device.remoteLockedUntil ?? 0) <= Date.now()
    ? 'everyone_view'
    : mode;
}

export async function householdAccess(
  client: Pick<Prisma.TransactionClient, 'householdDevice'>,
  device: Device,
  userId?: string,
) {
  if (!userId || !device.ownerId) return false;
  if (device.ownerId === userId) return true;
  return !!(await client.householdDevice.findFirst({
    where: {
      deviceId: device.id,
      userId: device.ownerId,
      household: {
        origin: 'real',
        AND: [{ members: { some: { userId } } }, { members: { some: { userId: device.ownerId } } }],
      },
    },
    select: { deviceId: true },
  }));
}

export async function ownerDisplay(deviceId: string, userId: string) {
  const device = await db.device.findUnique({ where: { id: deviceId } });
  if (!device || !(await householdAccess(db, device, userId))) throw notFound();
  return device;
}

export async function requireHousehold(
  tx: Prisma.TransactionClient,
  device: Device,
  userId: string,
) {
  if (!(await householdAccess(tx, device, userId))) throw notFound();
}

export async function cornerQr(id: string, generation: number, next: boolean) {
  return db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    if (device.generation !== generation) throw notFound();
    const now = Date.now();
    let start = Math.floor(now / windowMs) * windowMs;
    if (next && now >= start + windowMs - overlapMs) start += windowMs;
    // A keyed PRF provides 96 unpredictable bits and lets independent workers issue the same code.
    const raw = Buffer.from(
      tokenHash(`remote:window:${id}:${generation}:${start}`).slice(0, 24),
      'hex',
    ).toString('base64url');
    const hash = codeHash(raw);
    const validFrom = new Date(start);
    const expiresAt = new Date(start + windowMs + overlapMs);
    await tx.deviceRemoteCode.upsert({
      where: { hash },
      create: { hash, deviceId: id, generation, validFrom, expiresAt },
      update: {},
    });
    return {
      url: new URL('/r/' + raw, config.PUBLIC_APP_URL).href,
      validFrom: validFrom.toISOString(),
      expiresAt: expiresAt.toISOString(),
      rotateAt: new Date(start + windowMs).toISOString(),
    };
  });
}

export async function openRemote(raw: string, userId?: string) {
  const hash = codeHash(raw);
  return db.$transaction(async (tx) => {
    const key = await tx.deviceRemoteCode.findUnique({ where: { hash } });
    if (!key) throw invalidRemote();
    const device = await lockDisplay(tx, key.deviceId);
    const now = Date.now();
    if (key.generation !== device.generation || +key.validFrom > now || +key.expiresAt <= now)
      throw invalidRemote();
    const full = await householdAccess(tx, device, userId);
    if (!full && accessMode(device) !== 'everyone_view') throw locked();
    if (
      !full &&
      (await tx.deviceRemoteSession.count({
        where: {
          deviceId: device.id,
          tokenHash: hash,
          expiresAt: { gt: new Date(now + windowMs - 60000) },
        },
      })) >= 30
    )
      throw new AppError(429, 'RATE_LIMITED', 'Too many setup scans. Retry in a minute.');
    const token = secretToken();
    const expiresAt = expiry();
    await tx.deviceRemoteSession.create({
      data: {
        hash: sessionHash(token),
        deviceId: device.id,
        generation: device.generation,
        tokenHash: hash,
        full,
        expiresAt,
      },
    });
    const date = new Date(DateTime.fromMillis(now, { zone: ZONE }).toISODate()!);
    const identity = { deviceId: device.id, generation: device.generation, date };
    await tx.deviceRemoteScanDay.upsert({
      where: { deviceId_generation_date: identity },
      create: { ...identity, count: 1 },
      update: { count: { increment: 1 } },
    });
    return {
      token,
      deviceId: device.id,
      rights: full ? ('full' as const) : ('view' as const),
      expiresAt: expiresAt.toISOString(),
    };
  });
}

export async function remoteSession(
  tx: Prisma.TransactionClient,
  device: Device,
  raw: string | undefined,
  userId?: string,
) {
  if (!raw) throw invalidRemote();
  const session = await tx.deviceRemoteSession.findUnique({ where: { hash: sessionHash(raw) } });
  if (
    !session ||
    session.deviceId !== device.id ||
    session.generation !== device.generation ||
    +session.expiresAt <= Date.now()
  )
    throw invalidRemote();
  const full = await householdAccess(tx, device, userId);
  if (session.full && !full) throw invalidRemote();
  if (!full && accessMode(device) !== 'everyone_view') throw locked();
  const expiresAt = expiry();
  await tx.deviceRemoteSession.update({ where: { hash: session.hash }, data: { expiresAt } });
  return { session, full, expiresAt };
}
