import { Router, type Request } from 'express';
import rateLimit from 'express-rate-limit';
import { requireUser } from '../middleware/auth.js';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { deviceGenerationHeaderSchema } from '../api/device-generation.js';
import { resourceId } from '../api/admin-types.js';
import { AppError } from '../lib/errors.js';
import {
  listExperiments,
  createExperiment,
  changeExperiment,
} from '../services/experiments/manage.js';
import {
  experimentAssignmentsFor,
  recordExperimentEvent,
} from '../services/experiments/measure.js';
import { getExperimentResults } from '../services/experiments/results.js';
export const experimentsRouter = Router({ caseSensitive: true });
const limit = rateLimit({
  windowMs: 60000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.device
      ? 'experiment:device:' + req.device.id + ':' + req.device.generation
      : 'experiment:user:' + req.user!.id,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many experiment events.')),
});
async function deviceActor(req: Request, write = false) {
  const device = await ownedDevice(req, resourceId.parse(req.params.id));
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  const generation = write
    ? deviceGenerationHeaderSchema.parse(req.headers)['x-hommik-generation']
    : device.generation;
  if (generation !== device.generation)
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  return { userId: device.ownerId, device: { id: device.id, generation } };
}
experimentsRouter.use(['/me/experiments', '/devices/:id/experiments'], (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
experimentsRouter.get('/admin/experiments', async (req, res) => {
  res.json(await listExperiments(req.query));
});
experimentsRouter.post('/admin/experiments', async (req, res) => {
  res.status(201).json(await createExperiment(req.user!.id, req.body, req.adminAuditId));
});
experimentsRouter.patch('/admin/experiments/:id', async (req, res) => {
  res.json(
    await changeExperiment(
      req.user!.id,
      resourceId.parse(req.params.id),
      req.body,
      req.adminAuditId,
    ),
  );
});
experimentsRouter.get('/admin/experiments/:id/results', async (req, res) => {
  res.json(await getExperimentResults(resourceId.parse(req.params.id), req.query));
});
experimentsRouter.get('/me/experiments', requireUser, async (req, res) => {
  res.json(await experimentAssignmentsFor({ userId: req.user!.id }));
});
experimentsRouter.post('/me/experiments/:id/events', requireUser, limit, async (req, res) => {
  res
    .status(202)
    .json(
      await recordExperimentEvent(
        { userId: req.user!.id },
        resourceId.parse(req.params.id),
        req.body,
      ),
    );
});
experimentsRouter.get('/devices/:id/experiments', requireDevice, async (req, res) => {
  res.json(await experimentAssignmentsFor(await deviceActor(req)));
});
experimentsRouter.post(
  '/devices/:id/experiments/:experimentId/events',
  requireDevice,
  limit,
  async (req, res) => {
    res
      .status(202)
      .json(
        await recordExperimentEvent(
          await deviceActor(req, true),
          resourceId.parse(req.params.experimentId),
          req.body,
        ),
      );
  },
);
