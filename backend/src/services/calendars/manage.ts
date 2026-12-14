import { randomUUID, createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { z } from 'zod';
import type { CalendarConnection } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { dataMeta, dataOrigin } from '../../lib/data.js';
import { AppError } from '../../lib/errors.js';
import { publicDestination } from '../../lib/public-url.js';
import {
  calendarConnectionSchema,
  calendarIcsInput,
  calendarPatch,
  calendarEventInput,
  calendarSourceEventSchema,
} from '../../api/calendar-types.js';
import { openIntegration, sealIntegration } from '../integration-crypto.js';
import { acquireJobLease, releaseJobLease } from '../job-leases.js';
import { publishStream, publishDeviceStream } from '../stream.js';
import { sharingTarget, lockSharingTarget } from '../households/access.js';
import { householdChanged } from '../households/stream.js';
import {
  credentialScope,
  calendarProviderAvailable,
  googleCalendarAllowed,
  icsCredentialsSchema,
} from './credentials.js';
import { calendarSnapshot } from './snapshots.js';
import { agendaItem } from './agenda.js';
import { insertProviderEvent } from './providers.js';
import { getPreferences } from '../preferences.js';
export async function ownedCalendar(userId: string, id: string) {
  const row = await db.calendarConnection.findFirst({ where: { id, userId, ...dataOrigin() } });
  if (!row) throw new AppError(404, 'CALENDAR_NOT_FOUND', 'Calendar not found.');
  return row;
}
export async function connectionDto(row: CalendarConnection) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: row.userId },
    select: { displayName: true },
  });
  let sourceHint: string | null = null;
  if (row.kind === 'ics') {
    try {
      const { url } = icsCredentialsSchema.parse(openIntegration(row.secret, credentialScope(row)));
      sourceHint = row.sourceHost + ' · …' + url.slice(-4);
    } catch {
      sourceHint = row.sourceHost;
    }
  }
  return calendarConnectionSchema.parse({
    id: row.id,
    kind: row.kind,
    name: row.name,
    color: row.color,
    ownerId: row.userId,
    ownerName: user.displayName,
    householdId: row.householdId,
    displayOnDevices: row.displayOnDevices,
    sourceHost: row.sourceHost,
    sourceHint,
    wallPrivacy: row.wallPrivacy,
    enabled: row.enabled,
    needsReconnect: row.needsReconnect,
    connected: row.connected,
    canCreate: row.canCreate && config.CALENDAR_WRITES_ENABLED,
    lastSuccessAt: row.lastSuccessAt?.toISOString() ?? null,
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}
export async function calendarConnections(userId: string) {
  const googleAllowed = await googleCalendarAllowed(userId);
  const rows = await db.calendarConnection.findMany({
    where: { userId, ...dataOrigin() },
    orderBy: { createdAt: 'asc' },
  });
  return {
    connections: await Promise.all(rows.map(connectionDto)),
    providers: (['google', 'outlook', 'ics'] as const).map((id) => ({
      id,
      available: (id !== 'google' || googleAllowed) && calendarProviderAvailable(id),
      creationEnabled:
        id === 'outlook' && config.CALENDAR_WRITES_ENABLED && calendarProviderAvailable(id),
    })),
    ...dataMeta(),
  };
}
export async function calendarChanged(row: CalendarConnection, previous?: CalendarConnection) {
  await (await import('../device-feed-updates.js')).invalidateDeviceFeeds('calendar', row.userId);
  await publishStream(
    'calendar.updated',
    { connectionId: row.id, ...dataMeta() },
    undefined,
    'real',
    row.userId,
  );
  for (const id of new Set(
    [row.householdId, previous?.householdId].filter((v): v is string => Boolean(v)),
  ))
    await householdChanged(id, 'calendar', row.id, { reset: previous !== undefined });
  const devices = await db.device.findMany({
    where: { ownerId: row.userId },
    select: { id: true, generation: true },
  });
  if (row.displayOnDevices || previous?.displayOnDevices)
    await Promise.allSettled(
      devices.map((d) =>
        publishDeviceStream('device.agenda.updated', dataMeta(), d.id, d.generation),
      ),
    );
}
export async function connectIcs(userId: string, input: z.input<typeof calendarIcsInput>) {
  await (await import('../flags/index.js')).assertFeatureRule('integration.ics', { userId });
  const { url: raw, ...settings } = calendarIcsInput.parse(input);
  if (!calendarProviderAvailable('ics'))
    throw new AppError(503, 'ENCRYPTION_NOT_CONFIGURED', 'Configure integration encryption first.');
  await sharingTarget(userId, settings.householdId);
  const url = new URL(raw.replace(/^webcal:/i, 'https:'));
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new AppError(
      400,
      'INVALID_CALENDAR_URL',
      'Use a public HTTPS calendar URL without userinfo.',
    );
  try {
    await publicDestination(url.href, AbortSignal.timeout(8000));
  } catch (error) {
    if (error instanceof Error && /Private destination|Public URL/.test(error.message))
      throw new AppError(400, 'INVALID_CALENDAR_URL', 'Use a public HTTPS calendar destination.');
    throw new AppError(
      502,
      'CALENDAR_PROVIDER_UNAVAILABLE',
      'Calendar destination could not be resolved.',
    );
  }
  const id = randomUUID(),
    row = await databaseWrite(() =>
      db.$transaction(async (tx) => {
        await tx.user.update({ where: { id: userId }, data: { id: userId } });
        if ((await tx.calendarConnection.count({ where: { userId } })) >= 10)
          throw new AppError(409, 'CALENDAR_LIMIT', 'An account supports ten calendars.');
        await lockSharingTarget(tx, userId, settings.householdId);
        return tx.calendarConnection.create({
          data: {
            id,
            userId,
            kind: 'ics',
            ...settings,
            sourceHost: url.hostname,
            secret: sealIntegration(
              { type: 'ics', url: url.href },
              credentialScope({ userId, id }),
            ),
            origin: 'real',
          },
        });
      }),
    );
  await initialCalendarRead(row);
  await calendarChanged(row);
  return { connection: await connectionDto(await ownedCalendar(userId, id)), ...dataMeta() };
}
export async function initialCalendarRead(row: CalendarConnection, force = false) {
  const preferences = await getPreferences(row.userId),
    zone = preferences.location.timezone,
    today = DateTime.now().setZone(zone).startOf('day'),
    from = today.minus({ days: 1 }),
    to = today.plus({ days: 61 });
  return calendarSnapshot(row, from.toJSDate(), to.toJSDate(), zone, { force });
}

export async function testCalendar(userId: string, id: string) {
  const row = await ownedCalendar(userId, id);
  const [result, prefs] = await Promise.all([
    initialCalendarRead(row, true),
    getPreferences(userId),
  ]);
  const now = Date.now();
  return {
    items: (result.data?.events ?? [])
      .flatMap((source) => {
        const event = agendaItem(source, row.id, prefs.location.timezone);
        return Date.parse(event.from) >= now ? [event] : [];
      })
      .sort((a, b) => a.from.localeCompare(b.from))
      .slice(0, 5),
    available: result.data !== null,
    updatedAt: result.updatedAt,
    stale: result.stale,
  };
}
export async function patchCalendar(
  userId: string,
  id: string,
  input: z.input<typeof calendarPatch>,
) {
  const before = await ownedCalendar(userId, id),
    body = calendarPatch.parse(input);
  if (body.householdId !== undefined) await sharingTarget(userId, body.householdId);
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockSharingTarget(tx, userId, body.householdId);
      return tx.calendarConnection.update({ where: { id, userId }, data: body });
    }),
  );
  await calendarChanged(row, before);
  return { connection: await connectionDto(row), ...dataMeta() };
}
export async function deleteCalendar(userId: string, id: string) {
  const row = await ownedCalendar(userId, id);
  await databaseWrite(() => db.calendarConnection.delete({ where: { id, userId } }));
  await calendarChanged({ ...row, householdId: null, displayOnDevices: false }, row);
}
export async function createCalendarEvent(
  userId: string,
  id: string,
  input: z.input<typeof calendarEventInput>,
) {
  if (!config.CALENDAR_WRITES_ENABLED)
    throw new AppError(503, 'CALENDAR_CREATION_DISABLED', 'Calendar creation is disabled.');
  const row = await ownedCalendar(userId, id),
    body = calendarEventInput.parse(input);
  if (row.kind === 'ics' || !row.canCreate)
    throw new AppError(
      403,
      'CALENDAR_READ_ONLY',
      'Reconnect with write permission to create events.',
    );
  const preferences = await getPreferences(userId),
    timezone = preferences.location.timezone;
  if (
    body.allDay &&
    [body.from, body.to].some((v) => {
      const d = DateTime.fromISO(v).setZone(timezone);
      return +d !== +d.startOf('day');
    })
  )
    throw new AppError(
      400,
      'CALENDAR_ALL_DAY_INVALID',
      'All-day events require local midnight boundaries.',
    );
  const inputHash = createHash('sha256').update(JSON.stringify(body)).digest('hex'),
    where = { connectionId_requestId: { connectionId: id, requestId: body.requestId } },
    lease = await acquireJobLease('calendar:' + id, 120000);
  if (!lease)
    throw new AppError(409, 'CALENDAR_BUSY', 'Calendar is being refreshed; retry shortly.');
  try {
    const existing = await db.calendarMutation.findUnique({ where });
    if (existing && existing.inputHash !== inputHash)
      throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This request ID belongs to another event.');
    if (existing?.result)
      return {
        event: agendaItem(calendarSourceEventSchema.parse(existing.result), id, timezone),
        ...dataMeta(),
      };
    if (!existing)
      await databaseWrite(() =>
        db.calendarMutation.create({
          data: { connectionId: id, requestId: body.requestId, inputHash },
        }),
      );
    const source = await insertProviderEvent(await ownedCalendar(userId, id), body, timezone);
    await databaseWrite(() =>
      db.$transaction([
        db.calendarMutation.update({ where, data: { result: source } }),
        db.calendarSnapshot.updateMany({
          where: { connectionId: id },
          data: { expiresAt: new Date(0) },
        }),
      ]),
    );
    await calendarChanged(row);
    return { event: agendaItem(source, id, timezone), ...dataMeta() };
  } finally {
    await releaseJobLease(lease);
  }
}
