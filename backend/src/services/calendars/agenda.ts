import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { z } from 'zod';
import type { CalendarConnection, Device } from '@prisma/client';
import { db } from '../../db/client.js';
import { dataOrigin } from '../../lib/data.js';
import {
  agendaSchema,
  agendaEventSchema,
  agendaQuery,
  displayAgenda,
  wallPrivacySchema,
  type CalendarSourceEvent,
} from '../../api/calendar-types.js';
import { deviceHousehold } from '../households/access.js';
import { getPreferences } from '../preferences.js';
import { calendarSnapshot } from './snapshots.js';
import { calendarNow } from '../../lib/time.js';
export async function accountCalendars(userId: string) {
  return db.calendarConnection.findMany({
    where: {
      ...dataOrigin(),
      enabled: true,
      OR: [{ userId }, { household: { members: { some: { userId } } } }],
    },
    include: { user: { select: { displayName: true } } },
    orderBy: { createdAt: 'asc' },
  });
}
export async function displayCalendars(device: Device) {
  if (!device.ownerId) return [];
  const link = await deviceHousehold(device);
  return db.calendarConnection.findMany({
    where: {
      ...dataOrigin(),
      enabled: true,
      wallPrivacy: { not: 'hidden' },
      OR: [
        { userId: device.ownerId, displayOnDevices: true },
        ...(link ? [{ householdId: link.householdId }] : []),
      ],
    },
    include: { user: { select: { displayName: true } } },
    orderBy: { createdAt: 'asc' },
  });
}
type VisibleCalendar = CalendarConnection & { user: { displayName: string } };
export function agendaItem(event: CalendarSourceEvent, calendarId: string, timezone: string) {
  const from =
      event.allDay && event.dateFrom
        ? DateTime.fromISO(event.dateFrom, { zone: timezone }).toUTC().toISO()!
        : event.from,
    to =
      event.allDay && event.dateTo
        ? DateTime.fromISO(event.dateTo, { zone: timezone }).toUTC().toISO()!
        : event.to,
    id = createHash('sha256')
      .update(
        [event.uid, from, to, event.title.normalize('NFKC').toLocaleLowerCase().trim()].join('\n'),
      )
      .digest('hex');
  return agendaEventSchema.parse({
    id,
    calendarIds: [calendarId],
    title: event.title,
    description: event.description,
    from,
    to,
    allDay: event.allDay,
    location: event.location,
    url: event.url,
  });
}
export function wallEvent(event: CalendarSourceEvent, privacy: string, language: 'et' | 'en') {
  const mode = wallPrivacySchema.parse(privacy);
  if (mode === 'hidden') return null;
  if (mode === 'full') return event;
  return {
    ...event,
    title: mode === 'busy_only' ? (language === 'en' ? 'Busy' : 'Hõivatud') : event.title,
    description: null,
    location: null,
    url: null,
  };
}
export async function mergedAgenda(
  ownerId: string,
  query: z.infer<typeof agendaQuery>,
  visible: () => Promise<VisibleCalendar[]>,
  wall = false,
  cacheOnly = false,
) {
  const preferences = await getPreferences(ownerId),
    timezone = preferences.location.timezone,
    from = DateTime.fromISO(
      query.from ?? query.date ?? calendarNow().setZone(timezone).toISODate()!,
      {
        zone: timezone,
      },
    ).startOf('day'),
    to = query.to
      ? DateTime.fromISO(query.to, { zone: timezone }).startOf('day')
      : from.plus({ days: query.days }),
    members = query.members ? new Set(query.members.split(',')) : null,
    rows = (await visible()).filter((row) => !members || members.has(row.userId)),
    zones = new Map<string, Promise<string>>([[ownerId, Promise.resolve(timezone)]]),
    results = await Promise.all(
      rows.map(async (row) => {
        if (!zones.has(row.userId))
          zones.set(
            row.userId,
            getPreferences(row.userId).then((p) => p.location.timezone),
          );
        return {
          row,
          result: await calendarSnapshot(
            row,
            from.toJSDate(),
            to.toJSDate(),
            await zones.get(row.userId)!,
            { cacheOnly },
          ),
        };
      }),
    ),
    stillAllowed = new Map((await visible()).map((r) => [r.id, r])),
    items = new Map<string, z.infer<typeof agendaEventSchema>>();
  let stale = false,
    truncated = false,
    available = false;
  const unavailableConnectionIds: string[] = [],
    timestamps: string[] = [];
  for (const { row, result } of results) {
    const current = stillAllowed.get(row.id);
    if (!current) continue;
    stale ||= result.stale;
    truncated ||= result.data?.truncated ?? false;
    timestamps.push(result.updatedAt);
    if (result.stale || !result.data) unavailableConnectionIds.push(row.id);
    if (!result.data) continue;
    available = true;
    for (const source of result.data.events) {
      const visibleSource = wall
        ? wallEvent(source, current.wallPrivacy, preferences.language)
        : source;
      if (!visibleSource) continue;
      const event = agendaItem(visibleSource, row.id, timezone);
      const begin = Date.parse(event.from),
        end = Date.parse(event.to);
      if (begin >= +to || (end <= +from && !(begin === end && begin >= +from))) continue;
      const existing = items.get(event.id);
      if (existing) {
        if (!existing.calendarIds.includes(row.id)) existing.calendarIds.push(row.id);
      } else items.set(event.id, event);
    }
  }
  const sorted = [...items.values()].sort(
    (a, b) => a.from.localeCompare(b.from) || a.title.localeCompare(b.title),
  );
  return agendaSchema.parse({
    from: from.toUTC().toISO(),
    to: to.toUTC().toISO(),
    timezone,
    calendars: rows
      .filter((r) => stillAllowed.has(r.id))
      .map((r) => {
        const busy = wall && stillAllowed.get(r.id)?.wallPrivacy === 'busy_only';
        return {
          id: r.id,
          name: busy ? (preferences.language === 'en' ? 'Busy' : 'Hõivatud') : r.name,
          color: r.color,
          ownerId: busy ? '' : r.userId,
          ownerName: busy ? '' : r.user.displayName,
        };
      }),
    items: sorted.slice(0, 1000),
    available,
    truncated: truncated || sorted.length > 1000,
    unavailableConnectionIds,
    updatedAt: timestamps.sort()[0] ?? new Date().toISOString(),
    stale,
  });
}

export function startsIn15Minutes(event: { from: string; allDay: boolean } | null, now: number) {
  return (
    !!event &&
    !event.allDay &&
    Date.parse(event.from) >= now &&
    Date.parse(event.from) - now <= 900000
  );
}

export async function wallAgenda(device: Device) {
  const result = await mergedAgenda(
    device.ownerId!,
    { days: 2 },
    () => displayCalendars(device),
    true,
    true,
  );
  const now = calendarNow().toMillis();
  const items = result.items.filter((item) => Date.parse(item.to) > now).slice(0, 20);
  return displayAgenda.parse({
    items,
    startsWithin15Minutes: items.some((item) => startsIn15Minutes(item, now)),
    available: result.available,
    updatedAt: result.updatedAt,
    stale: result.stale,
  });
}
