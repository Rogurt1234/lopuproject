import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { requireUser } from '../middleware/auth.js';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { AppError } from '../lib/errors.js';
import { resourceId } from '../api/admin-types.js';
import { narrationInput, narrationId } from '../api/narration-types.js';
import { deviceGenerationHeaderSchema } from '../api/device-generation.js';
import { db } from '../db/client.js';
import { lockAccountActor } from '../db/actor.js';
import { databaseWrite } from '../db/write.js';
import { getNarration, readNarrationAudio } from '../services/narration/service.js';
export const narrationRouter = Router({ caseSensitive: true });
const limit = rateLimit({
  windowMs: 60000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.device
      ? 'narration:device:' + req.device.id
      : req.user
        ? 'narration:user:' + req.user.id
        : 'narration:network:' + ipKeyGenerator(req.ip ?? '127.0.0.1'),
  handler: (_req, _res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many narration requests.')),
});
narrationRouter.get('/events/:id/briefing/audio', limit, async (req, res) =>
  res.json(
    await getNarration(
      'event',
      resourceId.parse(req.params.id),
      req.user?.id,
      req.user ? { userId: req.user.id } : undefined,
    ),
  ),
);
narrationRouter.get('/me/digest/today/audio', requireUser, limit, async (req, res) =>
  res.json(await getNarration('digest', undefined, req.user!.id, { userId: req.user!.id })),
);
narrationRouter.post('/devices/:id/narration', requireDevice, limit, async (req, res) => {
  const device = await ownedDevice(req, resourceId.parse(req.params.id)),
    generation = deviceGenerationHeaderSchema.parse(req.headers)['x-hommik-generation'],
    input = narrationInput.parse(req.body);
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  const actor = { userId: device.ownerId, device: { id: device.id, generation } };
  await databaseWrite(() => db.$transaction((tx) => lockAccountActor(tx, actor)));
  const outcome = await getNarration(
    input.kind,
    input.kind === 'event' ? input.eventId : undefined,
    actor.userId,
    { userId: actor.userId, deviceId: device.id },
  ).then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  await databaseWrite(() => db.$transaction((tx) => lockAccountActor(tx, actor)));
  if (!outcome.ok) throw outcome.error;
  res.json({ ...outcome.value, generation });
});
narrationRouter.get('/narration/audio/:id', limit, async (req, res) => {
  const data = await readNarrationAudio(
    narrationId.parse(req.params.id),
    req.device ? { deviceId: req.device.id } : req.user ? { userId: req.user.id } : undefined,
  );
  res
    .set({
      'Content-Type': 'audio/wav',
      'Content-Length': String(data.bytes.length),
      'Cache-Control': 'no-store',
      ...(data.stale ? { 'X-Hommik-Stale': 'true' } : {}),
    })
    .send(data.bytes);
});
