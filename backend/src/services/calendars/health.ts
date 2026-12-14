import { db } from '../../db/client.js';
import { dataOrigin } from '../../lib/data.js';
import { calendarProviderAvailable } from './credentials.js';
export async function calendarHealth() {
  return Promise.all(
    (['google', 'outlook', 'ics'] as const).map(async (kind) => {
      const row = await db.calendarConnection.aggregate({
          where: { kind, ...dataOrigin() },
          _max: { lastSuccessAt: true, updatedAt: true },
          _count: { id: true },
        }),
        recent = await db.calendarConnection.count({
          where: {
            kind,
            ...dataOrigin(),
            connected: true,
            lastSuccessAt: { gt: new Date(Date.now() - 600000) },
          },
        }),
        configured = calendarProviderAvailable(kind);
      return {
        id: 'calendar-' + kind,
        name:
          kind === 'ics'
            ? 'ICS subscriptions'
            : kind === 'google'
              ? 'Google Calendar'
              : 'Microsoft Outlook',
        attribution: 'User-authorized private calendars',
        licenseUrl:
          kind === 'ics'
            ? 'https://www.rfc-editor.org/rfc/rfc5545'
            : kind === 'google'
              ? 'https://developers.google.com/workspace/calendar'
              : 'https://learn.microsoft.com/en-us/graph/api/resources/calendar',
        configured,
        available: configured && recent > 0,
        lastAttemptAt: row._max.updatedAt?.toISOString() ?? null,
        lastSuccessAt: row._max.lastSuccessAt?.toISOString() ?? null,
        lastError: !configured
          ? 'NOT_CONFIGURED'
          : row._count.id === 0
            ? 'NOT_CONNECTED'
            : recent === 0
              ? 'NO_RECENT_OBSERVATION'
              : null,
      };
    }),
  );
}
