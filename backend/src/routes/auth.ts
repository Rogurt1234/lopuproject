import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { lockAccountAdministration } from '../db/administration-lock.js';
import { grantBootstrapAdmin } from '../services/admin/bootstrap.js';
import { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { emailSchema } from '../validation.js';
import { AppError } from '../lib/errors.js';
import { clearSessionCookie, requireUser, startSession } from '../middleware/auth.js';
import { defaultPreferences, persistPreferencesTransaction } from '../services/preferences.js';
import { draftTokenSchema } from '../api/registration-drafts.js';
import {
  confirmPendingDraft,
  consumeDraft,
  loginDraft,
  registerDraftByToken,
} from '../services/registration-drafts.js';
import { announcePhoneClaim } from '../services/phone-setup.js';
import { closeUserStreams } from '../services/stream.js';
import {
  strongPassword,
  accountUser,
  issueAccountToken,
  tokenHash,
  verificationEmailConfigured,
} from '../services/account-security.js';
import { logger } from '../logger.js';
const invalidHash = bcrypt.hashSync(randomBytes(32).toString('hex'), 12);
export const authRouter = Router({ caseSensitive: true });
authRouter.post('/register', async (req, res) => {
  const input = z
    .object({
      email: emailSchema,
      password: strongPassword,
      displayName: z.string().trim().min(1).max(80),
      draftToken: draftTokenSchema.optional(),
    })
    .strict()
    .parse(req.body);
  if (await db.user.findUnique({ where: { email: input.email } }))
    throw new AppError(409, 'EMAIL_IN_USE', 'This email is already registered.');
  const draft = input.draftToken ? await registerDraftByToken(input.draftToken) : null;
  const defaults = draft ? null : await defaultPreferences();
  const passwordHash = await bcrypt.hash(input.password, 12),
    row = await databaseWrite(() =>
      db.$transaction(
        async (tx) => {
          const created = await tx.user.create({
            data: {
              email: input.email,
              passwordHash,
              displayName: input.displayName,
              role: 'user',
              ...(draft
                ? { onboardingStatus: 'completed', onboardingCompletedAt: new Date() }
                : {}),
            },
          });
          if (draft && input.draftToken)
            await consumeDraft(tx, draft, input.draftToken, created.id);
          if (defaults) await persistPreferencesTransaction(tx, created.id, defaults);
          const paired =
            draft && !verificationEmailConfigured()
              ? await confirmPendingDraft(tx, created.id)
              : null;
          return { created, paired };
        },
        { timeout: 10000 },
      ),
    );
  const user = await accountUser(row.created.id);
  if (req.user) closeUserStreams(req.user.id);
  await startSession(row.created.id, res, req.sessionId, !draft);
  if (row.paired)
    await announcePhoneClaim(row.paired, row.created.id).catch((error) =>
      logger.warn(
        { err: error, userId: row.created.id },
        'Display pairing update could not be sent',
      ),
    );
  if (verificationEmailConfigured())
    await issueAccountToken(row.created.id, 'verify').catch((error) =>
      logger.warn({ err: error, userId: row.created.id }, 'Verification email could not be sent'),
    );
  res.status(201).json({
    user,
    redirectTo: ['completed', 'skipped'].includes(user.onboardingStatus) ? '/' : '/alusta',
  });
});
authRouter.post('/login', async (req, res) => {
  const input = z
      .object({
        email: emailSchema,
        password: z.string().min(1).max(1024),
        draftToken: draftTokenSchema.optional(),
      })
      .strict()
      .parse(req.body),
    row = await db.user.findUnique({ where: { email: input.email } }),
    valid = await bcrypt.compare(input.password, row?.passwordHash ?? invalidHash);
  if (!row || !valid || row.disabledAt)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  if (input.draftToken) await loginDraft(input.draftToken, row.id);
  if (req.user) closeUserStreams(req.user.id);
  await startSession(row.id, res, req.sessionId);
  res.json({ user: await accountUser(row.id), redirectTo: '/' });
});
authRouter.post('/logout', async (req, res) => {
  z.object({})
    .strict()
    .parse(req.body ?? {});
  if (req.sessionId)
    await databaseWrite(() => db.session.deleteMany({ where: { id: req.sessionId } }));
  if (req.user) closeUserStreams(req.user.id);
  clearSessionCookie(res);
  res.sendStatus(204);
});
authRouter.get('/me', requireUser, async (req, res) => {
  res.json({ user: await accountUser(req.user!.id), redirectTo: '/' });
});
authRouter.post('/verify-email', async (req, res) => {
  const { token } = z
    .object({ token: z.string().regex(/^[a-f0-9]{64}$/) })
    .strict()
    .parse(req.body);
  const { userId, paired } = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      const row = await tx.accountToken.findUnique({ where: { id: tokenHash(token) } });
      if (!row || row.kind !== 'verify' || +row.expiresAt <= Date.now())
        throw new AppError(400, 'TOKEN_INVALID', 'Verification link is invalid or expired.');
      await tx.accountToken.delete({ where: { id: row.id } });
      await tx.user.update({ where: { id: row.userId }, data: { emailVerified: true } });
      await grantBootstrapAdmin(tx, row.userId);
      return { userId: row.userId, paired: await confirmPendingDraft(tx, row.userId) };
    }),
  );
  if (paired) await announcePhoneClaim(paired, userId);
  res.json({ user: await accountUser(userId), verified: true });
});
for (const path of ['/forgot', '/resend-verification'])
  authRouter.post(path, async (req, res) => {
    const { email } = z.object({ email: emailSchema }).strict().parse(req.body),
      row = await db.user.findUnique({
        where: { email },
        select: { id: true, emailVerified: true },
      });
    if (row && (path === '/forgot' || !row.emailVerified))
      await issueAccountToken(row.id, path === '/forgot' ? 'reset' : 'verify');
    res.status(202).json({ accepted: true });
  });
authRouter.post('/reset', async (req, res) => {
  const { token, password } = z
      .object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: strongPassword })
      .strict()
      .parse(req.body),
    passwordHash = await bcrypt.hash(password, 12),
    userId = await databaseWrite(() =>
      db.$transaction(async (tx) => {
        const row = await tx.accountToken.findUnique({ where: { id: tokenHash(token) } });
        if (!row || row.kind !== 'reset' || +row.expiresAt <= Date.now())
          throw new AppError(400, 'TOKEN_INVALID', 'Reset link is invalid or expired.');
        await tx.accountToken.deleteMany({ where: { userId: row.userId, kind: 'reset' } });
        await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
        await tx.session.deleteMany({ where: { userId: row.userId } });
        return row.userId;
      }),
    );
  closeUserStreams(userId);
  clearSessionCookie(res);
  res.json({ reset: true });
});
