import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { deviceGenerationHeaderSchema } from '../api/device-generation.js';
import { resourceId } from '../api/admin-types.js';
import { translationQuery } from '../api/translation-types.js';
import { AppError } from '../lib/errors.js';
import { lockAccountActor } from '../db/actor.js';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { translateArticle, translateArticles } from '../services/translations/service.js';
export const translationsRouter = Router({ caseSensitive: true });
const limit = rateLimit({
  windowMs: 60000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.device
      ? 'translation:device:' + req.device.id
      : req.user
        ? 'translation:user:' + req.user.id
        : 'translation:network:' + ipKeyGenerator(req.ip ?? '127.0.0.1'),
  handler: (_req, _res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many translation requests.')),
});
translationsRouter.get('/news/:id/translation', limit, async (req, res) => {
  res.json(
    await translateArticle(
      resourceId.parse(req.params.id),
      translationQuery.parse(req.query).language,
      req.user ? { userId: req.user.id } : undefined,
    ),
  );
});
translationsRouter.post('/news/translations', limit, async (req, res) => {
  res.json(await translateArticles(req.body, req.user ? { userId: req.user.id } : undefined));
});
translationsRouter.post('/devices/:id/translations', requireDevice, limit, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const device = await ownedDevice(req, resourceId.parse(req.params.id)),
    generation = deviceGenerationHeaderSchema.parse(req.headers)['x-hommik-generation'];
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  if (device.generation !== generation)
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  const actor = { userId: device.ownerId, device: { id: device.id, generation } };
  await databaseWrite(() => db.$transaction((tx) => lockAccountActor(tx, actor)));
  const outcome = await translateArticles(req.body, {
    userId: actor.userId,
    deviceId: device.id,
  }).then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  await databaseWrite(() => db.$transaction((tx) => lockAccountActor(tx, actor)));
  if (!outcome.ok) throw outcome.error;
  res.json({ ...outcome.value, generation });
});
