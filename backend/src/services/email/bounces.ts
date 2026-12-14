import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountAdministration } from '../../db/administration-lock.js';
import { config } from '../../config.js';
import { dataMeta } from '../../lib/data.js';
import { AppError } from '../../lib/errors.js';
import { emailBounceSchema, emailBounceHeadersSchema } from '../../api/email-types.js';
import { emailHash, emailOrigin, recipientHash, suppressionExpiry } from './policy.js';
import { invalidateEmailReports } from './report.js';
export function bounceSignature(timestamp: string, input: unknown) {
  const body = emailBounceSchema.parse(input);
  return (
    'v1=' +
    createHmac('sha256', config.SMTP_BOUNCE_SECRET)
      .update(timestamp + '.' + JSON.stringify(body))
      .digest('hex')
  );
}
export async function receiveEmailBounce(input: unknown, headers: unknown, now = new Date()) {
  if (config.SMTP_BOUNCE_SECRET.length < 32)
    throw new AppError(503, 'EMAIL_BOUNCES_NOT_CONFIGURED', 'Bounce processing is not configured.');
  const parsed = emailBounceHeadersSchema.safeParse(headers),
    body = emailBounceSchema.parse(input);
  if (!parsed.success)
    throw new AppError(401, 'EMAIL_BOUNCE_UNAUTHORIZED', 'Invalid bounce authentication.');
  const stamp = parsed.data['x-hommik-timestamp'],
    signature = parsed.data['x-hommik-signature'],
    expected = bounceSignature(stamp, body);
  if (
    Math.abs(+now / 1000 - Number(stamp)) > 300 ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  )
    throw new AppError(401, 'EMAIL_BOUNCE_UNAUTHORIZED', 'Invalid bounce authentication.');
  if (
    +new Date(body.occurredAt) < +now - 7 * 86400000 ||
    +new Date(body.occurredAt) > +now + 300000
  )
    throw new AppError(400, 'VALIDATION_ERROR', 'Bounce occurrence must be recent.');
  const origin = emailOrigin(),
    id = origin + ':' + body.eventId,
    hash = emailHash('bounce:' + JSON.stringify(body));
  const result = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      const previous = await tx.emailBounceReceipt.findUnique({ where: { id } });
      if (previous) {
        if (previous.hash !== hash)
          throw new AppError(
            409,
            'EMAIL_BOUNCE_CONFLICT',
            'The bounce id was used for another event.',
          );
        return { accepted: true, duplicate: true };
      }
      const row = await tx.emailDelivery.findFirst({ where: { id: body.deliveryId, origin } });
      if (!row) return { accepted: false, duplicate: false };
      if (body.type !== 'soft' || !['HARD_BOUNCE', 'COMPLAINT'].includes(row.lastError ?? ''))
        await tx.emailDelivery.update({
          where: { id: row.id },
          data: {
            status: body.type === 'soft' ? 'failed' : 'bounced',
            lastError:
              body.type === 'soft'
                ? 'SOFT_BOUNCE'
                : body.type === 'hard'
                  ? 'HARD_BOUNCE'
                  : 'COMPLAINT',
            leaseUntil: null,
          },
        });
      if (body.type !== 'soft') {
        const owner = await tx.user.findFirst({
          where: { id: row.userId ?? '' },
          select: { id: true, email: true },
        });
        const userId = owner && recipientHash(owner.email) === row.recipientHash ? owner.id : null;
        const previousBlock = await tx.emailSuppression.findUnique({
          where: {
            origin_recipientHash_category: {
              origin,
              recipientHash: row.recipientHash,
              category: 'all',
            },
          },
        });
        const reason =
          body.type === 'complaint' || previousBlock?.reason === 'complaint'
            ? 'complaint'
            : 'hard_bounce';
        await tx.emailSuppression.upsert({
          where: {
            origin_recipientHash_category: {
              origin,
              recipientHash: row.recipientHash,
              category: 'all',
            },
          },
          create: {
            origin,
            recipientHash: row.recipientHash,
            userId,
            category: 'all',
            reason,
            expiresAt: suppressionExpiry(now),
          },
          update: { reason, expiresAt: suppressionExpiry(now) },
        });
      }
      await tx.emailBounceReceipt.create({
        data: { id, hash, deliveryId: row.id, expiresAt: new Date(+now + 7 * 86400000) },
      });
      return { accepted: true, duplicate: false };
    }),
  );
  await invalidateEmailReports();
  return { ...result, ...dataMeta() };
}
