import { Router } from 'express';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { screenQuerySchema } from '../api/screen-types.js';
import { getScreen } from '../services/screen.js';
import { buildClockContext } from '../services/wall-clock.js';
import { screenRotation } from '../services/display-scenes.js';
import { currentDeviceProfile } from '../services/display-profile.js';
export const screenRouter = Router({ caseSensitive: true });
screenRouter.get('/screen', async (req, res) => {
  const { layout } = screenQuerySchema.parse(req.query),
    ownerId = req.user?.id ?? req.device?.ownerId;
  if (!ownerId) throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
  const value = await getScreen(ownerId, layout, {
    revision:
      typeof res.locals.preferencesRevision === 'number'
        ? res.locals.preferencesRevision
        : undefined,
    preferences: res.locals.formatDocument,
    displayName:
      req.user?.displayName ??
      (typeof res.locals.ownerName === 'string' ? res.locals.ownerName : undefined),
    deviceId: req.device?.id,
    generation: req.device?.generation,
  });
  const current = req.device ? await db.device.findUnique({ where: { id: req.device.id } }) : null;
  if (req.device) {
    if (!current || current.ownerId !== ownerId || current.generation !== req.device.generation)
      throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  }
  const header = value.sections.header;
  const [rotation, clock] = await Promise.all([
    screenRotation(value, current?.remoteProfile ? (await currentDeviceProfile(current)).speed : 'normal'),
    header.status === 'ok' || header.status === 'stale'
      ? buildClockContext(ownerId, current ?? undefined)
      : null,
  ]);
  if (
    req.device &&
    !(await db.device.count({
      where: { id: req.device.id, ownerId, generation: req.device.generation },
    }))
  )
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  res.set('Cache-Control', 'private, no-cache');
  res.set('X-Server-Time-Ms', String(Date.now())).json({
    ...value,
    rotation,
    sections: {
      ...value.sections,
      header:
        clock && (header.status === 'ok' || header.status === 'stale')
          ? { ...header, data: { ...header.data, clock } }
          : header,
    },
  });
});
