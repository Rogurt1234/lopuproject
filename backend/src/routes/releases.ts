import { Router, type Request } from 'express';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { resourceId } from '../api/admin-types.js';
import { deviceGenerationHeaderSchema } from '../api/device-generation.js';
import { AppError } from '../lib/errors.js';
import {
  publicReleases,
  publishRelease,
  deviceNotes,
  acknowledgeRelease,
} from '../services/releases.js';
export const releasesRouter = Router({ caseSensitive: true });
async function actor(req: Request, write = false) {
  const device = await ownedDevice(req, resourceId.parse(req.params.id));
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  const generation = write
    ? deviceGenerationHeaderSchema.parse(req.headers)['x-hommik-generation']
    : device.generation;
  if (generation !== device.generation)
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  return { userId: device.ownerId, device: { id: device.id, generation } };
}
releasesRouter.get('/releases', async (req, res) => {
  res.json(await publicReleases(req.query));
});
releasesRouter.post('/admin/releases', async (req, res) => {
  res.status(201).json(await publishRelease(req.user!.id, req.body, req.adminAuditId));
});
releasesRouter.get('/devices/:id/releases', requireDevice, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await deviceNotes(await actor(req), req.query));
});
releasesRouter.post('/devices/:id/releases/:releaseId/seen', requireDevice, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  await acknowledgeRelease(
    await actor(req, true),
    resourceId.parse(req.params.releaseId),
    req.body,
  );
  res.sendStatus(204);
});
