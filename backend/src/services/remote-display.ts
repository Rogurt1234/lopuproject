import { isDeepStrictEqual } from 'node:util';
import { DateTime } from 'luxon';
import { Prisma, type Device, type DeviceRemoteChange } from '@prisma/client';
import { z } from 'zod';
import {
  deviceProfile,
  deviceProfilePatch,
  ownerDisplayPatch,
  remoteChange,
} from '../api/remote-display.js';
import { deviceFeedSchema, displaySettingsSchema, newsSceneDataSchema, type DisplayScene } from '../api/device-types.js';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { ZONE } from '../lib/time.js';
import { logger } from '../logger.js';
import { currentDeviceProfile, type DisplayProfile } from './display-profile.js';
import {
  accessMode,
  lockDisplay,
  ownerDisplay,
  remoteSession,
  requireHousehold,
} from './remote-access.js';
import { devicesLocale, notifyRemoteChange } from './remote-notices.js';
import { deviceDto } from './devices.js';
import { publishDeviceStream } from './stream.js';
import { deepMerge } from './preferences.js';
import { activeRotation, beginRotation, publishRotation } from './display-commands.js';

const retention = 30 * 86400000;
const undoLimit = 10 * 60000;
const changeConflict = () =>
  new AppError(409, 'REMOTE_CHANGE_CONFLICT', 'The display profile changed. Reload and retry.');
const keys = Object.keys(deviceProfile.shape) as (keyof DisplayProfile)[];
const displayPatch = (profile: DisplayProfile) => ({
  scenes: profile.scenes,
  sceneOrder: profile.sceneOrder,
  dayBrightness: profile.dayBrightness,
  nightMode: profile.nightMode,
});
const changeDto = (row: DeviceRemoteChange) =>
  remoteChange.parse({
    id: row.id,
    source: row.source,
    fields: row.fields,
    changedAt: row.createdAt.toISOString(),
  });

async function publishChange(device: Device) {
  const settings = displaySettingsSchema.parse(device.settings);
  const base = {
    deviceId: device.id,
    generation: device.generation,
    updatedAt: settings.updatedAt,
  };
  await Promise.allSettled([
    publishDeviceStream(
      'profile.changed',
      { ...base, revision: settings.revision },
      device.id,
      device.generation,
    ),
    publishDeviceStream('device.settings', { ...base, settings }, device.id, device.generation),
  ]);
}

