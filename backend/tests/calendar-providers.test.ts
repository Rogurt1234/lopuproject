import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { config } from '../src/config.js';
import { sealIntegration, openIntegration } from '../src/services/integration-crypto.js';
import {
  calendarAccessToken,
  credentialScope,
  calendarProviderAvailable,
  tokenExchange,
} from '../src/services/calendars/credentials.js';
import {
  googleSourceEvent,
  outlookSourceEvent,
  fetchCalendarEvents,
  insertProviderEvent,
} from '../src/services/calendars/providers.js';
import { agendaItem, mergedAgenda } from '../src/services/calendars/agenda.js';
import { calendarHttp, calendarJson } from '../src/services/calendars/http.js';
import { startCalendarOAuth, completeCalendarOAuth } from '../src/services/calendars/oauth.js';
import { getPreferences, persistPreferences } from '../src/services/preferences.js';
import { calendarSnapshot } from '../src/services/calendars/snapshots.js';
import { acquireJobLease, releaseJobLease } from '../src/services/job-leases.js';
import { collectCalendarProjection } from '../src/services/calendars/sync-source.js';
import { wallEvent } from '../src/services/calendars/agenda.js';
const old = {
  INTEGRATIONS_KEY: config.INTEGRATIONS_KEY,
  GOOGLE_CALENDAR_CLIENT_ID: config.GOOGLE_CALENDAR_CLIENT_ID,
  GOOGLE_CALENDAR_CLIENT_SECRET: config.GOOGLE_CALENDAR_CLIENT_SECRET,
  GOOGLE_CALENDAR_PUBLISHED: config.GOOGLE_CALENDAR_PUBLISHED,
  OUTLOOK_CLIENT_ID: config.OUTLOOK_CLIENT_ID,
  OUTLOOK_CLIENT_SECRET: config.OUTLOOK_CLIENT_SECRET,
};
const userId = 'calendar-provider-tests',
  from = new Date('2026-12-01T00:00:00Z'),
  to = new Date('2026-12-08T00:00:00Z'),
  event = {
    id: 'provider-event',
    iCalUID: 'provider-uid',
    summary: '<b>Koosolek</b>',
    start: { dateTime: '2026-12-01T10:00:00Z' },
    end: { dateTime: '2026-12-01T11:00:00Z' },
  },
  msEvent = {
    id: 'ms-event',
    iCalUId: 'ms-uid',
    subject: 'Koosolek',
    start: { dateTime: '2026-12-01T10:00:00', timeZone: 'UTC' },
    end: { dateTime: '2026-12-01T11:00:00', timeZone: 'UTC' },
  };
