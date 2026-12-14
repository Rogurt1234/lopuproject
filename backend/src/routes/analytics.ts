import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { requireUser } from '../middleware/auth.js';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { AppError } from '../lib/errors.js';
import { analyticsSettings, saveAnalyticsSettings } from '../services/analytics/settings.js';
import { analyticsTrends } from '../services/analytics/report.js';
import { collectAnalytics } from '../services/analytics/collect.js';
import { deviceGenerationHeaderSchema } from '../api/device-generation.js';

export const analyticsRouter = Router({ caseSensitive: true });
const collectionLimit = rateLimit({
  windowMs: 60000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.device
      ? 'analytics:device:' + req.device.id + ':' + req.device.generation
      : req.user
        ? 'analytics:user:' + req.user.id
        : 'analytics:network:' + ipKeyGenerator(req.ip ?? '127.0.0.1'),
  handler: (_req, _res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many analytics batches.')),
});
analyticsRouter.get('/me/analytics-settings', requireUser, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await analyticsSettings({ userId: req.user!.id }));
});
analyticsRouter.put('/me/analytics-settings', requireUser, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(
    await saveAnalyticsSettings(
      { userId: req.user!.id },
      z.object({ enabled: z.boolean() }).strict().parse(req.body).enabled,
    ),
  );
});
analyticsRouter.get('/devices/:id/analytics-settings', requireDevice, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const device = await ownedDevice(req, String(req.params.id));
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  res.json(
    await analyticsSettings({
      userId: device.ownerId,
      device: { id: device.id, generation: device.generation },
    }),
  );
});
analyticsRouter.post('/analytics/events', collectionLimit, async (req, res) => {
  res
    .status(202)
    .json(await collectAnalytics(req.body, req.user ? { userId: req.user.id } : undefined));
});
analyticsRouter.post(
  '/devices/:id/analytics/events',
  requireDevice,
  collectionLimit,
  async (req, res) => {
    const generation = deviceGenerationHeaderSchema.parse(req.headers)['x-hommik-generation'];
    if (generation !== req.device!.generation)
      throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
    const device = await ownedDevice(req, String(req.params.id));
    if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
    res.status(202).json(
      await collectAnalytics(req.body, {
        userId: device.ownerId,
        device: { id: device.id, generation },
      }),
    );
  },
);
analyticsRouter.get('/admin/analytics', async (req, res) => {
  res.json(await analyticsTrends(req.query));
});
