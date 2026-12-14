import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { clientErrorInputSchema, clientErrorQuerySchema } from '../api/client-error-types.js';
import { collectClientError } from '../services/client-errors.js';
import { clientErrorPage } from '../services/client-error-page.js';
export const clientErrorsRouter = Router({ caseSensitive: true });
clientErrorsRouter.post(
  '/client-errors',
  rateLimit({
    windowMs: 60000,
    limit: 20,
    skip: (req) => !req.user && !req.device,
    keyGenerator: (req) =>
      req.device ? 'client-error-device:' + req.device.id : 'client-error-user:' + req.user!.id,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many client error reports.' } },
  }),
  async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    res.status(202).json(await collectClientError(req, clientErrorInputSchema.parse(req.body)));
  },
);
clientErrorsRouter.get('/admin/client-errors', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json(await clientErrorPage(req, res, clientErrorQuerySchema.parse(req.query)));
});
