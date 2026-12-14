import { createHmac, randomBytes } from 'node:crypto';
import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as en from '@zxcvbn-ts/language-en';
import { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { config } from '../config.js';
import { sendEmail } from './delivery.js';
import { userSchema } from '../api/preferences-types.js';
export const tokenHash = (token: string) =>
  createHmac('sha256', config.SESSION_SECRET).update(token).digest('hex');
export const secretToken = () => randomBytes(32).toString('hex');
const strength = new ZxcvbnFactory({
  dictionary: { ...common.dictionary, ...en.dictionary },
  graphs: common.adjacencyGraphs,
  translations: en.translations,
});
const banned = new Set(common.dictionary['passwords-common'].map((p) => p.toLowerCase()));
export const strongPassword = z
  .string()
  .min(10)
  .max(72)
  .refine((p) => Buffer.byteLength(p, 'utf8') <= 72, 'Maximum 72 UTF-8 bytes')
  .refine(
    (p) =>
      p.length <= 72 &&
      Buffer.byteLength(p, 'utf8') <= 72 &&
      !banned.has(p.toLowerCase()) &&
      strength.check(p).score >= 3,
    'Choose a less predictable password',
  );
export const publicUserSelect = {
  id: true,
  email: true,
  displayName: true,
  emailVerified: true,
  onboardingStatus: true,
  onboardingCompletedAt: true,
  onboardingSkippedAt: true,
} as const;
export async function accountUser(id: string) {
  const row = await db.user.findUniqueOrThrow({ where: { id }, select: publicUserSelect });
  return userSchema.parse({
    ...row,
    emailVerificationRequired: !row.emailVerified && verificationEmailConfigured(),
    onboardingCompletedAt: row.onboardingCompletedAt?.toISOString() ?? null,
    onboardingSkippedAt: row.onboardingSkippedAt?.toISOString() ?? null,
  });
}
export const verificationEmailConfigured = () => Boolean(config.SMTP_HOST && config.SMTP_FROM);

export async function issueAccountToken(userId: string, kind: 'verify' | 'reset') {
  const token = secretToken(),
    expiresAt = new Date(Date.now() + (kind === 'verify' ? 86400000 : 1800000));
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.accountToken.deleteMany({ where: { userId, kind } });
      await tx.accountToken.create({ data: { id: tokenHash(token), userId, kind, expiresAt } });
    }),
  );
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } }),
    link = new URL(kind === 'verify' ? '/kinnita-email' : '/taasta-parool', config.PUBLIC_APP_URL);
  link.searchParams.set('token', token);
  if (verificationEmailConfigured())
    await (
      await import('./flags/index.js')
    ).withFeatureSubject({ userId }, () =>
      sendEmail(
        user.email,
        kind === 'verify' ? 'Hommik: kinnita e-post' : 'Hommik: parooli taastamine',
        link.href,
        undefined,
        userId,
        { kind: kind === 'verify' ? 'verification' : 'reset', link: link.href },
      ),
    );
  else if (config.NODE_ENV === 'development')
    console.info(
      'Hommik local ' +
        (kind === 'verify' ? 'email verification' : 'password reset') +
        ': ' +
        link.href,
    );
  return token;
}