export async function getRemoteDisplay(id: string, token: string | undefined, userId?: string) {
  return db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    const { full, expiresAt } = await remoteSession(tx, device, token, userId);
    const [profile, scenes, locale] = await Promise.all([
      currentDeviceProfile(device, tx),
      tx.deviceRemoteShown.findMany({
        where: { deviceId: id, generation: device.generation },
        orderBy: [{ shownAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
      devicesLocale(device.ownerId!, tx),
    ]);
    const offline = !device.lastSeenAt || Date.now() - +device.lastSeenAt > 600000;
    return {
      deviceId: id,
      name: device.name,
      rights: full ? ('full' as const) : ('view' as const),
      expiresAt: expiresAt.toISOString(),
      profile,
      nowShowing: scenes.map(({ sceneId, title, shownAt, phoneUrl }) => ({
        sceneId,
        title,
        shownAt: shownAt.toISOString(),
        phoneUrl,
      })),
      attention: offline
        ? [
            {
              id: 'offline',
              title: locale === 'en' ? 'Display is not responding' : 'Ekraan ei vasta',
              ...(full ? { fixPath: '/seaded/ekraanid/' + id } : {}),
            },
          ]
        : [],
    };
  });
}

async function saveProfile(
  tx: Prisma.TransactionClient,
  device: Device,
  before: DisplayProfile,
  after: DisplayProfile,
  source: 'qr' | 'undo' | 'owner' | 'restore',
  session?: { hash: string; tokenHash: string },
  extraData: Prisma.DeviceUpdateInput = {},
) {
  const fields = keys.filter((key) => !isDeepStrictEqual(before[key], after[key]));
  const oldSettings = displaySettingsSchema.parse(device.settings);
  const settings = displaySettingsSchema.parse({
    ...oldSettings,
    ...displayPatch(after),
    revision: oldSettings.revision + 1,
    updatedAt: new Date().toISOString(),
    ...(extraData.settings as Partial<typeof oldSettings> | undefined),
  });
  const saved = await tx.device.update({
    where: { id: device.id },
    data: { ...extraData, settings, remoteProfile: after },
  });
  await tx.devicePlan.updateMany({
    where: { deviceId: device.id, generation: device.generation, expiresAt: { gt: new Date() } },
    data: { expiresAt: new Date() },
  });
  const row = await tx.deviceRemoteChange.create({
    data: {
      deviceId: device.id,
      generation: device.generation,
      source,
      fields,
      before,
      after,
      sessionHash: session?.hash,
      tokenHash: session?.tokenHash,
    },
  });
  return { saved, profile: after, change: changeDto(row), row };
}

async function mergeProfile(
  tx: Prisma.TransactionClient,
  base: DisplayProfile,
  patch: z.infer<typeof deviceProfilePatch>,
) {
  if (patch.weather && !(await tx.city.findUnique({ where: { id: patch.weather.cityId } })))
    throw new AppError(400, 'VALIDATION_ERROR', 'Unknown weather city.');
  return deviceProfile.parse(deepMerge(base, patch));
}

export async function changeRemoteDisplay(
  id: string,
  token: string | undefined,
  userId: string | undefined,
  patch: z.infer<typeof deviceProfilePatch>,
) {
  const outcome = await db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    const { full, session } = await remoteSession(tx, device, token, userId);
    if (!full) {
      if (patch.nightMode && ('behaviour' in patch.nightMode || 'brightness' in patch.nightMode))
        throw new AppError(403, 'FORBIDDEN', 'Sign in to edit night mode details.');
      const recent = {
        deviceId: id,
        generation: device.generation,
        createdAt: { gt: new Date(Date.now() - undoLimit) },
        source: { in: ['qr', 'undo'] },
      };
      if (
        (await tx.deviceRemoteChange.count({ where: recent })) >= 30 ||
        (await tx.deviceRemoteChange.count({
          where: { ...recent, tokenHash: session.tokenHash },
        })) >= 30
      )
        throw new AppError(429, 'RATE_LIMITED', 'This display reached its QR change limit.');
    }
    const before = await currentDeviceProfile(device, tx);
    const after = await mergeProfile(tx, before, patch);
    return saveProfile(tx, device, before, after, 'qr', session);
  });
  await publishChange(outcome.saved);
  await notifyRemoteChange(outcome.saved, outcome.row).catch(() => {
    logger.warn({ deviceId: id }, 'Display change notice failed');
  });
  return { profile: outcome.profile, change: outcome.change };
}

async function revert(
  tx: Prisma.TransactionClient,
  device: Device,
  row: DeviceRemoteChange,
  source: 'restore' | 'undo',
  session?: { hash: string; tokenHash: string },
) {
  const before = await currentDeviceProfile(device, tx);
  const target = deviceProfile.parse(row.before);
  const edited = deviceProfile.parse(row.after);
  const fields = keys.filter((key) => row.fields.includes(key));
  if (source === 'undo' && fields.some((key) => !isDeepStrictEqual(edited[key], before[key])))
    throw changeConflict();
  const after = deviceProfile.parse({
    ...before,
    ...Object.fromEntries(fields.map((key) => [key, target[key]])),
  });
  const saved = await saveProfile(tx, device, before, after, source, session);
  if (source === 'undo')
    await tx.deviceRemoteChange.update({ where: { id: row.id }, data: { undoneAt: new Date() } });
  return saved;
}

