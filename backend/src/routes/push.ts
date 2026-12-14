import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { pushSettings, savePushSettings } from '../services/push/settings.js';
import { listPushSubscriptions } from '../services/push/subscriptions.js';
export const pushRouter = Router({ caseSensitive: true });
pushRouter.get('/me/push-settings', requireUser, async (req, res) => {
  res.json(await pushSettings(req.user!.id));
});
pushRouter.put('/me/push-settings', requireUser, async (req, res) => {
  res.json(await savePushSettings(req.user!.id, req.body));
});
pushRouter.get('/me/push-subscriptions', requireUser, async (req, res) => {
  res.json(await listPushSubscriptions(req.user!.id));
});