beforeAll(async () => {
  await seed();
  Object.assign(config, {
    INTEGRATIONS_KEY: Buffer.alloc(32, 8).toString('base64'),
    GOOGLE_CALENDAR_CLIENT_ID: 'test-google',
    GOOGLE_CALENDAR_CLIENT_SECRET: 'test-google-secret',
    GOOGLE_CALENDAR_PUBLISHED: true,
    OUTLOOK_CLIENT_ID: 'test-outlook',
    OUTLOOK_CLIENT_SECRET: 'test-outlook-secret',
  });
  await db.user.create({
    data: {
      id: userId,
      email: 'calendar-providers@hommik.test',
      displayName: 'Test',
      passwordHash: 'not-used-for-authentication',
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await db.user.deleteMany({
    where: { id: { in: [userId, userId + '-oauth', userId + '-viewer'] } },
  });
  Object.assign(config, old);
  await db.$disconnect();
});
async function connection(kind = 'google', expired = false) {
  const id = randomUUID();
  return db.calendarConnection.create({
    data: {
      id,
      userId,
      kind,
      name: 'Test calendar',
      color: '#123456',
      sourceHost: kind === 'google' ? 'www.googleapis.com' : 'graph.microsoft.com',
      secret: sealIntegration(
        {
          type: 'oauth',
          accessToken: 'access',
          refreshToken: 'refresh',
          expiresAt: new Date(Date.now() + (expired ? -1 : 3600000)).toISOString(),
          scopes: ['read'],
        },
        credentialScope({ userId, id }),
      ),
    },
  });
}
it('preserves Google all-day dates in different viewer timezones and strips markup', () => {
  const e = googleSourceEvent(
    {
      ...event,
      start: { date: '2026-03-29' },
      end: { date: '2026-03-30' },
      htmlLink: 'javascript:bad()',
    },
    'Europe/Tallinn',
  )!;
  expect(e.title).toBe('Koosolek');
  expect(e.url).toBeNull();
  expect(agendaItem(e, 'calendar', 'Europe/Tallinn').from).toBe('2026-03-28T22:00:00.000Z');
  expect(agendaItem(e, 'calendar', 'America/New_York').from).toBe('2026-03-29T04:00:00.000Z');
});
it('recovers Outlook all-day dates from its original Windows timezone', () => {
  const e = outlookSourceEvent({
    ...msEvent,
    isAllDay: true,
    originalStartTimeZone: 'FLE Standard Time',
    start: { dateTime: '2026-03-28T22:00:00', timeZone: 'UTC' },
    end: { dateTime: '2026-03-29T21:00:00', timeZone: 'UTC' },
  })!;
  expect(e.dateFrom).toBe('2026-03-29');
  expect(e.dateTo).toBe('2026-03-30');
  const view = agendaItem(e, 'outlook', 'Europe/Tallinn');
  expect(Date.parse(view.to) - Date.parse(view.from)).toBe(23 * 3600000);
});
it('rejects unknown provider timezones and backwards/invalid dates and drops cancelled events', () => {
  expect(() =>
    outlookSourceEvent({
      ...msEvent,
      start: { ...msEvent.start, timeZone: 'Eastern Standard Time' },
    }),
  ).toThrow('UTC');
  expect(() =>
    outlookSourceEvent({
      ...msEvent,
      isAllDay: true,
      originalStartTimeZone: 'tzone://Microsoft/Custom',
    }),
  ).toThrow('unsupported');
  expect(() => googleSourceEvent({ ...event, start: { dateTime: 'not-a-date' } }, 'UTC')).toThrow(
    'invalid date',
  );
  expect(() =>
    googleSourceEvent({ ...event, end: { dateTime: '2026-11-01T00:00:00Z' } }, 'UTC'),
  ).toThrow('before');
  expect(googleSourceEvent({ ...event, status: 'cancelled' }, 'UTC')).toBeNull();
  expect(googleSourceEvent({ id: 'missing-times' }, 'UTC')).toBeNull();
  expect(outlookSourceEvent({ ...msEvent, isCancelled: true })).toBeNull();
});
it('follows bounded Google pagination with bearer credentials only at the fixed provider path', async () => {
  const row = await connection(),
    network = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input));
      expect(url.searchParams.get('singleEvents')).toBe('true');
      return Response.json({
        items: [{ ...event, id: url.searchParams.has('pageToken') ? 'second' : 'first' }],
        ...(url.searchParams.has('pageToken') ? {} : { nextPageToken: 'next' }),
      });
    });
  vi.stubGlobal('fetch', network);
  const result = await fetchCalendarEvents(row, from, to, 'UTC');
  expect(result.events.map((e) => e.externalId)).toEqual(['first', 'second']);
  expect(network).toHaveBeenCalledTimes(2);
});
it('rejects a Microsoft nextLink that tries to send credentials to another host or endpoint', async () => {
  const row = await connection('outlook'),
    network = vi.fn<typeof fetch>(async () =>
      Response.json({ value: [msEvent], '@odata.nextLink': 'https://example.org/stolen' }),
    );
  vi.stubGlobal('fetch', network);
  await expect(fetchCalendarEvents(row, from, to, 'UTC')).rejects.toMatchObject({
    code: 'CALENDAR_SOURCE_INVALID',
  });
  expect(network).toHaveBeenCalledTimes(1);
});
it('caps large calendars and reports truncation', async () => {
  const row = await connection(),
    network = vi.fn<typeof fetch>(async () =>
      Response.json({
        items: Array.from({ length: 250 }, (_, i) => ({ ...event, id: String(i) })),
        nextPageToken: randomUUID(),
      }),
    );
  vi.stubGlobal('fetch', network);
  const result = await fetchCalendarEvents(row, from, to, 'UTC');
  expect(result.events).toHaveLength(1000);
  expect(result.truncated).toBe(true);
  expect(network).toHaveBeenCalledTimes(4);
});
it('refreshes OAuth access, preserves an omitted refresh token, and encrypts the rotated credentials', async () => {
  const row = await connection('outlook', true);
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (_input, init) => {
      const body = new URLSearchParams(String(init?.body));
      expect(body.get('grant_type')).toBe('refresh_token');
      expect(body.get('refresh_token')).toBe('refresh');
      return Response.json({ access_token: 'next-access', expires_in: 3600 });
    }),
  );
  expect(await calendarAccessToken(row)).toBe('next-access');
  const saved = await db.calendarConnection.findUniqueOrThrow({ where: { id: row.id } });
  expect(saved.secret).not.toContain('next-access');
  expect(openIntegration(saved.secret, credentialScope(row))).toMatchObject({
    accessToken: 'next-access',
    refreshToken: 'refresh',
    scopes: ['read'],
  });
});
it('requires reconnecting when an expired connection has no refresh token', async () => {
  const row = await connection('google', true);
  row.secret = sealIntegration(
    {
      type: 'oauth',
      accessToken: 'expired',
      refreshToken: null,
      expiresAt: new Date(0).toISOString(),
      scopes: [],
    },
    credentialScope(row),
  );
  await expect(calendarAccessToken(row)).rejects.toMatchObject({ code: 'CALENDAR_AUTH_REQUIRED' });
});
it('does not retry authorization failures and retries temporary failures once with a safe error', async () => {
  let calls = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => {
      calls++;
      return new Response(null, { status: 401 });
    }),
  );
  await expect(
    calendarHttp('https://www.googleapis.com/calendar/v3/anything'),
  ).rejects.toMatchObject({ code: 'CALENDAR_AUTH_REQUIRED' });
  expect(calls).toBe(1);
  calls = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => {
      calls++;
      throw new Error('private upstream details');
    }),
  );
  await expect(
    calendarHttp('https://www.googleapis.com/calendar/v3/anything'),
  ).rejects.toMatchObject({ code: 'CALENDAR_PROVIDER_UNAVAILABLE' });
  expect(calls).toBe(2);
});
it('returns unavailable without fixtures when a replica owns the calendar refresh lease', async () => {
  const row = await connection(),
    lease = await acquireJobLease('calendar:' + row.id, 120000);
  try {
    const result = await calendarSnapshot(row, from, to, 'UTC');
    expect(result.data).toBeNull();
    expect(result.stale).toBe(true);
  } finally {
    await releaseJobLease(lease!);
  }
});
it('uses deterministic Google event IDs and reads back a retry conflict', async () => {
  const row = await connection(),
    paths: string[] = [],
    network = vi.fn<typeof fetch>(async (input, init) => {
      paths.push(new URL(String(input)).pathname);
      return init?.method === 'POST' ? new Response(null, { status: 409 }) : Response.json(event);
    });
  vi.stubGlobal('fetch', network);
  const input = {
    requestId: randomUUID(),
    title: 'Test',
    from: from.toISOString(),
    to: new Date(+from + 3600000).toISOString(),
    allDay: false,
  };
  await insertProviderEvent(row, input, 'UTC');
  expect(paths[1]).toMatch(/\/events\/[a-f0-9]{64}$/);
  expect(network).toHaveBeenCalledTimes(2);
});
it('creates Outlook events with an explicit idempotency transaction and no attendees', async () => {
  const row = await connection('outlook'),
    requestId = randomUUID();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.transactionId).toBe(requestId);
      expect(body).not.toHaveProperty('attendees');
      return Response.json(msEvent);
    }),
  );
  expect(
    (
      await insertProviderEvent(
        row,
        {
          requestId,
          title: 'Test',
          from: from.toISOString(),
          to: new Date(+from + 3600000).toISOString(),
          allDay: false,
        },
        'UTC',
      )
    ).externalId,
  ).toBe('ms-event');
});
it('reports optional providers as disabled when their credentials or encryption key are absent', () => {
  const key = config.INTEGRATIONS_KEY,
    id = config.GOOGLE_CALENDAR_CLIENT_ID;
  try {
    config.GOOGLE_CALENDAR_CLIENT_ID = '';
    expect(calendarProviderAvailable('google')).toBe(false);
    config.INTEGRATIONS_KEY = '';
    expect(calendarProviderAvailable('ics')).toBe(false);
  } finally {
    config.INTEGRATIONS_KEY = key;
    config.GOOGLE_CALENDAR_CLIENT_ID = id;
  }
});
it('treats malformed calendar/token JSON as a provider error instead of invalid client input', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(
      async () => new Response('{bad json', { headers: { 'Content-Type': 'application/json' } }),
    ),
  );
  await expect(
    calendarJson('https://www.googleapis.com/calendar/v3/anything'),
  ).rejects.toMatchObject({ status: 502, code: 'CALENDAR_SOURCE_INVALID' });
  expect(() => googleSourceEvent({ id: 42 }, 'UTC')).toThrow('invalid response');
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => Response.json({ unexpected: true })),
  );
  await expect(
    tokenExchange('google', { grant_type: 'authorization_code' }, ['read']),
  ).rejects.toMatchObject({ status: 502, code: 'CALENDAR_SOURCE_INVALID' });
  const row = await connection();
  await expect(fetchCalendarEvents(row, from, to, 'UTC')).rejects.toMatchObject({
    status: 502,
    code: 'CALENDAR_SOURCE_INVALID',
  });
  const ms = await connection('outlook');
  await expect(fetchCalendarEvents(ms, from, to, 'UTC')).rejects.toMatchObject({
    status: 502,
    code: 'CALENDAR_SOURCE_INVALID',
  });
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => Response.json({ kind: 'calendar#events' })),
  );
  await expect(fetchCalendarEvents(row, from, to, 'UTC')).resolves.toMatchObject({ events: [] });
});
it('rechecks the session after OAuth token exchange so logout cannot create a new connection', async () => {
  const id = userId + '-oauth',
    sessionId = randomUUID();
  await db.user.create({
    data: {
      id,
      email: 'oauth-revocation@hommik.test',
      displayName: 'Test',
      passwordHash: 'not-used-for-authentication',
    },
  });
  await db.session.create({
    data: { id: sessionId, userId: id, expiresAt: new Date(Date.now() + 3600000) },
  });
  const started = await startCalendarOAuth(id, sessionId, 'google', {
      name: 'Session test',
      color: '#123456',
    }),
    state = new URL(started.authorizationUrl).searchParams.get('state')!;
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => {
      await db.session.delete({ where: { id: sessionId } });
      return Response.json({ access_token: 'access', expires_in: 3600 });
    }),
  );
  await expect(completeCalendarOAuth(id, sessionId, 'google', 'code', state)).rejects.toMatchObject(
    { code: 'CALENDAR_OAUTH_STATE_INVALID' },
  );
  expect(await db.calendarConnection.count({ where: { userId: id } })).toBe(0);
});
it('keeps floating ICS times in the owner timezone when a family member views another timezone', async () => {
  vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  const viewer = userId + '-viewer';
  await db.user.create({
    data: {
      id: viewer,
      email: 'calendar-viewer@hommik.test',
      displayName: 'Viewer',
      passwordHash: 'not-used-for-authentication',
    },
  });
  const prefs = await getPreferences(viewer);
  await persistPreferences(viewer, {
    ...prefs,
    location: { ...prefs.location, timezone: 'America/New_York' },
  });
  const id = randomUUID(),
    row = await db.calendarConnection.create({
      data: {
        id,
        userId,
        kind: 'ics',
        name: 'Floating',
        color: '#123456',
        sourceHost: 'calendar.example.org',
        secret: sealIntegration(
          { type: 'ics', url: 'https://calendar.example.org/floating.ics' },
          credentialScope({ userId, id }),
        ),
      },
    });
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(
      async () =>
        new Response(
          'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:floating-family\r\nDTSTART:20261201T160000\r\nDTEND:20261201T170000\r\nSUMMARY:Owner time\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n',
        ),
    ),
  );
  const result = await mergedAgenda(viewer, { date: '2026-12-01', days: 1 }, async () => [
    { ...row, user: { displayName: 'Owner' } },
  ]);
  expect(result.timezone).toBe('America/New_York');
  expect(result.items[0]?.from).toBe('2026-12-01T14:00:00.000Z');
});
it('retains a zero-duration calendar event at the beginning of a requested day', async () => {
  vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  const row = await connection();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () =>
      Response.json({
        items: [
          {
            ...event,
            start: { dateTime: '2026-11-30T22:00:00Z' },
            end: { dateTime: '2026-11-30T22:00:00Z' },
          },
        ],
      }),
    ),
  );
  const result = await mergedAgenda(userId, { date: '2026-12-01', days: 1 }, async () => [
    { ...row, user: { displayName: 'Owner' } },
  ]);
  expect(result.items).toHaveLength(1);
});

