import { z } from 'zod';
import type { CalendarConnection } from '@prisma/client';
import type { CalendarSourceEvent } from '../../api/calendar-types.js';
import { AppError } from '../../lib/errors.js';
import { publicFetch } from '../../lib/public-url.js';
import { openIntegration } from '../integration-crypto.js';
import { calendarAccessToken, credentialScope, icsCredentialsSchema } from './credentials.js';
import { calendarHttp, calendarProviderData, readCalendarJson } from './http.js';
import { parseIcs } from './ics.js';
import { fetchCalendarEvents, googleSourceEvent } from './providers.js';

export const syncStateSchema = z.object({
  from: z.string(),
  to: z.string(),
  etag: z.string().max(1024).nullish(),
  lastModified: z.string().max(128).nullish(),
  syncToken: z.string().max(8192).nullish(),
});
type SyncState = z.infer<typeof syncStateSchema>;
type Projection = { events: CalendarSourceEvent[]; truncated: boolean };
type Result = Projection & { state: SyncState; unchanged?: boolean };
const googlePage = z
  .object({
    kind: z.string().optional(),
    items: z
      .array(z.object({ id: z.string(), status: z.string().nullish() }).passthrough())
      .optional(),
    nextPageToken: z.string().max(8192).optional(),
    nextSyncToken: z.string().max(8192).optional(),
  })
  .refine((data) => data.items !== undefined || data.kind === 'calendar#events');

async function loadIcs(
  row: CalendarConnection,
  from: Date,
  to: Date,
  timezone: string,
  state: SyncState,
  previous?: Projection,
): Promise<Result> {
  const { url } = icsCredentialsSchema.parse(openIntegration(row.secret, credentialScope(row)));
  if (new URL(url).protocol !== 'https:')
    throw new AppError(400, 'INVALID_CALENDAR_URL', 'Use a public HTTPS calendar destination.');
  const headers: Record<string, string> = { Accept: 'text/calendar' };
  if (previous && state.etag) headers['If-None-Match'] = state.etag;
  if (previous && state.lastModified) headers['If-Modified-Since'] = state.lastModified;
  const response = await publicFetch(url, {
    headers,
    timeoutMs: 10000,
    maxBytes: 5000000,
  }).catch(() => {
    throw new AppError(
      502,
      'CALENDAR_PROVIDER_UNAVAILABLE',
      'The calendar link could not be fetched.',
    );
  });
  if (response.status === 304 && previous) return { ...previous, state, unchanged: true };
  if (!response.ok)
    throw new AppError(
      502,
      'CALENDAR_PROVIDER_UNAVAILABLE',
      'The calendar link could not be fetched.',
    );
  const result = await parseIcs(await response.text(), from, to, timezone);
  return {
    ...result,
    state: {
      ...state,
      etag: response.headers.get('etag')?.slice(0, 1024) ?? null,
      lastModified: response.headers.get('last-modified')?.slice(0, 128) ?? null,
    },
  };
}

async function loadGoogle(
  row: CalendarConnection,
  from: Date,
  to: Date,
  timezone: string,
  state: SyncState,
  previous?: Projection,
): Promise<Result> {
  const accessToken = await calendarAccessToken(row);
  const headers = { Authorization: 'Bearer ' + accessToken };
  let cursor = previous ? state.syncToken : null;
  for (let restart = 0; restart < 2; restart++) {
    const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('showDeleted', 'true');
    url.searchParams.set('maxResults', '250');
    const events = new Map<string, CalendarSourceEvent>();
    if (cursor && previous) {
      url.searchParams.set('syncToken', cursor);
      for (const event of previous.events) events.set(event.externalId, event);
    } else {
      url.searchParams.set('timeMin', from.toISOString());
      url.searchParams.set('timeMax', to.toISOString());
    }
    let reset = false;
    for (let pageNumber = 0; pageNumber < 10; pageNumber++) {
      const response = await calendarHttp(url.href, { headers, allowStatus: [410] });
      if (response.status === 410 && cursor) {
        cursor = null;
        reset = true;
        break;
      }
      if (!response.ok)
        throw new AppError(
          502,
          'CALENDAR_PROVIDER_UNAVAILABLE',
          'Google Calendar did not return events.',
        );
      const page = calendarProviderData(googlePage, await readCalendarJson(response));
      for (const item of page.items ?? []) {
        if (item.status === 'cancelled') {
          events.delete(item.id);
          continue;
        }
        const event = googleSourceEvent(item, timezone);
        if (
          event &&
          Date.parse(event.from) < +to &&
          (Date.parse(event.to) > +from ||
            (event.from === event.to && Date.parse(event.from) === +from))
        )
          events.set(item.id, event);
        else events.delete(item.id);
      }
      if (!page.nextPageToken || events.size > 1000) {
        const truncated = events.size > 1000 || Boolean(page.nextPageToken);
        return {
          events: [...events.values()].sort((a, b) => a.from.localeCompare(b.from)).slice(0, 1000),
          truncated,
          state: { ...state, syncToken: truncated ? null : (page.nextSyncToken ?? null) },
        };
      }
      url.searchParams.set('pageToken', page.nextPageToken);
    }
    if (!reset)
      return {
        events: [...events.values()].sort((a, b) => a.from.localeCompare(b.from)).slice(0, 1000),
        truncated: true,
        state: { ...state, syncToken: null },
      };
  }
  throw new AppError(
    502,
    'CALENDAR_PROVIDER_UNAVAILABLE',
    'Google Calendar synchronization failed.',
  );
}

export async function collectCalendarProjection(
  row: CalendarConnection,
  from: Date,
  to: Date,
  timezone: string,
  previous?: Projection,
): Promise<Result> {
  const fromIso = from.toISOString();
  const toIso = to.toISOString();
  let state: SyncState = { from: fromIso, to: toIso };
  if (row.syncState && previous) {
    const stored = syncStateSchema.parse(
      openIntegration(row.syncState, credentialScope(row) + ':sync'),
    );
    if (stored.from === fromIso && stored.to === toIso) state = stored;
  }
  if (row.kind === 'ics') return loadIcs(row, from, to, timezone, state, previous);
  if (row.kind === 'google') return loadGoogle(row, from, to, timezone, state, previous);
  return { ...(await fetchCalendarEvents(row, from, to, timezone)), state };
}
