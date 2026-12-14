import { randomInt } from 'node:crypto';
import { type Device, Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { tokenHash, secretToken } from './account-security.js';
import { AppError } from '../lib/errors.js';
import { config } from '../config.js';
import {
  defaultDisplaySettings,
  displaySettingsSchema,
  deviceHealthSchema,
  deviceSchema,
  type DisplaySettings,
} from '../api/device-types.js';
import { deepMerge } from './preferences.js';
import { publishDeviceStream, closeDeviceStreams } from './stream.js';
import { invalidateDeviceFeeds } from './device-feed-updates.js';
import { invalidateFeatureRules } from './flags/index.js';
export function deviceDto(row: Device) {
  return deviceSchema.parse({
    id: row.id,
    name: row.ownerId ? row.name : 'Hommik',
    room: row.ownerId ? row.room : null,
    serialSuffix: row.serialSuffix,
    paired: Boolean(row.ownerId),
    createdAt: row.createdAt.toISOString(),
    lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
    offline: !row.lastSeenAt || Date.now() - +row.lastSeenAt > 600000,
    health: row.health ? deviceHealthSchema.parse(row.health) : null,
    displaySettings: displaySettingsSchema.parse(row.settings),
  });
}
export async function registerDevice(serial: string, settings = defaultDisplaySettings()) {
  const serialHash = tokenHash('serial:' + serial);
  if (await db.device.findUnique({ where: { serialHash } }))
    throw new AppError(
      409,
      'DEVICE_EXISTS',
      'Serial is registered; authenticate to reset this display.',
    );
  const deviceToken = secretToken(),
    device = await databaseWrite(() =>
      db.device.create({
        data: {
          serialHash,
          serialSuffix: serial.slice(-4),
          tokenHash: tokenHash(deviceToken),
          settings: settings as Prisma.InputJsonValue,
        },
      }),
    );
  return { deviceId: device.id, deviceToken };
}
export async function pairingCode(deviceId: string) {
  const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[randomInt(alphabet.length)];
  code = code.slice(0, 3) + '-' + code.slice(3);
  const expiresAt = new Date(Date.now() + 600000);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const d = await tx.device.findUniqueOrThrow({ where: { id: deviceId } });
      if (d.ownerId)
        throw new AppError(
          409,
          'DEVICE_ALREADY_PAIRED',
          'Unpair the display before generating another code.',
        );
      await tx.pairingCode.deleteMany({ where: { deviceId } });
      await tx.pairingCode.create({
        data: { hash: tokenHash('pair:' + code), deviceId, expiresAt },
      });
    }),
  );
  const qr = new URL('/seo', config.PUBLIC_APP_URL);
  qr.searchParams.set('code', code);
  return { code, qrUrl: qr.href, expiresAt: expiresAt.toISOString() };
}
export async function pairDevice(code: string, userId: string) {
  const device = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const c = await tx.pairingCode.findUnique({ where: { hash: tokenHash('pair:' + code) } });
      if (!c || +c.expiresAt <= Date.now())
        throw new AppError(
          400,
          'PAIRING_CODE_INVALID',
          'Pairing code is invalid, expired or already used.',
        );
      const registered = await tx.device.findUniqueOrThrow({ where: { id: c.deviceId } });
      const settings = defaultDisplaySettings(displaySettingsSchema.parse(registered.settings).screenSize);
      const changed = await tx.device.updateMany({
        where: { id: c.deviceId, ownerId: null },
        data: {
          ownerId: userId,
          generation: { increment: 1 },
          settings,
          remoteProfile: Prisma.DbNull,
        },
      });
      if (changed.count !== 1)
        throw new AppError(400, 'PAIRING_CODE_INVALID', 'Display is already paired.');
      await tx.pairingCode.deleteMany({ where: { deviceId: c.deviceId } });
      return tx.device.findUniqueOrThrow({ where: { id: c.deviceId } });
    }),
  );
  invalidateFeatureRules();
  await publishDeviceStream(
    'device.paired',
    {
      deviceId: device.id,
      generation: device.generation,
      paired: true,
      updatedAt: new Date().toISOString(),
    },
    device.id,
    device.generation,
  );
  return deviceDto(device);
}
export async function unpairDevice(id: string, ownerId?: string, expectedGeneration?: number) {
  const d = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Device" WHERE "id" = ${id} FOR UPDATE`;
      const old = await tx.device.findUniqueOrThrow({ where: { id } });
      if (ownerId && old.ownerId !== ownerId)
        throw new AppError(404, 'DEVICE_NOT_FOUND', 'Display not found.');
      if (expectedGeneration !== undefined && old.generation !== expectedGeneration)
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      const row = await tx.device.update({
        where: { id },
        data: {
          ownerId: null,
          generation: { increment: 1 },
          setupRecoveryHash: null,
          setupBootId: null,
          setupPhoneHash: null,
          setupPhoneUntil: null,
          setupPhoneCodeHash: null,
          remoteProfile: Prisma.DbNull,
          remoteMode: 'everyone_view',
          remoteLockedUntil: null,
          remoteNotifications: 'daily',
          name: 'Hommik',
          room: null,
          health: Prisma.DbNull,
          settings: defaultDisplaySettings(
            displaySettingsSchema.parse(old.settings).screenSize,
          ) as Prisma.InputJsonValue,
        },
      });
      await tx.pairingCode.deleteMany({ where: { deviceId: id } });
      await tx.deviceSetupCode.deleteMany({ where: { deviceId: id } });
      await tx.deviceRemoteCode.deleteMany({ where: { deviceId: id } });
      await tx.deviceRemoteSession.deleteMany({ where: { deviceId: id } });
      await tx.deviceRemoteChange.deleteMany({ where: { deviceId: id } });
      await tx.deviceRemoteShown.deleteMany({ where: { deviceId: id } });
      await tx.deviceRemoteScanDay.deleteMany({ where: { deviceId: id } });
      await tx.devicePlan.deleteMany({ where: { deviceId: id } });
      await tx.deviceAction.deleteMany({
        where: { deviceId: id, OR: [{ requestedBy: null }, { status: null }, { status: 'confirm' }] },
      });
      await tx.deviceRotationTrial.deleteMany({ where: { deviceId: id } });
      await tx.releaseAcknowledgement.deleteMany({ where: { deviceId: id } });
      await tx.deviceEngagement.deleteMany({ where: { deviceId: id } });
      await tx.deviceShown.deleteMany({ where: { deviceId: id } });
      await tx.shortLink.deleteMany({ where: { deviceId: id } });
      await tx.streamMessage.deleteMany({ where: { recipientDeviceId: id } });
      await tx.deviceLogConsent.deleteMany({ where: { deviceId: id } });
      await tx.adminBroadcastRecipient.deleteMany({ where: { deviceId: id } });
      await tx.feedbackReport.updateMany({
        where: { reporterDeviceId: id },
        data: { reporterDeviceId: null },
      });
      await tx.featureFlag.deleteMany({ where: { scopeType: 'device', scopeId: id } });
      await tx.organizationDevice.deleteMany({ where: { deviceId: id } });
      return row;
    }),
  );
  invalidateFeatureRules();
  await publishDeviceStream(
    'device.unpaired',
    { deviceId: id, generation: d.generation, paired: false, updatedAt: new Date().toISOString() },
    id,
    d.generation,
  );
  closeDeviceStreams(id);
  return d;
}
export async function updateDisplay(device: Device, patch: Record<string, unknown>) {
  if ('revision' in patch || 'updatedAt' in patch)
    throw new AppError(400, 'READ_ONLY_SETTINGS', 'revision and updatedAt are server managed.');
  const old = displaySettingsSchema.parse(device.settings),
    settings = displaySettingsSchema.parse(deepMerge(old, patch));
  let result: DisplaySettings = settings;
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const current = await tx.device.findUniqueOrThrow({ where: { id: device.id } });
      if (current.ownerId !== device.ownerId || current.generation !== device.generation)
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      const latest = displaySettingsSchema.parse(current.settings);
      result = displaySettingsSchema.parse({
        ...(deepMerge(latest, patch) as DisplaySettings),
        revision: latest.revision + 1,
        updatedAt: new Date().toISOString(),
      });
      await tx.device.update({
        where: { id: device.id },
        data: { settings: result as Prisma.InputJsonValue },
      });
      await tx.devicePlan.deleteMany({ where: { deviceId: device.id } });
    }),
  );
  await publishDeviceStream(
    'device.settings',
    {
      deviceId: device.id,
      generation: device.generation,
      settings: result,
      updatedAt: result.updatedAt,
    },
    device.id,
    device.generation,
  );
  if (device.ownerId) await invalidateDeviceFeeds('preferences', device.ownerId);
  return result;
}