it('keeps normalized ICS content on a conditional 304 and masks all four wall privacy levels', async () => {
  const row = await connection('ics');
  const prior = {
    events: [
      {
        ...googleSourceEvent(event, 'UTC')!,
        description: 'Private description',
        location: 'Private address',
        url: 'https://calendar.example.private/',
      },
    ],
    truncated: false,
  };
  const secret = sealIntegration(
    { type: 'ics', url: 'https://calendar.example.org/secret.ics' },
    credentialScope(row),
  );
  const state = {
    from: from.toISOString(),
    to: to.toISOString(),
    etag: '"calendar-v1"',
    lastModified: 'Tue, 01 Dec 2026 09:00:00 GMT',
  };
  const network = vi.fn<typeof fetch>(async (_input, options) => {
    const headers = new Headers(options?.headers);
    expect(headers.get('if-none-match')).toBe(state.etag);
    expect(headers.get('if-modified-since')).toBe(state.lastModified);
    return new Response(null, { status: 304 });
  });
  vi.stubGlobal('fetch', network);
  const result = await collectCalendarProjection(
    {
      ...row,
      secret,
      syncState: sealIntegration(state, credentialScope(row) + ':sync'),
    },
    from,
    to,
    'UTC',
    prior,
  );
  expect(result).toMatchObject({ ...prior, unchanged: true });
  expect(network).toHaveBeenCalledTimes(1);
  const first = result.events[0]!;
  expect(wallEvent(first, 'full', 'et')).toEqual(first);
  expect(wallEvent(first, 'title_only', 'et')).toMatchObject({
    title: 'Koosolek',
    location: null,
    description: null,
    url: null,
  });
  expect(wallEvent(first, 'busy_only', 'en')).toMatchObject({
    title: 'Busy',
    location: null,
    description: null,
    url: null,
  });
  expect(wallEvent(first, 'hidden', 'et')).toBeNull();
});

