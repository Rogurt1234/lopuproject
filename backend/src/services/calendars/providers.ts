import { z } from 'zod';
import { DateTime } from 'luxon';
import { createHash } from 'node:crypto';
import type { CalendarConnection } from '@prisma/client';
import type { CalendarSourceEvent } from '../../api/calendar-types.js';
import { calendarSourceEventSchema } from '../../api/calendar-types.js';
import { AppError } from '../../lib/errors.js';
import { openIntegration } from '../integration-crypto.js';
import { calendarHttp, calendarJson, calendarProviderData, readCalendarJson } from './http.js';
import { calendarAccessToken, credentialScope, icsCredentialsSchema } from './credentials.js';
import { parseIcs, calendarText, calendarUrl } from './ics.js';
import windowsZones from '../../data/windows-zones.json' with { type: 'json' };
const text = z.string(),
  optionalText = text.nullish();
const googleDate = z.object({
  date: text.optional(),
  dateTime: text.optional(),
  timeZone: text.optional(),
});
const googleEvent = z.object({
  id: text,
  iCalUID: optionalText,
  status: optionalText,
  summary: optionalText,
  description: optionalText,
  location: optionalText,
  htmlLink: optionalText,
  start: googleDate.optional(),
  end: googleDate.optional(),
});
const msDate = z.object({ dateTime: text, timeZone: text });
const msEvent = z.object({
  id: text,
  iCalUId: optionalText,
  subject: optionalText,
  bodyPreview: optionalText,
  isCancelled: z.boolean().optional(),
  isAllDay: z.boolean().optional(),
  originalStartTimeZone: optionalText,
  start: msDate,
  end: msDate,
  location: z.object({ displayName: optionalText }).nullish(),
  webLink: optionalText,
});
export function googleSourceEvent(input: unknown, timezone: string): CalendarSourceEvent | null {
  const e = calendarProviderData(googleEvent, input);
  if (e.status === 'cancelled' || !e.start || !e.end) return null;
  const allDay = Boolean(e.start.date),
    dateFrom = e.start.date ?? null,
    dateTo = e.end.date ?? null;
  return normalize({
    uid: e.iCalUID ?? e.id,
    externalId: e.id,
    title: e.summary ?? '',
    description: e.description ?? null,
    location: e.location ?? null,
    url: e.htmlLink ?? null,
    from: iso(e.start.dateTime ?? e.start.date ?? '', e.start.timeZone ?? timezone),
    to: iso(e.end.dateTime ?? e.end.date ?? '', e.end.timeZone ?? timezone),
    allDay,
    dateFrom,
    dateTo,
  });
}
export function outlookSourceEvent(input: unknown): CalendarSourceEvent | null {
  const e = calendarProviderData(msEvent, input);
  if (e.isCancelled) return null;
  // Graph is explicitly requested to return UTC; never guess Windows time-zone names.
  if (![e.start.timeZone, e.end.timeZone].every((v) => ['UTC', 'Etc/UTC'].includes(v)))
    throw new AppError(
      502,
      'CALENDAR_TIMEZONE_UNSUPPORTED',
      'Calendar provider did not return UTC times.',
    );
  const zones: Record<string, string> = windowsZones,
    original = e.originalStartTimeZone ?? 'UTC',
    zone = zones[original] ?? original,
    localDate = (value: string) => {
      const d = DateTime.fromISO(value, { zone: 'UTC' }).setZone(zone);
      if (!d.isValid)
        throw new AppError(
          502,
          'CALENDAR_TIMEZONE_UNSUPPORTED',
          'Calendar has an unsupported original timezone.',
        );
      return d.toISODate()!;
    };
  return normalize({
    uid: e.iCalUId ?? e.id,
    externalId: e.id,
    title: e.subject ?? '',
    description: e.bodyPreview ?? null,
    location: e.location?.displayName ?? null,
    url: e.webLink ?? null,
    from: iso(e.start.dateTime, 'UTC'),
    to: iso(e.end.dateTime, 'UTC'),
    allDay: e.isAllDay ?? false,
    dateFrom: e.isAllDay ? localDate(e.start.dateTime) : null,
    dateTo: e.isAllDay ? localDate(e.end.dateTime) : null,
  });
}
function iso(value: string, zone: string) {
  const dt = DateTime.fromISO(value, { zone });
  if (!dt.isValid)
    throw new AppError(502, 'CALENDAR_SOURCE_INVALID', 'Calendar contains an invalid date.');
  return dt.toUTC().toISO()!;
}
function normalize(e: CalendarSourceEvent) {
  if (Date.parse(e.to) < Date.parse(e.from))
    throw new AppError(502, 'CALENDAR_SOURCE_INVALID', 'Calendar event ends before it starts.');
  return calendarProviderData(calendarSourceEventSchema, {
    ...e,
    title: calendarText(e.title, 200) ?? '',
    description: calendarText(e.description),
    location: calendarText(e.location, 200),
    url: calendarUrl(e.url),
  });
}
export async function fetchCalendarEvents(
  row: CalendarConnection,
  from: Date,
  to: Date,
  timezone: string,
) {
  if (row.kind === 'ics') {
    const secret = icsCredentialsSchema.parse(openIntegration(row.secret, credentialScope(row)));
    return parseIcs(await (await calendarHttp(secret.url)).text(), from, to, timezone);
  }
  const google = row.kind === 'google',
    token = await calendarAccessToken(row),
    endpoint = google
      ? 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
      : 'https://graph.microsoft.com/v1.0/me/calendarView',
    url = new URL(endpoint),
    headers = { Authorization: 'Bearer ' + token, Prefer: 'outlook.timezone="UTC"' },
    events: CalendarSourceEvent[] = [];
  if (google) {
    for (const [k, v] of Object.entries({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
    }))
      url.searchParams.set(k, v);
  } else {
    url.searchParams.set('startDateTime', from.toISOString());
    url.searchParams.set('endDateTime', to.toISOString());
    url.searchParams.set('$top', '250');
    url.searchParams.set(
      '$select',
      'id,iCalUId,subject,bodyPreview,isCancelled,isAllDay,originalStartTimeZone,start,end,location,webLink',
    );
  }
  let next: string | null = url.href,
    pages = 0;
  while (next && pages++ < 10 && events.length < 1000) {
    const pageUrl: URL = new URL(next);
    if (
      pageUrl.origin !== url.origin ||
      pageUrl.pathname !== url.pathname ||
      pageUrl.username ||
      pageUrl.password
    )
      throw new AppError(
        502,
        'CALENDAR_SOURCE_INVALID',
        'Calendar pagination left the provider endpoint.',
      );
    const data: unknown = await calendarJson(next, { headers });
    if (google) {
      const page = calendarProviderData(
        z
          .object({
            kind: text.optional(),
            items: z.array(z.unknown()).optional(),
            nextPageToken: text.optional(),
          })
          .refine((v) => v.items !== undefined || v.kind === 'calendar#events'),
        data,
      );
      for (const item of page.items ?? []) {
        const e = googleSourceEvent(item, timezone);
        if (e) events.push(e);
      }
      if (page.nextPageToken) {
        pageUrl.searchParams.set('pageToken', page.nextPageToken);
        next = pageUrl.href;
      } else next = null;
    } else {
      const page = calendarProviderData(
        z.object({ value: z.array(z.unknown()), '@odata.nextLink': text.optional() }),
        data,
      );
      for (const item of page.value) {
        const e = outlookSourceEvent(item);
        if (e) events.push(e);
      }
      next = page['@odata.nextLink'] ?? null;
    }
  }
  return { events: events.slice(0, 1000), truncated: Boolean(next) || events.length > 1000 };
}
export async function insertProviderEvent(
  row: CalendarConnection,
  input: {
    requestId: string;
    title: string;
    from: string;
    to: string;
    allDay: boolean;
    location?: string;
  },
  timezone: string,
) {
  const token = await calendarAccessToken(row),
    google = row.kind === 'google',
    id = createHash('sha256')
      .update(row.id + ':' + input.requestId)
      .digest('hex'),
    endpoint = google
      ? 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
      : 'https://graph.microsoft.com/v1.0/me/events',
    local = (v: string) => DateTime.fromISO(v).setZone(timezone).toISODate()!,
    body = google
      ? {
          id,
          summary: input.title,
          ...(input.location ? { location: input.location } : {}),
          start: input.allDay ? { date: local(input.from) } : { dateTime: input.from },
          end: input.allDay ? { date: local(input.to) } : { dateTime: input.to },
        }
      : {
          transactionId: input.requestId,
          subject: input.title,
          isAllDay: input.allDay,
          ...(input.location ? { location: { displayName: input.location } } : {}),
          start: {
            dateTime: input.allDay
              ? local(input.from) + 'T00:00:00'
              : DateTime.fromISO(input.from).toUTC().toISO({ includeOffset: false }),
            timeZone: 'UTC',
          },
          end: {
            dateTime: input.allDay
              ? local(input.to) + 'T00:00:00'
              : DateTime.fromISO(input.to).toUTC().toISO({ includeOffset: false }),
            timeZone: 'UTC',
          },
        },
    headers = {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      Prefer: 'outlook.timezone="UTC"',
    };
  let response = await calendarHttp(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (response.status === 409 && google)
    response = await calendarHttp(endpoint + '/' + id, { headers });
  if (!response.ok)
    throw new AppError(
      502,
      'CALENDAR_PROVIDER_UNAVAILABLE',
      'Calendar creation could not be confirmed.',
    );
  const event = google
    ? googleSourceEvent(await readCalendarJson(response), timezone)
    : outlookSourceEvent(await readCalendarJson(response));
  if (!event)
    throw new AppError(
      502,
      'CALENDAR_SOURCE_INVALID',
      'Calendar provider did not confirm the event.',
    );
  return event;
}
