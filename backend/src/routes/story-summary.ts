import { Router } from 'express';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { lockAccountActor } from '../db/actor.js';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { resourceId } from '../api/admin-types.js';
import { storySummaryInput } from '../api/summary-types.js';
import { deviceGenerationHeaderSchema } from '../api/device-generation.js';
import { AppError } from '../lib/errors.js';
import { storySummary } from '../services/story-summary/service.js';
export const storySummaryRouter = Router({ caseSensitive: true });
storySummaryRouter.get('/news/stories/:id/summary', async (req, res) =>
  res.json(
    await storySummary(
      resourceId.parse(req.params.id),
      req.user ? { userId: req.user.id } : undefined,
    ),
  ),
);
storySummaryRouter.post('/devices/:id/story-summary', requireDevice, async (req, res) => {
  const device = await ownedDevice(req, resourceId.parse(req.params.id)),
    generation = deviceGenerationHeaderSchema.parse(req.headers)['x-hommik-generation'],
    input = storySummaryInput.parse(req.body);
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  const actor = { userId: device.ownerId, device: { id: device.id, generation } };
  await databaseWrite(() => db.$transaction((tx) => lockAccountActor(tx, actor)));
  const outcome = await storySummary(input.storyId, {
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
