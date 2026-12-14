import { createHmac, randomBytes } from 'node:crypto';
import type { RequestHandler, Response } from 'express';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { databaseWrite } from '../db/write.js';
import { lockAccountAdministration } from '../db/administration-lock.js';
import { recordActiveUser } from '../services/activity-sketch.js';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; displayName: string };
      sessionId?: string;
      role?: string;
      adminModeOff?: boolean;
    }
  }
}
const COOKIE = 'hommik_session';
const digest = (token: string) =>
  createHmac('sha256', config.SESSION_SECRET).update(token).digest('hex');
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: config.NODE_ENV === 'production',
  path: '/api/v1',
};
export const authenticate: RequestHandler = async (req, res, next) => {
  const token: unknown = (req.cookies as Record<string, unknown> | undefined)?.[COOKIE];
  if (typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)) {
    const session = await db.session.findUnique({
      where: { id: digest(token) },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            role: true,
            emailVerified: true,
            disabledAt: true,
            createdAt: true,
            preferences: {
              select: { revision: true, language: true, document: true, adminModeEnabled: true },
            },
          },
        },
      },
    });
    if (session && session.expiresAt.getTime() > Date.now()) {
      res.locals.language = session.user.preferences?.language;
      res.locals.formatDocument = session.user.preferences?.document;
      res.locals.preferencesRevision = session.user.preferences?.revision;
      if (session.user.disabledAt)
        throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been disabled.');
      req.user = {
        id: session.user.id,
        email: session.user.email,
        displayName: session.user.displayName,
      };
      req.adminModeOff =
        session.user.role === 'admin' &&
        session.user.emailVerified &&
        session.user.preferences?.adminModeEnabled === false;
      req.role =
        session.user.role === 'admin' && (!session.user.emailVerified || req.adminModeOff)
          ? 'user'
          : session.user.role;
      req.sessionId = session.id;
      recordActiveUser(session.user.id, session.user.createdAt);
      res.locals.language = session.user.preferences?.language;
    }
  }
  next();
};
export const requireUser: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
  next();
};
export async function startSession(
  userId: string,
  res: Response,
  previousId?: string,
  onboardingEligible = false,
) {
  const token = randomBytes(32).toString('hex');
  const maxAge = config.SESSION_DAYS * 86400_000;
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      const owner = await tx.user.findUnique({
        where: { id: userId },
        select: { disabledAt: true },
      });
      if (!owner || owner.disabledAt)
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      if (previousId) await tx.session.deleteMany({ where: { id: previousId } });
      await tx.session.create({
        data: {
          id: digest(token),
          userId,
          expiresAt: new Date(Date.now() + maxAge),
          onboardingEligible,
        },
      });
    }),
  );
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge });
}
export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE, cookieOptions);
}
export const protectOrigin: RequestHandler = (req, _res, next) => {
  if (req.method === 'POST' && (req.path === '/email/unsubscribe' || req.path === '/email/bounces'))
    return next();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    const cookieMutation = Boolean((req.cookies as Record<string, unknown> | undefined)?.[COOKIE]);
    if (cookieMutation && !req.get('authorization')?.startsWith('Bearer ') && !origin)
      throw new AppError(
        403,
        'ORIGIN_REQUIRED',
        'Cookie-authenticated mutations require an Origin header.',
      );
    if (
      origin &&
      ![new URL(config.VITE_ORIGIN).origin, new URL(config.PUBLIC_APP_URL).origin].includes(origin)
    )
      throw new AppError(403, 'ORIGIN_FORBIDDEN', 'Request origin is not allowed.');
    if (req.get('sec-fetch-site') === 'cross-site')
      throw new AppError(403, 'ORIGIN_FORBIDDEN', 'Cross-site mutations are not allowed.');
  }
  next();
};