export async function undoRemote(id: string, token: string | undefined, userId?: string) {
  const result = await db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    const { session, full } = await remoteSession(tx, device, token, userId);
    const recent = {
      deviceId: id,
      generation: device.generation,
      createdAt: { gt: new Date(Date.now() - undoLimit) },
    };
    if (
      !full &&
      (await tx.deviceRemoteChange.count({
        where: { ...recent, source: { in: ['qr', 'undo'] } },
      })) >= 30
    )
      throw new AppError(429, 'RATE_LIMITED', 'This display reached its QR change limit.');
    const row = await tx.deviceRemoteChange.findFirst({
      where: { ...recent, sessionHash: session.hash, source: 'qr', undoneAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    if (!row) throw changeConflict();
    return revert(tx, device, row, 'undo', session);
  });
  await publishChange(result.saved);
  return { profile: result.profile, change: result.change };
}

export async function restoreOwnerChange(id: string, userId: string, changeId: string) {
  const result = await db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    await requireHousehold(tx, device, userId);
    const row = await tx.deviceRemoteChange.findFirst({
      where: {
        id: changeId,
        deviceId: id,
        generation: device.generation,
        createdAt: { gt: new Date(Date.now() - retention) },
      },
    });
    if (!row) throw changeConflict();
    return revert(tx, device, row, 'restore');
  });
  await publishChange(result.saved);
  return { profile: result.profile, change: result.change };
}

export async function ownerDisplaySettings(id: string, userId: string) {
  const device = await ownerDisplay(id, userId);
  const identity = { deviceId: id, generation: device.generation };
  const from = new Date(Date.now() - retention);
  const [profile, history, scans, rotationTrial] = await Promise.all([
    currentDeviceProfile(device),
    db.deviceRemoteChange.findMany({
      where: { ...identity, createdAt: { gt: from } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    }),
    db.deviceRemoteScanDay.findMany({
      where: {
        ...identity,
        date: {
          gte: new Date(DateTime.fromJSDate(from, { zone: ZONE }).plus({ days: 1 }).toISODate()!),
        },
      },
      orderBy: { date: 'asc' },
      take: 30,
    }),
    activeRotation(device),
  ]);
  const counts = await db.$queryRaw<{ field: string; count: number }[]>`
    SELECT UNNEST("fields") AS field, COUNT(*)::int AS count FROM "DeviceRemoteChange"
      WHERE "deviceId" = ${id} AND "generation" = ${device.generation} AND "createdAt" > ${from} AND source = 'qr'
      GROUP BY field ORDER BY count DESC, field ASC`;
  const count = await db.deviceRemoteChange.count({
    where: { ...identity, createdAt: { gt: from }, source: 'qr' },
  });
  const mode = accessMode(device);
  return {
    device: deviceDto(device),
    profile,
    rotationTrial,
    remote: {
      mode,
      lockedUntil: mode === 'locked_24h' ? (device.remoteLockedUntil?.toISOString() ?? null) : null,
      notifications: device.remoteNotifications,
      history: history.map(changeDto),
      scansByDay: scans.map(({ date, count }) => ({
        date: date.toISOString().slice(0, 10),
        count,
      })),
      qrChangeCount: count,
      mostChanged: counts,
    },
  };
}

export async function saveOwnerSettings(
  id: string,
  userId: string,
  patch: z.infer<typeof ownerDisplayPatch>,
) {
  const result = await db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    await requireHousehold(tx, device, userId);
    const trial = patch.rotation ? await beginRotation(tx, device, patch.rotation) : undefined;
    const data: Prisma.DeviceUpdateInput = {
      name: patch.name,
      room: patch.room,
      remoteMode: patch.accessMode,
      remoteNotifications: patch.qrNotifications,
      ...(patch.accessMode
        ? {
            remoteLockedUntil:
              patch.accessMode === 'locked_24h' ? new Date(Date.now() + 86400000) : null,
          }
        : {}),
    };
    if (patch.accessMode && patch.accessMode !== 'everyone_view')
      await tx.deviceRemoteSession.deleteMany({ where: { deviceId: id, full: false } });
    if (!patch.profile && !patch.performance)
      return { trial, changed: false, saved: await tx.device.update({ where: { id }, data }) };
    const before = await currentDeviceProfile(device, tx);
    const after = patch.profile ? await mergeProfile(tx, before, patch.profile) : before;
    const result = await saveProfile(tx, device, before, after, 'owner', undefined, {
      ...data,
      ...(patch.performance ? { settings: { performance: patch.performance } } : {}),
    });
    return { trial, changed: true, saved: result.saved };
  });
  if (result.changed) await publishChange(result.saved);
  if (result.trial) await publishRotation(result.saved, result.trial);
  return {
    device: deviceDto(result.saved),
    ...(result.trial ? { rotationTrial: result.trial } : {}),
  };
}

