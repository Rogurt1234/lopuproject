import type { EmailContent } from './email/templates.js';
import type { EmailLanguage } from '../api/email-types.js';
import { pushConfigured } from './push/configuration.js';
export const pushEnabled = pushConfigured;
export async function deliverNotification(notification: {
  id: string;
  type?: string;
  userId: string;
  title: string;
  body: string;
}) {
  await (await import('./notifications.js')).publishUnread(notification.userId);
  if (notification.type !== 'digest')
    await (await import('./notification-email.js')).queueNotificationEmail(notification.id);
  await (await import('./push/queue.js')).enqueuePush(notification.id, notification.userId);
}
export async function sendEmail(
  to: string,
  subject: string,
  text: string,
  messageId?: string,
  userId?: string,
  content?: EmailContent,
  language?: EmailLanguage,
) {
  return (await import('./email/send.js')).sendTemplateEmail({
    to,
    userId,
    messageId,
    language,
    content: content ?? { kind: 'alert', title: subject, body: text },
  });
}
