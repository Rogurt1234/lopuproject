import type { CalendarConnection } from '@prisma/client';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { calendarSourceEventSchema } from '../../api/calendar-types.js';
import { singleFlight } from '../cache.js';
import { acquireJobLease, renewJobLease, releaseJobLease } from '../job-leases.js';
import { recordUpstream } from '../monitoring.js';
import { collectCalendarProjection } from './sync-source.js';
import { sealIntegration } from '../integration-crypto.js';
import { credentialScope } from './credentials.js';
import { saveCalendarFailure } from './failures.js';
const snapshot = z.object({
  events: z.array(calendarSourceEventSchema).max(1000),
  truncated: z.boolean(),
});
export async function calendarSnapshot(
  row: CalendarConnection,
  from: Date,
  to: Date,
  timezone: string,
  { force = false, cacheOnly = false }: { force?: boolean; cacheOnly?: boolean } = {},
) {
  await (
    await import('../flags/index.js')
  ).assertFeatureRule('integration.' + (row.kind === 'ics' ? 'ics' : row.kind + '-calendar'));
  await (
    await import('../flags/index.js')
  ).assertFeatureRule('integration.' + (row.kind === 'ics' ? 'ics' : row.kind + '-calendar'), {
    userId: row.userId,
  });

  const today = DateTime.now().setZone(timezone).startOf('day');
  const keptFrom = today.minus({ days: 7 }).toJSDate();
  const startsAt = new Date(
    Math.min(+today.minus({ days: 1 }).toJSDate(), Math.max(+keptFrom, +from)),
  );
  const endsAt = today.plus({ days: 61 }).toJSDate();
  return singleFlight('calendar:' + row.id + ':' + startsAt.toISOString(), async () => {
    const stored = await db.calendarSnapshot.findFirst({
      where: { connectionId: row.id, from: { lte: from }, to: { gte: to } },
      orderBy: { fetchedAt: 'desc' },
    });
    const fallback = () => ({
      data: stored ? snapshot.parse(stored.payload) : null,
      updatedAt: stored?.fetchedAt.toISOString() ?? row.updatedAt.toISOString(),
      stale: true,
    });
    if (!row.enabled) return { data: null, updatedAt: row.updatedAt.toISOString(), stale: false };
    if (!force && stored && stored.expiresAt > new Date())
      return {
        data: snapshot.parse(stored.payload),
        updatedAt: stored.fetchedAt.toISOString(),
        stale: false,
      };
    if (cacheOnly) return fallback();
    if (!force && (row.needsReconnect || +(row.retryAt ?? 0) > Date.now())) return fallback();
    if (+from < +keptFrom || +to > +endsAt) return fallback();
    const lease = await acquireJobLease('calendar:' + row.id, 120000);
    if (!lease) return fallback();
    const timer = setInterval(() => {
      void renewJobLease(lease, 120000).catch(() => undefined);
    }, 30000);
    timer.unref();
    try {
      const current = await db.calendarConnection.findUnique({ where: { id: row.id } });
      if (!current?.enabled)
        return { data: null, updatedAt: new Date().toISOString(), stale: true };
      const previous = await db.calendarSnapshot.findUnique({
        where: { connectionId_from_to: { connectionId: row.id, from: startsAt, to: endsAt } },
      });
      const fetched = await collectCalendarProjection(
        current,
        startsAt,
        endsAt,
        timezone,
        previous ? snapshot.parse(previous.payload) : undefined,
      );
      const data = snapshot.parse(fetched);
      const fetchedAt = new Date();
      const expiresAt = new Date(+fetchedAt + (row.kind === 'ics' ? 600000 : 300000));
      await databaseWrite(() =>
        db.$transaction(async (tx) => {
          const active = await tx.calendarConnection.updateMany({
            where: { id: row.id, enabled: true },
            data: {
              connected: true,
              lastSuccessAt: fetchedAt,
              lastError: null,
              failureSince: null,
              failureCount: 0,
              retryAt: null,
              needsReconnect: false,
              syncState: fetched.state
                ? sealIntegration(fetched.state, credentialScope(row) + ':sync')
                : null,
            },
          });
          if (!active.count) return;
          await tx.calendarSnapshot.upsert({
            where: { connectionId_from_to: { connectionId: row.id, from: startsAt, to: endsAt } },
            create: {
              connectionId: row.id,
              from: startsAt,
              to: endsAt,
              payload: data,
              fetchedAt,
              expiresAt,
            },
            update: { payload: data, fetchedAt, expiresAt },
          });
          if (!fetched.unchanged) {
            await tx.calendarEvent.deleteMany({ where: { connectionId: row.id } });
            await tx.calendarEvent.createMany({
              data: data.events.map((event) => ({
                connectionId: row.id,
                externalId: event.externalId,
                startsAt: new Date(event.from),
                endsAt: new Date(event.to),
                payload: event,
              })),
              skipDuplicates: true,
            });
          }
          await tx.calendarSnapshot.deleteMany({
            where: { connectionId: row.id, from: { lt: keptFrom } },
          });
        }),
      );
      await recordUpstream('calendar.' + row.kind, true);
      return { data, updatedAt: fetchedAt.toISOString(), stale: false };
    } catch (error) {
      const code =
        error instanceof AppError && error.code.startsWith('CALENDAR_')
          ? error.code
          : 'CALENDAR_PROVIDER_UNAVAILABLE';
      await saveCalendarFailure(row, code).catch(() => undefined);
      await recordUpstream('calendar.' + row.kind, false);
      return fallback();
    } finally {
      clearInterval(timer);
      await releaseJobLease(lease);
    }
  });
}
