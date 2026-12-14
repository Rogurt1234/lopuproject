import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { config } from '../config.js';
import { getPreferences } from './preferences.js';
import { sendEmail } from './delivery.js';
import { singleFlight } from './cache.js';
import { serializeNotification } from './notifications.js';
import { createHash } from 'node:crypto';
import { logger } from '../logger.js';
import type { PreferencesDocument } from '../api/preferences-types.js';
const emailAllowed = (type: string, p: PreferencesDocument) =>
  type === 'digest'
    ? p.notifications.digest.enabled && p.notifications.digest.channel === 'email'
    : p.notifications.emailEnabled;

export function quietUntil(zone: string, quiet: { from: string; to: string }, now = new Date()) {
  const local = DateTime.fromJSDate(now).setZone(zone),
    time = local.toFormat('HH:mm');
  const active =
    quiet.from !== quiet.to &&
    (quiet.from > quiet.to
      ? time >= quiet.from || time < quiet.to
      : time >= quiet.from && time < quiet.to);
  if (!active) return null;
  const [hour, minute] = quiet.to.split(':').map(Number);
  let end = local.set({ hour: hour!, minute: minute!, second: 0, millisecond: 0 });
  if (+end <= +local) end = end.plus({ days: 1 });
  return end.toJSDate();
}
const configured = () => Boolean(config.SMTP_HOST && config.SMTP_FROM);
export async function queueNotificationEmail(notificationId: string) {
  if (!configured()) return;
  const row = await db.notification.findUnique({
    where: { id: notificationId },
    include: { user: true },
  });
  if (!row || row.readAt || !row.user.emailVerified) return;
  if (
    !(await (
      await import('./flags/index.js')
    ).featureEnabled('integration.email', { userId: row.userId }))
  )
    return;
  const preferences = await getPreferences(row.userId);
  if (!emailAllowed(row.type, preferences)) return;
  await databaseWrite(() =>
    db.notificationDelivery.upsert({
      where: { notificationId },
      create: {
        notificationId,
        nextAttemptAt:
          quietUntil(preferences.location.timezone, preferences.notifications.quietHours) ??
          new Date(),
      },
      update: {},
    }),
  );
}
export async function deliverQueuedNotifications(now = new Date()) {
  if (!configured()) return { sent: 0, failed: 0 };
  return singleFlight('notification-email-delivery', async () => {
    const rows = await db.notificationDelivery.findMany({
      where: { status: { in: ['queued', 'sending'] }, nextAttemptAt: { lte: now } },
      orderBy: { nextAttemptAt: 'asc' },
      take: 100,
      include: { notification: { include: { user: true } } },
    });
    let sent = 0,
      failed = 0;
    for (const row of rows) {
      const notice = row.notification,
        preferences = await getPreferences(notice.userId),
        quiet = quietUntil(
          preferences.location.timezone,
          preferences.notifications.quietHours,
          now,
        );
      const cancelled = Boolean(
        notice.readAt ||
          notice.user.disabledAt ||
          !notice.user.emailVerified ||
          !emailAllowed(notice.type, preferences) ||
          !(await (
            await import('./flags/index.js')
          ).featureEnabled('integration.email', { userId: notice.userId })),
      );
      const claimed = await databaseWrite(() =>
        db.notificationDelivery.updateMany({
          where: {
            notificationId: row.notificationId,
            status: row.status,
            nextAttemptAt: row.nextAttemptAt,
          },
          data: {
            status: cancelled ? 'cancelled' : quiet ? 'queued' : 'sending',
            nextAttemptAt: quiet ?? new Date(+now + 120000),
            ...(cancelled ? { completedAt: now } : {}),
          },
        }),
      );
      if (!claimed.count || cancelled || quiet) continue;
      let success = false,
        digestDate: string | null = null;
      try {
        const safe = serializeNotification(notice);
        if (notice.type === 'digest') {
          const digest = await (await import('./digest.js')).dailyDigest(notice.userId);
          safe.title = `Hommik · ${digest.date}`;
          safe.body = digest.content.text;
          digestDate = digest.date;
        }
        success = await sendEmail(
          notice.user.email,
          safe.title,
          safe.body,
          `<notification-${createHash('sha256').update(notice.id).digest('hex')}@hommik.invalid>`,
          notice.userId,
          digestDate
            ? { kind: 'digest', date: digestDate, body: safe.body }
            : { kind: 'alert', title: safe.title, body: safe.body },
        );
      } catch {
        logger.warn({ notificationId: notice.id }, 'Notification email preparation failed');
      }
      const attempts = row.attempts + 1,
        status = success ? 'sent' : attempts >= 5 ? 'failed' : 'queued';
      await databaseWrite(() =>
        db.notificationDelivery.update({
          where: { notificationId: row.notificationId },
          data: {
            status,
            attempts,
            completedAt: status === 'queued' ? null : now,
            nextAttemptAt: new Date(+now + Math.min(3600, 60 * 2 ** attempts) * 1000),
          },
        }),
      );
      if (success) sent++;
      else failed++;
      if (success && digestDate)
        await databaseWrite(() =>
          db.digest.updateMany({
            where: { userId: notice.userId, date: digestDate },
            data: { emailedAt: now },
          }),
        );
    }
    return { sent, failed };
  });
}