function sceneLink(scene: DisplayScene, locale: 'et' | 'en') {
  const data = scene.data as Record<string, unknown> | null;
  const defaultTitle = locale === 'en' ? 'On the display' : 'Ekraanil';
  if (scene.type === 'news' && typeof data?.headline === 'string') {
    const url = z.url().safeParse(data.shortUrl);
    return { title: data.headline, phoneUrl: scene.phoneUrl ?? (url.success ? url.data : null) };
  }
  const pages: Partial<Record<DisplayScene['type'], [string, string, string]>> = {
    weather: ['Ilm', 'Weather', '/ilm'],
    electricity: ['Elektrihinnad', 'Electricity prices', '/elekter'],
    'electricity-week': ['Nädala elekter', 'Electricity this week', '/elekter'],
    transport: ['Väljumised', 'Departures', '/transport'],
    markets: ['Turud', 'Markets', '/turud'],
    calendar: ['Päevakava', 'Agenda', ''],
  };
  const page = pages[scene.type];
  return {
    title: page?.[locale === 'en' ? 1 : 0] ?? defaultTitle,
    phoneUrl: scene.phoneUrl ?? (page?.[2] ? new URL(page[2], config.PUBLIC_APP_URL).href : null),
  };
}

export async function recordNowShowing(id: string, generation: number, sceneId: string) {
  return db.$transaction(async (tx) => {
    const device = await lockDisplay(tx, id);
    if (device.generation !== generation) return { accepted: false };
    const scope = { deviceId: id, generation };
    const shown = await tx.deviceRemoteShown.findMany({
      where: scope,
      orderBy: [{ shownAt: 'desc' }, { id: 'desc' }],
      take: 5,
    });
    if (shown[0]?.sceneId === sceneId || (shown[0] && Date.now() - +shown[0].shownAt < 1000))
      return { accepted: false };
    const plans = await tx.devicePlan.findMany({
      where: { ...scope, expiresAt: { gt: new Date(Date.now() - 1800000) } },
      orderBy: { expiresAt: 'desc' },
      take: 3,
      select: { payload: true },
    });
    const scene = plans
      .flatMap(({ payload }) => {
        const response = deviceFeedSchema.safeParse(payload);
        return response.success ? response.data.scenes : [];
      })
      .find((candidate) => candidate.id === sceneId);
    if (!scene) return { accepted: false };
    if (scene.majorUpdate && scene.type === 'news') {
      const article = newsSceneDataSchema.parse(scene.data);
      const storyKey = article.storyId ?? article.articleId;
      const event = article.storyId ? await tx.worldEvent.findUnique({ where: { storyId: article.storyId } }) : null;
      const values = { shownAt: new Date(), isBreaking: true, outletCount: event?.outletCount ?? 1, importance: article.importance };
      await tx.deviceShown.upsert({
        where: { deviceId_generation_storyKey: { ...scope, storyKey } },
        create: { ...scope, storyKey, ...values }, update: values,
      });
    }
    const created = await tx.deviceRemoteShown.create({
      data: { ...scope, sceneId, ...sceneLink(scene, await devicesLocale(device.ownerId!, tx)) },
    });
    await tx.deviceRemoteShown.deleteMany({
      where: { ...scope, id: { notIn: [created.id, ...shown.slice(0, 4).map(({ id }) => id)] } },
    });
    return { accepted: true };
  });
}
