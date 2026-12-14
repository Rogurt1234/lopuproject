import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { config } from '../../config.js';
import { AppError } from '../../lib/errors.js';
import { emailCategorySchema, type EmailCategory } from '../../api/email-types.js';
export const emailNotice = {
  et: 'Vali, milliseid e-kirju soovid. Loobumine ei mõjuta konto turvakirju.',
  en: 'Choose which emails to receive. Unsubscribing does not disable account security emails.',
};
export const emailOrigin = () => 'real';
export const emailHash = (value: string) =>
  createHmac('sha256', config.SESSION_SECRET)
    .update('email:v16:' + emailOrigin() + ':' + value)
    .digest('hex');
export const recipientHash = (email: string) =>
  emailHash('recipient:' + email.trim().toLowerCase());
const tokenKey = () =>
  createHash('sha256')
    .update('hommik:email-unsubscribe:v16:' + config.SESSION_SECRET)
    .digest();
const tokenPayload = z
  .object({
    email: z.email().max(254),
    category: emailCategorySchema,
    expiresAt: z.number().int().positive(),
  })
  .strict();
export function unsubscribeToken(email: string, category: EmailCategory, now = new Date()) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', tokenKey(), iv);
  cipher.setAAD(Buffer.from(config.PUBLIC_APP_URL + ':' + emailOrigin()));
  const body = cipher.update(
    JSON.stringify(
      tokenPayload.parse({
        email: email.trim().toLowerCase(),
        category,
        expiresAt: +now + 365 * 86400000,
      }),
    ),
    'utf8',
  );
  const tail = cipher.final();
  return Buffer.concat([Buffer.from([1]), iv, body, tail, cipher.getAuthTag()]).toString(
    'base64url',
  );
}
export function readUnsubscribeToken(token: string, now = new Date()) {
  try {
    if (!/^[A-Za-z0-9_-]{40,2048}$/.test(token)) throw new Error('Invalid token');
    const bytes = Buffer.from(token, 'base64url');
    if (bytes[0] !== 1 || bytes.length < 30) throw new Error('Invalid version');
    const decipher = createDecipheriv('aes-256-gcm', tokenKey(), bytes.subarray(1, 13));
    decipher.setAAD(Buffer.from(config.PUBLIC_APP_URL + ':' + emailOrigin()));
    decipher.setAuthTag(bytes.subarray(-16));
    const payload = tokenPayload.parse(
      JSON.parse(
        Buffer.concat([decipher.update(bytes.subarray(13, -16)), decipher.final()]).toString(
          'utf8',
        ),
      ),
    );
    if (payload.expiresAt <= +now) throw new Error('Expired');
    return payload;
  } catch {
    throw new AppError(400, 'EMAIL_LINK_INVALID', 'This email link is invalid or expired.');
  }
}
export const suppressionExpiry = (now = new Date()) =>
  DateTime.fromJSDate(now, { zone: 'utc' }).plus({ months: 13 }).toJSDate();
