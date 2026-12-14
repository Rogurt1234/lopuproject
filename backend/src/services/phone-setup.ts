import { randomBytes, randomInt } from 'node:crypto';
import { Prisma, type Device, type DeviceSetupCode } from '@prisma/client';
import { z } from 'zod';
import { issueSetupInput } from '../api/phone-setup.js';
import { displaySettingsSchema, screenSchema } from '../api/device-types.js';
import { deviceProfile } from '../api/remote-display.js';
import { orderedFavourites } from '../api/stop-picker.js';
import type { PreferencesDocument } from '../api/preferences-types.js';
import { config } from '../config.js';
import { lockAccountAdministration } from '../db/administration-lock.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { logger } from '../logger.js';
import { tokenHash, secretToken } from './account-security.js';
import { sendEmail } from './delivery.js';
import { deviceDto } from './devices.js';
import { defaultDeviceProfile } from './display-profile.js';
import { getPreferences } from './preferences.js';
import { invalidateFeatureRules } from './flags/index.js';
import { publishDeviceStream } from './stream.js';

const setupTtl = 30 * 60000;
const inactiveTtl = 15 * 60000;
const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const expired = () => new AppError(404, 'SETUP_EXPIRED', 'Setup link is invalid or expired.');
const codeHash = (code: string) => tokenHash('setup:code:' + code);
const linkHash = (token: string) => tokenHash('setup:link:' + token);
export const phoneHash = (token: string) => tokenHash('setup:phone:' + token);
const replacement = (device: Device, oldHash: string, generation: number) =>
  tokenHash(`setup:device:${device.id}:${generation}:${oldHash}`);

