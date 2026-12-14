import { Router, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { deviceProfilePatch, nowShowingInput, ownerDisplayPatch } from '../api/remote-display.js';
import { commandInput, deviceCommand } from '../api/display-commands.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { requireUser } from '../middleware/auth.js';
import { requireDevice } from '../middleware/device.js';
import { cornerQr, openRemote } from '../services/remote-access.js';
import { lockDisplay, remoteSession } from '../services/remote-access.js';
import { db } from '../db/client.js';
import { geoQuery } from '../api/stop-picker.js';
import { searchGeo } from '../services/stop-picker.js';
import {
  acknowledgeRotation,
  confirmRotation,
  displayCommandStatus,
  queueDisplayCommand,
} from '../services/display-commands.js';
import {
  changeRemoteDisplay,
  getRemoteDisplay,
  ownerDisplaySettings,
  recordNowShowing,
  restoreOwnerChange,
  saveOwnerSettings,
  undoRemote,
} from '../services/remote-display.js';

const cookie = 'hommik_remote';
const sessionMs = 30 * 60000;
const pathId = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const scanToken = z.string().regex(/^[A-Za-z0-9_-]{16}$/);
const csrfOrigins = [new URL(config.PUBLIC_APP_URL).origin, new URL(config.VITE_ORIGIN).origin];
function refreshCookie(res: Response, deviceId: string, token: string) {
  res.cookie(cookie, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.NODE_ENV === 'production',
    path: '/api/v1/remote/' + deviceId,
    maxAge: sessionMs,
  });
}
function remoteCredential(req: Request) {
  const value: unknown = req.cookies?.[cookie];
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}

export const remoteDisplayRouter = Router({ caseSensitive: true });

remoteDisplayRouter.use(
  ['/r', '/remote'],
  (req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    if (
      req.get('sec-fetch-site') === 'cross-site' ||
      (!['GET', 'HEAD'].includes(req.method) && !csrfOrigins.includes(req.get('origin') ?? ''))
    )
      throw new AppError(403, 'ORIGIN_FORBIDDEN', 'Open the remote page on this site.');
    next();
  },
  rateLimit({
    windowMs: 60000,
    limit: 40,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (req) => !!req.user,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many display requests.' } },
  }),
);

remoteDisplayRouter.get('/devices/:id/remote-qr', requireDevice, async (req, res) => {
  const { id, generation } = req.device!;
  res.set('Cache-Control', 'no-store').json(await cornerQr(id, generation, req.query.next === '1'));
});
remoteDisplayRouter.get('/r/:token', async (req, res) => {
  const { token, ...opened } = await openRemote(scanToken.parse(req.params.token), req.user?.id);
  refreshCookie(res, opened.deviceId, token);
  res.json(opened);
});
remoteDisplayRouter.get('/remote/:deviceId', async (req, res) => {
  const id = pathId.parse(req.params.deviceId);
  const session = remoteCredential(req);
  const result = await getRemoteDisplay(id, session, req.user?.id);
  refreshCookie(res, id, session!);
  res.json(result);
});
remoteDisplayRouter.get('/remote/:deviceId/geo/search', async (req, res) => {
  const id = pathId.parse(req.params.deviceId);
  const token = remoteCredential(req);
  const { q } = geoQuery.parse(req.query);
  const access = await db.$transaction(async (tx) =>
    remoteSession(tx, await lockDisplay(tx, id), token, req.user?.id));
  const result = await searchGeo(q, !access.full);
  refreshCookie(res, id, token!);
  res.json(result);
});
remoteDisplayRouter.patch('/remote/:deviceId/profile', async (req, res) => {
  const id = pathId.parse(req.params.deviceId);
  const session = remoteCredential(req);
  const result = await changeRemoteDisplay(
    id,
    session,
    req.user?.id,
    deviceProfilePatch.parse(req.body),
  );
  refreshCookie(res, id, session!);
  res.json(result);
});
remoteDisplayRouter.post('/remote/:deviceId/undo', async (req, res) => {
  const id = pathId.parse(req.params.deviceId);
  const session = remoteCredential(req);
  const result = await undoRemote(id, session, req.user?.id);
  refreshCookie(res, id, session!);
  res.json(result);
});
remoteDisplayRouter.post('/devices/:id/now-showing', requireDevice, async (req, res) => {
  const { id, generation } = req.device!;
  res.json(await recordNowShowing(id, generation, nowShowingInput.parse(req.body).sceneId));
});
remoteDisplayRouter.get('/me/devices/:id', requireUser, async (req, res) => {
  res.json(await ownerDisplaySettings(pathId.parse(req.params.id), req.user!.id));
});
remoteDisplayRouter.patch('/me/devices/:id', requireUser, async (req, res) => {
  res.json(
    await saveOwnerSettings(
      pathId.parse(req.params.id),
      req.user!.id,
      ownerDisplayPatch.parse(req.body),
    ),
  );
});
remoteDisplayRouter.post('/me/devices/:id/commands/:command', requireUser, async (req, res) => {
  const command = deviceCommand.parse(req.params.command);
  const { confirmationId } = commandInput.parse(req.body);
  res
    .status(202)
    .json(
      await queueDisplayCommand(pathId.parse(req.params.id), req.user!.id, command, confirmationId),
    );
});
remoteDisplayRouter.get('/me/devices/:id/commands/:actionId', requireUser, async (req, res) => {
  res.json(
    await displayCommandStatus(
      pathId.parse(req.params.id),
      req.user!.id,
      pathId.parse(req.params.actionId),
    ),
  );
});
remoteDisplayRouter.post(
  '/me/devices/:id/rotation/:trialId/confirm',
  requireUser,
  async (req, res) => {
    res.json(
      await confirmRotation(
        pathId.parse(req.params.id),
        req.user!.id,
        pathId.parse(req.params.trialId),
      ),
    );
  },
);
remoteDisplayRouter.post('/devices/:id/rotation/:trialId/ack', requireDevice, async (req, res) => {
  const { id, generation } = req.device!;
  res.json(
    await acknowledgeRotation(
      id,
      generation,
      pathId.parse(req.params.trialId),
      req.body.applied === true,
    ),
  );
});
remoteDisplayRouter.post(
  '/me/devices/:id/history/:changeId/restore',
  requireUser,
  async (req, res) => {
    res.json(
      await restoreOwnerChange(
        pathId.parse(req.params.id),
        req.user!.id,
        pathId.parse(req.params.changeId),
      ),
    );
  },
);