it('drops an invalid Google cursor and refreshes the projection without it', async () => {
  const row = await connection();
  const cursor = { from: from.toISOString(), to: to.toISOString(), syncToken: 'expired-sync' };
  const urls: URL[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input));
      urls.push(url);
      return urls.length === 1
        ? new Response(null, { status: 410 })
        : Response.json({ items: [event], nextSyncToken: 'new-sync' });
    }),
  );
  const result = await collectCalendarProjection(
    {
      ...row,
      syncState: sealIntegration(cursor, credentialScope(row) + ':sync'),
    },
    from,
    to,
    'UTC',
    { events: [], truncated: false },
  );
  expect(urls[0]?.searchParams.get('syncToken')).toBe('expired-sync');
  expect(urls[1]?.searchParams.has('syncToken')).toBe(false);
  expect(urls[1]?.searchParams.get('timeMin')).toBe(from.toISOString());
  expect(result.events).toHaveLength(1);
  expect(result.state.syncToken).toBe('new-sync');
});

it('marks a revoked Google grant for reconnection and records one private notification', async () => {
  const row = await connection('google', true);
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => Response.json({ error: 'invalid_grant' }, { status: 400 })),
  );
  const now = new Date();
  const tomorrow = new Date(+now + 3600000);
  const result = await calendarSnapshot(row, now, tomorrow, 'Europe/Tallinn', { force: true });
  expect(result).toMatchObject({ data: null, stale: true });
  expect(await db.calendarConnection.findUnique({ where: { id: row.id } })).toMatchObject({
    needsReconnect: true,
    connected: false,
    lastError: 'CALENDAR_AUTH_REQUIRED',
  });
  expect(
    await db.notification.count({
      where: { userId, id: { startsWith: 'calendar-failure-' + row.id } },
    }),
  ).toBe(1);
});