export async function lockDevice(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT "id" FROM "Device" WHERE "id" = ${id} FOR UPDATE`;
  if (!rows.length) throw expired();
  return tx.device.findUniqueOrThrow({ where: { id } });
}

function frame(device: Device) {
  return {
    deviceId: device.id,
    generation: device.generation,
    updatedAt: new Date().toISOString(),
  };
}

function emitSetup(
  type: 'setup.opened' | 'setup.progress' | 'device.paired',
  device: Device,
  payload: Record<string, unknown> = {},
) {
  return publishDeviceStream(
    type,
    { ...frame(device), ...payload },
    device.id,
    device.generation,
  ).catch(() => {
    logger.warn({ event: type, deviceId: device.id }, 'Display setup event delivery failed');
  });
}

export async function issuePhoneSetup(
  deviceId: string,
  generation: number,
  input: z.infer<typeof issueSetupInput>,
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const raw = randomBytes(16).toString('base64url');
    const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
    const shortCode = code.slice(0, 3) + '-' + code.slice(3);
    try {
      const expiresAt = await db.$transaction(async (tx) => {
        const device = await lockDevice(tx, deviceId);
        if (device.ownerId || device.generation !== generation)
          throw new AppError(409, 'DEVICE_ALREADY_PAIRED', 'This display is already paired.');
        const now = new Date();
        if (device.setupBootId !== input.bootId) {
          await tx.deviceSetupCode.deleteMany({ where: { deviceId } });
          await tx.device.update({
            where: { id: deviceId },
            data: {
              setupBootId: input.bootId,
              setupPhoneHash: null,
              setupPhoneUntil: null,
              setupPhoneCodeHash: null,
            },
          });
        } else {
          await tx.deviceSetupCode.deleteMany({ where: { deviceId, expiresAt: { lte: now } } });
          const keep = await tx.deviceSetupCode.findMany({
            where: { deviceId },
            orderBy: { expiresAt: 'desc' },
            take: 1,
            select: { hash: true },
          });
          await tx.deviceSetupCode.deleteMany({
            where: {
              deviceId,
              hash: { notIn: [...keep.map(({ hash }) => hash), device.setupPhoneCodeHash ?? ''] },
            },
          });
        }
        const expiresAt = new Date(+now + setupTtl);
        await tx.deviceSetupCode.create({
          data: {
            hash: linkHash(raw),
            shortCodeHash: codeHash(shortCode),
            deviceId,
            generation,
            expiresAt,
            model: input.model,
            screenSize: input.screenSize,
            orientation: input.orientation,
          },
        });
        return expiresAt;
      });
      return {
        setupUrl: new URL('/seo/' + raw, config.PUBLIC_APP_URL).href,
        shortCode,
        expiresAt: expiresAt.toISOString(),
      };
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002' ||
        attempt === 2
      )
        throw error;
    }
  }
  throw new AppError(503, 'SERVICE_STARTING', 'Try again shortly.');
}

export function setupDetails(setup: DeviceSetupCode, device: Device) {
  const defaults = displaySettingsSchema.parse(device.settings);
  return {
    suggestedName: 'Hommik-' + device.serialSuffix.toUpperCase(),
    model: setup.model,
    screenSize: setup.screenSize ? screenSchema.parse(setup.screenSize) : defaults.screenSize,
    orientation: setup.orientation ?? defaults.orientation,
    status: 'available' as const,
    expiresAt: setup.expiresAt.toISOString(),
  };
}

export async function openPhoneSetup(
  key: { token: string } | { code: string },
  activePhone?: string,
) {
  const where: Prisma.DeviceSetupCodeWhereUniqueInput =
    'token' in key ? { hash: linkHash(key.token) } : { shortCodeHash: codeHash(key.code) };
  const result = await db.$transaction(async (tx) => {
    const lookup = await tx.deviceSetupCode.findUnique({ where, select: { deviceId: true } });
    if (!lookup) throw expired();
    const device = await lockDevice(tx, lookup.deviceId);
    const setup = await tx.deviceSetupCode.findUnique({ where });
    const now = Date.now();
    if (
      !setup ||
      +setup.expiresAt <= now ||
      device.ownerId ||
      setup.generation !== device.generation
    )
      throw expired();
    const held = device.setupPhoneHash && +(device.setupPhoneUntil ?? 0) > now;
    if (held && (!activePhone || phoneHash(activePhone) !== device.setupPhoneHash))
      throw new AppError(409, 'SETUP_IN_USE', 'Seda ekraani seadistatakse juba teises telefonis.');
    const phone = held && activePhone ? activePhone : secretToken();
    const ttl = Math.min(inactiveTtl, +setup.expiresAt - now);
    await tx.device.update({
      where: { id: device.id },
      data: {
        setupPhoneHash: phoneHash(phone),
        setupPhoneUntil: new Date(now + ttl),
        setupPhoneCodeHash: setup.hash,
      },
    });
    return { phone, ttl, info: setupDetails(setup, device), device, opened: !held };
  });
  if (result.opened) {
    await emitSetup('setup.opened', result.device);
    await emitSetup('setup.progress', result.device, { step: 'opened' });
  }
  return result;
}

export async function boundPhoneSetup(tx: Prisma.TransactionClient, hash: string) {
  const lookup = await tx.device.findUnique({
    where: { setupPhoneHash: hash },
    select: { id: true },
  });
  if (!lookup) throw expired();
  const device = await lockDevice(tx, lookup.id);
  if (
    device.ownerId ||
    device.setupPhoneHash !== hash ||
    +(device.setupPhoneUntil ?? 0) <= Date.now() ||
    !device.setupPhoneCodeHash
  )
    throw expired();
  const setup = await tx.deviceSetupCode.findUnique({ where: { hash: device.setupPhoneCodeHash } });
  if (!setup || setup.generation !== device.generation || +setup.expiresAt <= Date.now())
    throw expired();
  return { device, setup };
}

export async function attachPhoneDevice(
  tx: Prisma.TransactionClient,
  device: Device,
  userId: string,
  info: Pick<ReturnType<typeof setupDetails>, 'screenSize' | 'orientation'>,
  {
    copyFrom,
    selection,
    draftPreferences,
  }: {
    copyFrom?: string;
    selection?: z.infer<typeof orderedFavourites>;
    draftPreferences?: PreferencesDocument;
  } = {},
) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { email: true, disabledAt: true },
  });
  if (!user || user.disabledAt) throw new AppError(403, 'ACCOUNT_DISABLED', 'Account is disabled.');
  let settings = displaySettingsSchema.parse(device.settings);
  let sourceProfile: Prisma.JsonValue | null = null;
  if (copyFrom) {
    const source = await tx.device.findFirst({ where: { id: copyFrom, ownerId: userId } });
    if (!source) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display to copy was not found.');
    settings = displaySettingsSchema.parse(source.settings);
    sourceProfile = source.remoteProfile;
  }
  const generation = device.generation + 1;
  const updatedSettings = displaySettingsSchema.parse({
    ...settings,
    screenSize: info.screenSize,
    orientation: info.orientation,
    rotationDegrees: 0,
    revision: 1,
    updatedAt: new Date().toISOString(),
  });
  const profile = deviceProfile.parse(
    sourceProfile ??
      defaultDeviceProfile(updatedSettings, draftPreferences ?? (await getPreferences(userId, tx))),
  );
  const updated = await tx.device.update({
    where: { id: device.id },
    data: {
      ownerId: userId,
      generation,
      name: 'Hommik-' + device.serialSuffix.toUpperCase(),
      tokenHash: tokenHash(replacement(device, device.tokenHash, generation)),
      setupRecoveryHash: device.tokenHash,
      setupPhoneHash: null,
      setupPhoneUntil: null,
      setupPhoneCodeHash: null,
      settings: { ...updatedSettings, scenes: profile.scenes },
      remoteProfile: selection
        ? deviceProfile.parse({ ...profile, transport: selection })
        : profile,
    },
  });
  await tx.deviceSetupCode.deleteMany({ where: { deviceId: device.id } });
  await tx.pairingCode.deleteMany({ where: { deviceId: device.id } });
  await tx.deviceClaimAudit.create({ data: { deviceId: device.id, userId, generation } });
  await tx.pendingSetupClaim.deleteMany({ where: { deviceId: device.id } });
  return { device: updated, email: user.email };
}

export async function claimPhoneSetup(
  phone: string | undefined,
  userId: string,
  copyFrom?: string,
) {
  if (!phone) throw expired();
  const result = await db.$transaction(async (tx) => {
    await lockAccountAdministration(tx);
    const { device, setup } = await boundPhoneSetup(tx, phoneHash(phone));
    return attachPhoneDevice(tx, device, userId, setupDetails(setup, device), { copyFrom });
  });
  return announcePhoneClaim(result, userId);
}

export async function announcePhoneClaim(
  result: Awaited<ReturnType<typeof attachPhoneDevice>>,
  userId: string,
) {
  invalidateFeatureRules();
  await emitSetup('device.paired', result.device, { paired: true });
  await emitSetup('setup.progress', result.device, { step: 'claimed' });
  void sendEmail(
    result.email,
    'Uus ekraan lisati sinu kontole',
    `Ekraan ${result.device.name} lisati sinu Hommiku kontole.`,
    undefined,
    userId,
    undefined,
    'et',
  ).catch(() => logger.warn({ deviceId: result.device.id }, 'Display claim email failed'));
  return deviceDto(result.device);
}

export async function recoverSetupCredential(deviceId: string, token: string) {
  const device = await db.device.findUnique({ where: { id: deviceId } });
  const hash = tokenHash(token);
  if (
    !device?.ownerId ||
    !device.setupRecoveryHash ||
    (hash !== device.tokenHash && hash !== device.setupRecoveryHash)
  )
    throw expired();
  return {
    deviceId,
    deviceToken: hash === device.tokenHash ? token : replacement(device, hash, device.generation),
    generation: device.generation,
  };
}
