import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { lockAccountAdministration } from '../../db/administration-lock.js';
import { config } from '../../config.js';
import { logger } from '../../logger.js';
import { emailLanguageSchema, type EmailLanguage } from '../../api/email-types.js';
import { emailAvailability, recipientAllowed } from './settings.js';
import { emailHash, emailOrigin, recipientHash, unsubscribeToken } from './policy.js';
import {
  categoryForTemplate,
  emailContentSchema,
  renderEmail,
  type EmailContent,
} from './templates.js';
import { smtpProvider } from './provider.js';
import { invalidateEmailReports } from './report.js';
export type TemplateEmail = {
  to: string;
  userId?: string;
  language?: EmailLanguage;
  content: EmailContent;
  messageId?: string;
};
export async function sendTemplateEmail(input: TemplateEmail) {
  const to = z.email().max(254).parse(input.to.trim().toLowerCase()),
    content = emailContentSchema.parse(input.content);
  if (!(await emailAvailability(input.userId)).available) return false;
  if (
    input.userId &&
    !(await db.user.findFirst({
      where: { id: input.userId, disabledAt: null },
      select: { id: true },
    }))
  )
    return false;
  const recipient = await db.user.findUnique({
    where: { email: to },
    select: { id: true, preferences: { select: { language: true } } },
  });
  if (
    recipient &&
    recipient.id !== input.userId &&
    !(await emailAvailability(recipient.id)).available
  )
    return false;
  const language = emailLanguageSchema
    .catch('et')
    .parse(recipient?.preferences?.language ?? input.language ?? 'et');
  const category = categoryForTemplate(content.kind),
    key = emailHash(
      'delivery:' +
        to +
        ':' +
        content.kind +
        ':' +
        (input.userId ?? '') +
        ':' +
        (input.messageId ?? randomUUID()),
    ),
    origin = emailOrigin();
  const claim = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      const previous = await tx.emailDelivery.findUnique({ where: { key } });
      if (previous?.status === 'accepted') return { accepted: true as const };
      if (previous?.status === 'bounced') return null;
      if (previous?.leaseUntil && +previous.leaseUntil > Date.now()) return null;
      const leaseUntil = new Date(Date.now() + 60000);
      const row = await tx.emailDelivery.upsert({
        where: { key },
        create: {
          key,
          origin,
          userId: input.userId ?? recipient?.id,
          recipientHash: recipientHash(to),
          template: content.kind,
          language,
          status: 'sending',
          leaseUntil,
          expiresAt: new Date(Date.now() + 90 * 86400000),
        },
        update: { status: 'sending', leaseUntil },
      });
      return { accepted: false as const, row };
    }),
  );
  if (!claim) return false;
  if (claim.accepted) return true;
  const row = claim.row,
    headers: Record<string, string> = {
      'X-Hommik-Delivery-ID': row.id,
      'Auto-Submitted': 'auto-generated',
    };
  let footer: string | undefined;
  if (category) {
    const token = unsubscribeToken(to, category),
      apiLink = new URL('/api/v1/email/unsubscribe', config.PUBLIC_APP_URL),
      pageLink = new URL('/email/unsubscribe', config.PUBLIC_APP_URL);
    apiLink.searchParams.set('token', token);
    pageLink.searchParams.set('token', token);
    footer = pageLink.href;
    headers['List-Unsubscribe'] = '<' + apiLink.href + '>';
    if (
      config.NODE_ENV === 'production' &&
      config.SMTP_DKIM_SIGNED &&
      apiLink.protocol === 'https:'
    )
      headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }
  const rendered = renderEmail(content, language, footer);
  let sent = false,
    suppressed = false,
    attempts = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (
      !(await emailAvailability(input.userId)).available ||
      (input.userId &&
        !(await db.user.findFirst({
          where: { id: input.userId, disabledAt: null },
          select: { id: true },
        }))) ||
      !(await recipientAllowed(to, category))
    ) {
      suppressed = true;
      break;
    }
    attempts++;
    try {
      sent = await smtpProvider.send({
        to,
        ...rendered,
        messageId: input.messageId ?? '<' + row.id + '@hommik.invalid>',
        headers,
      });
    } catch {
      sent = false;
    }
    if (sent) break;
    if (attempt === 0) await delay(300);
  }
  await databaseWrite(() =>
    db.emailDelivery.updateMany({
      where: { id: row.id, status: 'sending', leaseUntil: row.leaseUntil },
      data: {
        status: sent ? 'accepted' : suppressed ? 'suppressed' : 'failed',
        attempts: { increment: attempts },
        leaseUntil: null,
        acceptedAt: sent ? new Date() : null,
        lastError: sent ? null : suppressed ? 'SUPPRESSED' : 'SMTP_FAILED',
      },
    }),
  );
  await invalidateEmailReports();
  if (!sent && !suppressed)
    logger.warn({ deliveryId: row.id }, 'SMTP provider did not accept the email');
  return sent;
}
