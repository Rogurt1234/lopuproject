import { z } from 'zod';
import type { Device } from '@prisma/client';
import { db } from '../db/client.js';
import {
  clockContext,
  clockSettings,
  clockSettingsPatch,
  defaultClockSettings,
} from '../api/clock.js';
import { calendarSourceEventSchema } from '../api/calendar-types.js';
import { AppError } from '../lib/errors.js';
import { dataOrigin } from '../lib/data.js';
import { calendarNow } from '../lib/time.js';
import { civilClock } from '../lib/wall-clock.js';
import { getPreferences } from './preferences.js';
import { deviceDataPreferences, currentDeviceProfile } from './display-profile.js';
import { holidaysForYear } from './calendar.js';
import { accountCalendars, agendaItem, displayCalendars, wallEvent } from './calendars/agenda.js';

const parsedSnapshot = z.object({ events: z.array(calendarSourceEventSchema).max(1000) });
const sunSchema = z.object({
  daily: z.array(
    z.object({
      date: z.iso.date(),
      sunrise: z.iso.datetime({ offset: true }),
      sunset: z.iso.datetime({ offset: true }),
    }),
  ),
});

export async function savedClockSettings(userId: string) {
  const [row, prefs] = await Promise.all([
    db.userClockSetting.findUnique({ where: { userId } }),
    db.preferences.findUnique({ where: { userId }, select: { language: true } }),
  ]);
  const settings = row ? clockSettings.parse(row.settings) : { ...defaultClockSettings };
  return {
    ...settings,
    hourFormat: prefs?.language === 'en' ? settings.hourFormat : ('24h' as const),
  };
}

export async function saveClockSettings(userId: string, patch: z.infer<typeof clockSettingsPatch>) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const [existing, prefs] = await Promise.all([
      tx.userClockSetting.findUnique({ where: { userId } }),
      tx.preferences.findUnique({ where: { userId }, select: { language: true } }),
    ]);
    if (patch.hourFormat === '12h' && prefs?.language !== 'en')
      throw new AppError(400, 'VALIDATION_ERROR', 'A 12-hour clock requires English.');
    const settings = clockSettings.parse({
      ...(existing ? clockSettings.parse(existing.settings) : defaultClockSettings),
      ...patch,
      ...(prefs?.language !== 'en' ? { hourFormat: '24h' } : {}),
    });
    await tx.userClockSetting.upsert({
      where: { userId },
      create: { userId, settings },
      update: { settings },
    });
    return settings;
  });
}

export async function upcomingClockEvent(
  ownerId: string,
  timezone: string,
  now: number,
  device?: Device,
  language: 'et' | 'en' = 'et',
) {
  const connections = await (device ? displayCalendars(device) : accountCalendars(ownerId));
  if (!connections.length) return null;
  const instanceRows = await db.calendarEvent.findMany({
    where: {
      connectionId: { in: connections.map(({ id }) => id) },
      endsAt: { gt: new Date(now) },
      payload: { path: ['allDay'], equals: false },
      connection: { ...dataOrigin(), lastSuccessAt: { gte: new Date(Date.now() - 86400000) } },
    },
    orderBy: { startsAt: 'asc' },
    take: 100,
    select: { connectionId: true, payload: true },
  });
  const projected = new Set(instanceRows.map(({ connectionId }) => connectionId));
  const snapshots = await db.calendarSnapshot.findMany({
    where: {
      connectionId: { in: connections.map(({ id }) => id).filter((id) => !projected.has(id)) },
      from: { lte: new Date(now) },
      to: { gt: new Date(now) },
      fetchedAt: { gte: new Date(Date.now() - 86400000) },
      connection: { ...dataOrigin() },
    },
    orderBy: { fetchedAt: 'desc' },
    distinct: ['connectionId'],
    select: { payload: true, connectionId: true },
  });
  const visible = new Map(
    (await (device ? displayCalendars(device) : accountCalendars(ownerId))).map((row) => [
      row.id,
      row,
    ]),
  );
  const documents = [
    ...instanceRows.flatMap(({ connectionId, payload }) => {
      const event = calendarSourceEventSchema.safeParse(payload);
      return event.success ? [{ connectionId, events: [event.data] }] : [];
    }),
    ...snapshots.flatMap(({ payload, connectionId }) => {
      const data = parsedSnapshot.safeParse(payload);
      return data.success ? [{ connectionId, events: data.data.events }] : [];
    }),
  ];
  const events = documents
    .flatMap(({ events, connectionId }) => {
      const row = visible.get(connectionId);
      if (!row) return [];
      return events.flatMap((source) => {
        const event = device ? wallEvent(source, row.wallPrivacy, language) : source;
        return event ? [agendaItem(event, connectionId, timezone)] : [];
      });
    })
    .filter((event) => !event.allDay && Date.parse(event.to) > now)
    .sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
  const event = events[0];
  if (!event) return null;
  const start = Date.parse(event.from);
  const ongoing = start <= now;
  return {
    title: event.title,
    from: event.from,
    to: event.to,
    status: ongoing ? ('ongoing' as const) : ('upcoming' as const),
    minutes: Math.ceil(((ongoing ? Date.parse(event.to) : start) - now) / 60000),
  };
}

export async function buildClockContext(ownerId: string, device?: Device) {
  const account = await getPreferences(ownerId);
  const prefs = device ? await deviceDataPreferences(device, account) : account;
  const timezone = prefs.location.timezone;
  const current = calendarNow().setZone(timezone);
  const civil = civilClock(current);
  const [names, weather, saved, nextCalendarEvent, deviceProfile] = await Promise.all([
    db.nameDay.findUnique({
      where: { month_day: { month: current.month, day: current.day } },
      select: { names: true },
    }),
    db.apiCache.findUnique({
      where: { key: 'weather:' + prefs.city.id },
      select: { payload: true, origin: true },
    }),
    savedClockSettings(ownerId),
    upcomingClockEvent(ownerId, timezone, current.toMillis(), device, prefs.language),
    device?.remoteProfile ? currentDeviceProfile(device) : null,
  ]);
  const validSun = sunSchema.safeParse(
    weather && weather.origin === 'real' ? weather.payload : null,
  );
  const sun = validSun.success
    ? validSun.data.daily.find(({ date }) => date === civil.date)
    : undefined;
  const holiday = holidaysForYear(current.year).find(({ date }) => date === civil.date);
  return clockContext.parse({
    timezone,
    ...civil,
    namedays: z.array(z.string()).parse(names?.names ?? []),
    sunrise: sun?.sunrise ?? null,
    sunset: sun?.sunset ?? null,
    holiday: holiday ? (prefs.language === 'en' ? holiday.nameEn : holiday.name) : null,
    nextCalendarEvent,
    settings: {
      ...saved,
      style: deviceProfile?.clockStyle ?? saved.style,
      hourFormat: prefs.language === 'en' ? saved.hourFormat : '24h',
    },
  });
}
