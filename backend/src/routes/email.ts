import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireUser } from '../middleware/auth.js';
import { emailSettings, saveEmailSettings } from '../services/email/settings.js';
import { unsubscribeEmail, unsubscribePreview } from '../services/email/unsubscribe.js';
import { receiveEmailBounce } from '../services/email/bounces.js';
import {
  emailDeliveries,
  emailSuppressions,
  releaseEmailSuppression,
} from '../services/email/report.js';
import { emailUnsubscribeQuerySchema } from '../api/email-types.js';
export const emailRouter = Router({ caseSensitive: true });
const tokenLimit = rateLimit({
  windowMs: 60000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many email link requests.' } },
});
emailRouter.get('/me/email-settings', requireUser, async (req, res) => {
  res.json(await emailSettings(req.user!.id));
});
emailRouter.put('/me/email-settings', requireUser, async (req, res) => {
  res.json(await saveEmailSettings(req.user!.id, req.body));
});
emailRouter.get('/email/unsubscribe', tokenLimit, (req, res) => {
  res.json(unsubscribePreview(emailUnsubscribeQuerySchema.parse(req.query).token));
});
emailRouter.post('/email/unsubscribe', tokenLimit, async (req, res) => {
  res.json(await unsubscribeEmail(emailUnsubscribeQuerySchema.parse(req.query).token));
});
emailRouter.post('/email/bounces', tokenLimit, async (req, res) => {
  res.status(202).json(await receiveEmailBounce(req.body, req.headers));
});
emailRouter.get('/admin/email/deliveries', async (req, res) => {
  res.json(await emailDeliveries(req.query));
});
emailRouter.get('/admin/email/suppressions', async (req, res) => {
  res.json(await emailSuppressions(req.query));
});
emailRouter.delete('/admin/email/suppressions/:id', async (req, res) => {
  await releaseEmailSuppression(String(req.params.id));
  res.sendStatus(204);
});
