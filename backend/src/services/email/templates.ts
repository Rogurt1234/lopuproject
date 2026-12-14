import { z } from 'zod';
import { config } from '../../config.js';
import type { EmailCategory, EmailLanguage } from '../../api/email-types.js';
const actionLink = z.url().refine((value) => {
  const url = new URL(value);
  return url.origin === new URL(config.PUBLIC_APP_URL).origin && !url.username && !url.password;
}, 'Email actions must use the configured application origin');
export const emailContentSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('verification'),
      link: actionLink.refine((v) => new URL(v).pathname === '/kinnita-email'),
    })
    .strict(),
  z
    .object({
      kind: z.literal('reset'),
      link: actionLink.refine((v) => new URL(v).pathname === '/taasta-parool'),
    })
    .strict(),
  z
    .object({
      kind: z.literal('invite'),
      householdName: z.string().min(1).max(100),
      link: actionLink.refine((v) => new URL(v).pathname === '/households/invite'),
    })
    .strict(),
  z
    .object({ kind: z.literal('digest'), date: z.iso.date(), body: z.string().min(1).max(40000) })
    .strict(),
  z
    .object({
      kind: z.literal('weekly-recap'),
      date: z.iso.date(),
      body: z.string().min(1).max(40000),
    })
    .strict(),
  z
    .object({
      kind: z.literal('alert'),
      title: z.string().min(1).max(200),
      body: z.string().min(1).max(40000),
    })
    .strict(),
]);
export type EmailContent = z.infer<typeof emailContentSchema>;
const copy = {
  et: {
    verification: 'Kinnita e-posti aadress',
    reset: 'Parooli taastamine',
    invite: 'Kutse ühisesse koju',
    digest: 'Hommikune ülevaade',
    'weekly-recap': 'Nädal lühidalt',
    alert: 'Teavitus',
    action: 'Ava turvaline link',
    unexpected: 'Kui sa seda ei soovinud, võid kirja eirata.',
    unsubscribe: 'Loobu neist e-kirjadest',
  },
  en: {
    verification: 'Verify your email address',
    reset: 'Reset your password',
    invite: 'Invitation to a shared home',
    digest: 'Morning briefing',
    'weekly-recap': 'The week in brief',
    alert: 'Notification',
    action: 'Open the secure link',
    unexpected: 'If you did not request this, you can ignore this email.',
    unsubscribe: 'Unsubscribe from these emails',
  },
} as const;
export const categoryForTemplate = (kind: EmailContent['kind']): EmailCategory | null =>
  (
    ({
      verification: null,
      reset: null,
      invite: 'invites',
      digest: 'digest',
      'weekly-recap': 'weeklyRecap',
      alert: 'alerts',
    }) as const
  )[kind];
const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
export function renderEmail(input: EmailContent, language: EmailLanguage, unsubscribeUrl?: string) {
  const content = emailContentSchema.parse(input),
    t = copy[language],
    subject = 'Hommik: ' + (content.kind === 'alert' ? content.title : t[content.kind]);
  const lines: string[] = [t[content.kind]];
  if ('body' in content) lines.push(...('date' in content ? [content.date] : []), content.body);
  if (content.kind === 'invite') lines.push(content.householdName);
  if ('link' in content) lines.push(t.action + ': ' + content.link, t.unexpected);
  if (unsubscribeUrl && categoryForTemplate(content.kind))
    lines.push(t.unsubscribe + ': ' + unsubscribeUrl);
  const text = lines.join('\n\n');
  const paragraphs = lines
    .map((line) => {
      if ('link' in content && line === t.action + ': ' + content.link)
        return '<p><a href="' + escape(content.link) + '">' + escape(t.action) + '</a></p>';
      if (
        unsubscribeUrl &&
        categoryForTemplate(content.kind) &&
        line === t.unsubscribe + ': ' + unsubscribeUrl
      )
        return '<p><a href="' + escape(unsubscribeUrl) + '">' + escape(t.unsubscribe) + '</a></p>';
      return '<p style="white-space:pre-wrap">' + escape(line) + '</p>';
    })
    .join('');
  return {
    subject: subject.replace(/[\r\n]/g, ' '),
    text,
    html: '<!doctype html><html lang="' + language + '"><body>' + paragraphs + '</body></html>',
  };
}
