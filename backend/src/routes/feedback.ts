import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireUser } from '../middleware/auth.js';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { submitFeedback, ownFeedback } from '../services/feedback/submit.js';
import { labelFeedback, classifierExamples } from '../services/feedback/examples.js';
import { resourceId } from '../api/admin-types.js';
import { AppError } from '../lib/errors.js';
import { deviceGenerationHeaderSchema } from '../api/device-generation.js';

export const feedbackRouter = Router({ caseSensitive: true });
const limit = rateLimit({
  windowMs: 3600000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.device ? 'device:' + req.device.id + ':' + req.device.generation : 'user:' + req.user!.id,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many feedback reports.')),
});
feedbackRouter.post('/me/feedback', requireUser, limit, async (req, res) => {
  res.status(201).json(await submitFeedback({ userId: req.user!.id }, req.body));
});
feedbackRouter.get('/me/feedback', requireUser, async (req, res) => {
  res.json(await ownFeedback(req.user!.id, req.query));
});
feedbackRouter.post('/devices/:id/feedback', requireDevice, limit, async (req, res) => {
  const generation = deviceGenerationHeaderSchema.parse(req.headers)['x-hommik-generation'];
  if (generation !== req.device!.generation)
    throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
  const device = await ownedDevice(req, String(req.params.id));
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  res
    .status(201)
    .json(
      await submitFeedback(
        { userId: device.ownerId, device: { id: device.id, generation } },
        req.body,
      ),
    );
});
feedbackRouter.put('/admin/feedback/:id/label', async (req, res) => {
  res.json(
    await labelFeedback(req.user!.id, resourceId.parse(req.params.id), req.body, req.adminAuditId),
  );
});
feedbackRouter.get('/admin/classifier-examples', async (req, res) => {
  res.json(await classifierExamples(req.query));
});
