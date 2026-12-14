import type { CalendarConnection } from '@prisma/client';
import { db } from '../../db/client.js';
import { deliverNotification } from '../delivery.js';
import { dataMeta } from '../../lib/data.js';
import { publishStream } from '../stream.js';

const dayMs = 86400000;
export async function saveCalendarFailure(row: CalendarConnection, code: string) {
  const now = new Date();
  const since = row.failureSince ?? now;
  const reconnect = row.kind !== 'ics' && code === 'CALENDAR_AUTH_REQUIRED';
  const retryMs = Math.min(12 * 3600000, 10 * 60000 * 2 ** Math.min(row.failureCount, 8));
  const updated = await db.calendarConnection.updateMany({
    where: { id: row.id },
    data: {
      connected: false,
      lastError: code,
      failureSince: since,
      failureCount: { increment: 1 },
      retryAt: new Date(+now + retryMs),
      needsReconnect: reconnect || row.needsReconnect,
    },
  });
  if (!updated.count || (!reconnect && (row.kind !== 'ics' || +now - +since < 3 * dayMs))) return;
  const user = await db.user.findUnique({
    where: { id: row.userId },
    select: { preferences: { select: { language: true } } },
  });
  if (!user) return;
  const en = user.preferences?.language === 'en';
  const title = reconnect
    ? en
      ? 'Reconnect your calendar'
      : 'Ühenda kalender uuesti'
    : en
      ? 'The calendar link has stopped working'
      : 'Kalendri link ei tööta enam';
  const body = reconnect
    ? en
      ? `Connect ${row.name} again in calendar settings.`
      : `Ühenda ${row.name} kalendriseadetes uuesti.`
    : en
      ? 'The calendar link may have been reset.'
      : 'Võib-olla lähtestati kalendri link.';
  const id = 'calendar-failure-' + row.id + '-' + since.getTime();
  const first = await db.notification.createMany({
    data: [
      {
        id,
        userId: row.userId,
        type: 'reminder',
        title,
        body,
        deliveryDate: now.toISOString().slice(0, 10),
        data: { kind: 'calendar-connection', connectionId: row.id },
      },
    ],
    skipDuplicates: true,
  });
  if (first.count) {
    await deliverNotification({ id, userId: row.userId, title, body }).catch(() => undefined);
    await publishStream(
      'calendar.updated',
      { connectionId: row.id, ...dataMeta() },
      undefined,
      undefined,
      row.userId,
    ).catch(() => undefined);
  }
}
