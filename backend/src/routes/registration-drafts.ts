import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  draftCalendarInput,
  draftIdSchema,
  draftLayout,
  draftStep,
  draftStepChange,
} from '../api/registration-drafts.js';
import { geoQuery, orderedFavourites, reverseGeoQuery } from '../api/stop-picker.js';
import { db } from '../db/client.js';
import { verificationEmailConfigured } from '../services/account-security.js';
import { requireUser } from '../middleware/auth.js';
import { reverseAddress } from '../services/inads.js';
import { searchGeo } from '../services/stop-picker.js';
import {
  changeDraftStep,
  createDraft,
  draftFavourites,
  funnelReport,
  previewDraft,
  readDraft,
  testDraftCalendar,
} from '../services/registration-drafts.js';

export const registrationDraftRouter = Router({ caseSensitive: true });
const token = (req: Request) => req.get('x-hommik-draft-token') ?? '';
const id = (req: Request) => draftIdSchema.parse(req.params.id);
const read = (req: Request) => readDraft(id(req), token(req));

registrationDraftRouter.use('/onboarding/drafts', (_req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  next();
});
const limit = (windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many registration draft operations.' },
    },
  });
registrationDraftRouter.post('/onboarding/drafts', limit(15 * 60000, 12), async (_req, res) => {
  res.status(201).json(await createDraft());
});
registrationDraftRouter.put('/onboarding/drafts/:id/steps/:step', async (req, res) => {
  res.json(
    await changeDraftStep(
      id(req),
      token(req),
      draftStep.parse(req.params.step),
      draftStepChange.parse(req.body),
    ),
  );
});
registrationDraftRouter.get('/onboarding/drafts/:id/preview', async (req, res) => {
  const row = await readDraft(id(req), token(req), req.device?.id);
  res.json(await previewDraft(row, draftLayout.parse(req.query.layout), Boolean(req.device)));
});
registrationDraftRouter.get('/onboarding/drafts/:id/geo/search', async (req, res) => {
  await read(req);
  res.json(await searchGeo(geoQuery.parse(req.query).q));
});
registrationDraftRouter.get('/onboarding/drafts/:id/geo/reverse', async (req, res) => {
  await read(req);
  const { lat, lon } = reverseGeoQuery.parse(req.query);
  res.json(await reverseAddress(lat, lon));
});
registrationDraftRouter.get('/onboarding/drafts/:id/transport/favourites', async (req, res) => {
  res.json(draftFavourites(await read(req)));
});
registrationDraftRouter.put('/onboarding/drafts/:id/transport/favourites', async (req, res) => {
  const body = orderedFavourites.parse(req.body);
  await changeDraftStep(id(req), token(req), 'transport', { action: 'completed', data: body });
  res.json(body);
});
registrationDraftRouter.post(
  '/onboarding/drafts/:id/calendars/test',
  limit(60000, 6),
  async (req, res) => {
    res.json(
      await testDraftCalendar(await read(req), token(req), draftCalendarInput.parse(req.body)),
    );
  },
);
registrationDraftRouter.get('/me/setup/next', requireUser, async (req, res) => {
  const row = await db.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    select: { emailVerified: true, _count: { select: { devices: true } } },
  });
  res.json(
    !row.emailVerified && verificationEmailConfigured()
      ? { action: 'verify_email', path: '/kinnita-email' }
      : row._count.devices
        ? { action: 'complete', path: null }
        : { action: 'connect_display', path: '/alusta' },
  );
});
registrationDraftRouter.get('/admin/onboarding/funnel', async (_req, res) => {
  res.json(await funnelReport());
});
