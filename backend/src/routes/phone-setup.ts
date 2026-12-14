import { Router, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  issueSetupInput,
  setupClaimInput,
  setupCodeInput,
  setupTokenSchema,
} from '../api/phone-setup.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { requireUser } from '../middleware/auth.js';
import { requireDevice } from '../middleware/device.js';
import { createDraft } from '../services/registration-drafts.js';
import {
  claimPhoneSetup,
  issuePhoneSetup,
  openPhoneSetup,
  recoverSetupCredential,
} from '../services/phone-setup.js';

const cookie = 'hommik_setup';
const cookieOptions = {
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/v1/setup',
};
const setupPhone = (req: Request) => {
  const value: unknown = req.cookies?.[cookie];
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
};
const sendBinding = (res: Response, binding: Awaited<ReturnType<typeof openPhoneSetup>>) => {
  res.cookie(cookie, binding.phone, { ...cookieOptions, maxAge: binding.ttl });
  res.json(binding.info);
};
export const phoneSetupRouter = Router({ caseSensitive: true });

phoneSetupRouter.use(
  '/setup',
  rateLimit({
    windowMs: 15 * 60000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many setup attempts.' } },
  }),
  (req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    if (req.get('sec-fetch-site') === 'cross-site')
      throw new AppError(403, 'ORIGIN_FORBIDDEN', 'Open the setup page on this site.');
    next();
  },
);
phoneSetupRouter.post('/devices/:id/setup-session', requireDevice, async (req, res) => {
  const { id, generation } = req.device!;
  res.json(await issuePhoneSetup(id, generation, issueSetupInput.parse(req.body)));
});
phoneSetupRouter.get('/setup/:token', async (req, res) => {
  const token = setupTokenSchema.parse(req.params.token);
  sendBinding(res, await openPhoneSetup({ token }, setupPhone(req)));
});
phoneSetupRouter.post('/setup/by-code', async (req, res) => {
  const { shortCode } = setupCodeInput.parse(req.body);
  sendBinding(res, await openPhoneSetup({ code: shortCode }, setupPhone(req)));
});
phoneSetupRouter.post('/setup/draft', async (req, res) => {
  const cookie = setupPhone(req);
  if (!cookie) throw new AppError(404, 'SETUP_EXPIRED', 'Open the setup link on this phone first.');
  res.status(201).json(await createDraft(cookie));
});
phoneSetupRouter.post('/setup/claim', requireUser, async (req, res) => {
  const { copyFromDeviceId } = setupClaimInput.parse(req.body);
  const device = await claimPhoneSetup(setupPhone(req), req.user!.id, copyFromDeviceId);
  res.clearCookie(cookie, cookieOptions).json({ device });
});
phoneSetupRouter.post('/devices/:id/setup-credential', requireDevice, async (req, res) => {
  res.json(await recoverSetupCredential(req.device!.id, req.get('authorization')!.slice(7)));
});
