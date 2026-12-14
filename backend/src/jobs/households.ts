import cron from 'node-cron';
import { ZONE } from '../lib/time.js';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { dataOrigin } from '../lib/data.js';
import { logger } from '../logger.js';
import { monitoredJob } from '../services/monitoring.js';
import { evaluateReminders } from '../services/households/reminders.js';
import { deliverHouseholdInvites } from '../services/households/invites.js';
import { initialCalendarRead, calendarChanged } from '../services/calendars/manage.js';
export async function refreshCalendars() {
  const rows = await db.calendarConnection.findMany({
    where: {
      ...dataOrigin(),
      enabled: true,
      needsReconnect: false,
      OR: [{ retryAt: null }, { retryAt: { lte: new Date() } }],
    },
    orderBy: { updatedAt: 'asc' },
  });
  for (const row of rows) {
    try {
      const snapshot = await initialCalendarRead(row);
      if (!snapshot.stale && Date.parse(snapshot.updatedAt) > +(row.lastSuccessAt ?? 0))
        await calendarChanged(row);
    } catch (error) {
      logger.warn({ err: error, connectionId: row.id }, 'Calendar refresh failed');
    }
  }
}
export async function householdRetention() {
  const now = new Date(),
    daysAgo = (days: number) => new Date(+now - days * 86400000);
  await databaseWrite(() =>
    db.$transaction([
      db.calendarOAuthState.deleteMany({ where: { expiresAt: { lte: now } } }),
      db.calendarSnapshot.deleteMany({ where: { fetchedAt: { lt: daysAgo(7) } } }),
      db.calendarEvent.deleteMany({ where: { endsAt: { lt: daysAgo(7) } } }),
      db.householdInvite.updateMany({
        where: { expiresAt: { lte: now }, deliverySecret: { not: '' } },
        data: { deliverySecret: '' },
      }),
      db.householdInvite.deleteMany({ where: { createdAt: { lt: daysAgo(30) } } }),
      db.householdNotice.deleteMany({ where: { createdAt: { lt: daysAgo(30) } } }),
      db.calendarMutation.deleteMany({ where: { createdAt: { lt: daysAgo(90) } } }),
    ]),
  );
}
export function startHouseholdJobs() {
  if (!config.JOBS_ENABLED) return () => {};
  const report = async (name: string, work: () => Promise<unknown>) => {
    try {
      await monitoredJob(name, work, 'cron');
    } catch (error) {
      logger.error({ job: name, err: error }, 'Household job failed');
    }
  };
  const tasks = [
    cron.schedule('*/5 * * * *', () => report('calendars', refreshCalendars), { noOverlap: true }),
    cron.schedule('* * * * *', () => report('household-reminders', () => evaluateReminders()), {
      noOverlap: true,
    }),
    cron.schedule('* * * * *', () => report('household-invites', deliverHouseholdInvites), {
      noOverlap: true,
    }),
    cron.schedule('35 3 * * *', () => report('household-retention', householdRetention), {
      noOverlap: true,
      timezone: ZONE,
    }),
  ];
  return () => {
    for (const task of tasks) void task.stop();
  };
}
