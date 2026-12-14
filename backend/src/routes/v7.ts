import { Router } from 'express';
import { createHash } from 'node:crypto';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { valid as validVersion, gt, rcompare } from 'semver';
import type { DeviceRelease, Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { lockAccountAdministration } from '../db/administration-lock.js';
import { requireCurrentAdmin } from '../services/admin/common.js';
import { AppError } from '../lib/errors.js';
import { config } from '../config.js';
import { requireUser } from '../middleware/auth.js';
import { ownedDevice, requireDevice } from '../middleware/device.js';
import { requireAdmin } from './v5.js';
import { deviceRegisterSchema } from '../api/v7-schemas.js';
import {
  defaultDisplaySettings,
  displaySettingsSchema,
  deviceHealthSchema,
  engagementSchema,
  releaseSchema,
  releaseInputSchema,
} from '../api/device-types.js';
import {
  deviceDto,
  registerDevice,
  pairingCode,
  pairDevice,
  unpairDevice,
  updateDisplay,
} from '../services/devices.js';
import { secretToken, tokenHash } from '../services/account-security.js';
import { deviceFeed } from '../services/device-feed.js';
import { changedFeed } from '../services/feed-delta.js';
import { displayPerformance, recordDisplayPerformance } from '../services/display-performance.js';
import { feedQuery } from '../api/display-scenes.js';
import { touchMedia } from '../services/media-retention.js';
import { acceptEngagement, applyInterest } from '../services/device-learning.js';
import { publishDeviceStream } from '../services/stream.js';
import { mediaPath } from '../services/device-media.js';
import { listAdminDevices } from '../services/admin/devices.js';
import { visibleArticleWhere } from '../services/admin/curation.js';
import { buildClockContext } from '../services/wall-clock.js';
import { clockCorrection } from '../lib/wall-clock.js';
import { wallAgenda } from '../services/calendars/agenda.js';
export const v7Router = Router({ caseSensitive: true });
const meta = () => ({ updatedAt: new Date().toISOString(), stale: false as const });
const releaseDto = (r: DeviceRelease) =>
  releaseSchema.parse({ ...r, createdAt: r.createdAt.toISOString() });
async function actions(id: string, generation: number) {
  return (
    await db.deviceAction.findMany({
      where: { deviceId: id, generation, status: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'asc' },
    })
  ).map((a) => ({
    id: a.id,
    type: a.type,
    createdAt: a.createdAt.toISOString(),
    expiresAt: a.expiresAt.toISOString(),
  }));
}
v7Router.post('/devices/register', async (req, res) => {
  const i = deviceRegisterSchema.parse(req.body);
  if (i.reset) {
    if (!req.device)
      throw new AppError(
        401,
        'DEVICE_AUTH_REQUIRED',
        'Authenticate the existing display to reset it.',
      );
    const old = await db.device.findUniqueOrThrow({ where: { id: req.device.id } });
    if (old.serialHash !== tokenHash('serial:' + i.hardwareSerial))
      throw new AppError(400, 'SERIAL_MISMATCH', 'Hardware serial does not match.');
    await unpairDevice(old.id, undefined, req.device!.generation);
    const deviceToken = secretToken();
    await databaseWrite(() =>
      db.device.update({ where: { id: old.id }, data: { tokenHash: tokenHash(deviceToken) } }),
    );
    res.status(201).json({ deviceId: old.id, deviceToken });
    return;
  }
  res
    .status(201)
    .json(await registerDevice(i.hardwareSerial, defaultDisplaySettings(i.screenSize)));
});
v7Router.post('/devices/pairing-code', requireDevice, async (req, res) => {
  res.json(await pairingCode(req.device!.id));
});
v7Router.post('/devices/pair', requireUser, async (req, res) => {
  res.json({ device: await pairDevice(String(req.body.code), req.user!.id) });
});
v7Router.get('/devices/:id/status', async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id)),
    owner = d.ownerId
      ? await db.user.findUnique({ where: { id: d.ownerId }, select: { displayName: true } })
      : null;
  res.json({ device: deviceDto(d), owner, generation: d.generation });
});
v7Router.get('/me/devices', requireUser, async (req, res) => {
  res.json({
    devices: (
      await db.device.findMany({ where: { ownerId: req.user!.id }, orderBy: { createdAt: 'asc' } })
    ).map(deviceDto),
    ...meta(),
  });
});
v7Router.delete('/me/devices/:id', requireUser, async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id));
  await unpairDevice(d.id, req.user!.id);
  res.sendStatus(204);
});
v7Router.get('/devices/:id/display-settings', async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id));
  res.json(displaySettingsSchema.parse(d.settings));
});
v7Router.put('/devices/:id/display-settings', requireUser, async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id));
  res.json(await updateDisplay(d, req.body as Record<string, unknown>));
});
v7Router.get('/devices/:id/feed', async (req, res) => {
  const device = await ownedDevice(req, String(req.params.id));
  const feed = await deviceFeed(device);
  const health = deviceHealthSchema.safeParse(device.health);
  const { since } = feedQuery.parse(req.query);
  const [clock, agenda, visible, performanceMode] = await Promise.all([
    buildClockContext(device.ownerId!, device), wallAgenda(device), changedFeed(device, feed, since), displayPerformance(device),
  ]);
  const current = await db.device.findUnique({
    where: { id: device.id }, select: { ownerId: true, generation: true },
  });
  if (current?.ownerId !== device.ownerId || current?.generation !== device.generation)
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  res.set({ 'X-Server-Time-Ms': String(Date.now()), ETag: `W/"${feed.planId}:${visible.delta?.fromVersion ?? 'full'}:${performanceMode}"` }).json({
    ...visible, performanceMode, clock, agenda, cacheBudgetMb: 500, clockCorrectionMs: clockCorrection(health.success ? health.data.clockOffsetMs : null),
  });
});
v7Router.post('/devices/:id/events', requireDevice, async (req, res) => {
  res
    .status(202)
    .json(
      await acceptEngagement(
        await ownedDevice(req, String(req.params.id)),
        engagementSchema.parse(req.body),
      ),
    );
});
v7Router.post('/devices/:id/heartbeat', requireDevice, async (req, res) => {
  let d = await ownedDevice(req, String(req.params.id));
  const health = deviceHealthSchema.parse(req.body);
  d = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const current = await tx.device.findUniqueOrThrow({ where: { id: d.id } });
      if (!current.ownerId || current.generation !== d.generation) {
        health.currentScene = null;
        health.lastError = null;
      } else if (health.droppedFramePercent !== undefined && health.droppedFramePercent !== null) {
        await recordDisplayPerformance(tx, current, health.droppedFramePercent);
      }
      return tx.device.update({
        where: { id: d.id },
        data: { lastSeenAt: new Date(), health: health as Prisma.InputJsonValue },
      });
    }),
  );
  res.set('X-Server-Time-Ms', String(Date.now())).json({
    serverTime: new Date().toISOString(),
    paired: Boolean(d.ownerId),
    generation: d.generation,
    displayRevision: displaySettingsSchema.parse(d.settings).revision,
    actions: await actions(d.id, d.generation),
  });
});
v7Router.get('/admin/devices', requireAdmin, async (req, res) => {
  res.json(await listAdminDevices(req.user!.id, req.query));
});
v7Router.post('/devices/:id/actions', requireUser, async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id), true),
    a = await databaseWrite(() =>
      db.deviceAction.create({
        data: {
          deviceId: d.id,
          generation: d.generation,
          type: String(req.body.type),
          expiresAt: new Date(Date.now() + 300000),
        },
      }),
    ),
    action = {
      id: a.id,
      type: a.type,
      createdAt: a.createdAt.toISOString(),
      expiresAt: a.expiresAt.toISOString(),
    };
  await publishDeviceStream(
    'device.action',
    { deviceId: d.id, generation: d.generation, action, updatedAt: new Date().toISOString() },
    d.id,
    d.generation,
  );
  res.status(201).json({ action });
});
v7Router.get('/devices/:id/actions', requireDevice, async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id));
  res.json({ actions: await actions(d.id, d.generation), ...meta() });
});
v7Router.post('/devices/:id/actions/:actionId/ack', requireDevice, async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id)),
    a = await db.deviceAction.findFirst({
      where: {
        id: String(req.params.actionId),
        deviceId: d.id,
        generation: d.generation,
        expiresAt: { gt: new Date() },
      },
    });
  if (!a) throw new AppError(404, 'ACTION_NOT_FOUND', 'Action is absent or expired.');
  if (!a.status)
    await databaseWrite(() =>
      db.deviceAction.updateMany({
        where: { id: a.id, status: null },
        data: {
          status: String(req.body.status),
          error: req.body.error ? String(req.body.error) : null,
        },
      }),
    );
  if (
    a.type === 'unpair' &&
    req.body.status === 'completed' &&
    (!a.status || a.status === 'completed')
  )
    await unpairDevice(d.id, d.ownerId ?? undefined, d.generation);
  res.json({ acknowledged: true });
});
v7Router.get('/devices/:id/update', requireDevice, async (req, res) => {
  const d = await ownedDevice(req, String(req.params.id)),
    version = String(req.query.version),
    channel = String(req.query.channel ?? 'stable');
  if (!validVersion(version)) throw new AppError(400, 'INVALID_VERSION', 'Use a semantic version.');
  const rows = await db.deviceRelease.findMany({
      where: { channel, active: true },
      orderBy: { createdAt: 'desc' },
    }),
    bucket = (id: string) =>
      (parseInt(
        createHash('sha256')
          .update(d.id + ':' + id)
          .digest('hex')
          .slice(0, 8),
        16,
      ) %
        10000) /
      100;
  const eligible = rows.filter(
      (r) =>
        bucket(r.id) < r.rolloutPercent &&
        r.version !== version &&
        (r.rollback || gt(r.version, version)),
    ),
    rollback = eligible.find((r) => r.rollback),
    release = rollback ?? eligible.sort((a, b) => rcompare(a.version, b.version))[0];
  res.json({
    available: Boolean(release),
    release: release
      ? {
          id: release.id,
          version: release.version,
          channel: release.channel,
          downloadUrl: release.downloadUrl,
          sha256: release.sha256,
          sizeBytes: release.sizeBytes,
          rollback: release.rollback,
        }
      : null,
    ...meta(),
  });
});
v7Router.post('/admin/device-releases', requireAdmin, async (req, res) => {
  const i = releaseInputSchema.parse(req.body),
    url = new URL(i.downloadUrl),
    hosts = config.DEVICE_RELEASE_HOSTS.split(',')
      .map((h) => h.trim())
      .filter(Boolean);
  if (
    !validVersion(i.version) ||
    url.username ||
    url.password ||
    (url.protocol !== 'https:' &&
      !(
        config.NODE_ENV !== 'production' &&
        url.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(url.hostname)
      )) ||
    (config.NODE_ENV === 'production' && !hosts.includes(url.hostname))
  )
    throw new AppError(
      400,
      'INVALID_RELEASE',
      'Use a semantic version and approved HTTPS release host.',
    );
  const r = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      await requireCurrentAdmin(tx, req.user!.id);
      return tx.deviceRelease.create({ data: i });
    }),
  );
  res.status(201).json({ release: releaseDto(r) });
});
v7Router.get('/admin/device-releases', requireAdmin, async (_req, res) => {
  res.json({
    releases: (await db.deviceRelease.findMany({ orderBy: { createdAt: 'desc' } })).map(releaseDto),
    ...meta(),
  });
});
v7Router.patch('/admin/device-releases/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await db.deviceRelease.findUnique({ where: { id } })))
    throw new AppError(404, 'RELEASE_NOT_FOUND', 'Release not found.');
  res.json({
    release: releaseDto(
      await databaseWrite(() =>
        db.$transaction(async (tx) => {
          await lockAccountAdministration(tx);
          await requireCurrentAdmin(tx, req.user!.id);
          return tx.deviceRelease.update({
            where: { id },
            data: req.body as { rolloutPercent?: number; active?: boolean; rollback?: boolean },
          });
        }),
      ),
    ),
  });
});
v7Router.get('/media/:key.webp', async (req, res, next) => {
  const parsed = z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .safeParse(req.params.key);
  if (!parsed.success) throw new AppError(404, 'MEDIA_NOT_FOUND', 'Image not found.');
  const file = mediaPath(parsed.data);
  try {
    await touchMedia(file, await stat(file));
  } catch (error) {
    const missing =
      error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT';
    throw new AppError(
      missing ? 404 : 503,
      missing ? 'MEDIA_NOT_FOUND' : 'UPSTREAM_UNAVAILABLE',
      'Article thumbnail is unavailable.',
    );
  }
  res
    .set('Cache-Control', 'public, max-age=86400, immutable')
    .type('image/webp')
    .sendFile(path.basename(file), { root: path.dirname(file) }, (error) => {
      if (!error) return;
      const status = 'statusCode' in error ? error.statusCode : null;
      res.removeHeader('Content-Type');
      next(
        new AppError(
          status === 416 ? 416 : status === 404 ? 404 : 503,
          status === 416
            ? 'RANGE_NOT_SATISFIABLE'
            : status === 404
              ? 'MEDIA_NOT_FOUND'
              : 'UPSTREAM_UNAVAILABLE',
          'Article thumbnail is unavailable.',
        ),
      );
    });
});
v7Router.get('/s/:code', async (req, res) => {
  const link = await db.shortLink.findUnique({
    where: { code: String(req.params.code) },
    include: { device: true },
  });
  if (
    !link ||
    +link.createdAt < Date.now() - 7 * 86400000 ||
    !link.device.ownerId ||
    link.device.generation !== link.generation
  )
    throw new AppError(404, 'LINK_NOT_FOUND', 'Article link not found.');
  const article = await db.article.findFirst({
    where: { id: link.articleId, ...visibleArticleWhere() },
  });
  if (!article) throw new AppError(404, 'ARTICLE_NOT_FOUND', 'Article not found.');
  if (link.device.ownerId && link.device.generation === link.generation && !link.scannedAt)
    await databaseWrite(() =>
      db.$transaction(async (tx) => {
        const claimed = await tx.shortLink.updateMany({
          where: { code: link.code, scannedAt: null },
          data: { scannedAt: new Date() },
        });
        if (claimed.count) await applyInterest(tx, link.device.ownerId!, article, 3);
      }),
    );
  res.redirect(302, article.url);
});
