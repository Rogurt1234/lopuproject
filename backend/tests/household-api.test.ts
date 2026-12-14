import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { DateTime } from 'luxon';
import { randomUUID, createHash } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import * as delivery from '../src/services/delivery.js';
import { deliverHouseholdInvites } from '../src/services/households/invites.js';
import { evaluateReminders } from '../src/services/households/reminders.js';
import { openIntegration } from '../src/services/integration-crypto.js';
import { householdRetention } from '../src/jobs/households.js';
import { agendaSchema } from '../src/api/calendar-types.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  member = request.agent(app).set('Origin', 'http://localhost:5173'),
  stranger = request.agent(app).set('Origin', 'http://localhost:5173');
const previous = {
  MOCK_MODE: config.MOCK_MODE,
  INTEGRATIONS_KEY: config.INTEGRATIONS_KEY,
  SMTP_HOST: config.SMTP_HOST,
  SMTP_FROM: config.SMTP_FROM,
  GOOGLE_CALENDAR_CLIENT_ID: config.GOOGLE_CALENDAR_CLIENT_ID,
  GOOGLE_CALENDAR_CLIENT_SECRET: config.GOOGLE_CALENDAR_CLIENT_SECRET,
  OUTLOOK_CLIENT_ID: config.OUTLOOK_CLIENT_ID,
  OUTLOOK_CLIENT_SECRET: config.OUTLOOK_CLIENT_SECRET,
  CALENDAR_WRITES_ENABLED: config.CALENDAR_WRITES_ENABLED,
};
let ownerId = '',
  memberId = '',
  strangerId = '',
  groupId = '',
  listId = '',
  itemId = '',
  noteId = '',
  reminderId = '',
  calendarId = '',
  icsId = '',
  deviceId = '',
  deviceToken = '',
  providerDown = false,
  omitScopes = false;
const now = DateTime.now().setZone('Europe/Tallinn'),
  date = now.toISODate()!,
  start = now.startOf('day').set({ hour: 16 }),
  end = start.plus({ hours: 1 }),
  event = {
    id: 'google-event',
    iCalUID: 'family-common',
    summary: 'Kohtumine',
    description: '<b>Pere</b>',
    start: { dateTime: start.toUTC().toISO() },
    end: { dateTime: end.toUTC().toISO() },
    htmlLink: 'https://calendar.google.com/',
  };
const fetcher = vi.fn<typeof fetch>(async (input, init) => {
  const url = new URL(String(input));
  if (providerDown) throw new Error('test outage');
  if (url.hostname === 'calendar.example.org')
    return new Response(
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:ics-unique\r\nDTSTART:' +
        start.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'") +
        '\r\nDTEND:' +
        end.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'") +
        '\r\nSUMMARY:Isiklik kohtumine\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n',
    );
  if (url.pathname.endsWith('/token'))
    return Response.json({
      access_token: 'test-provider-access',
      refresh_token: 'test-provider-refresh',
      expires_in: 3600,
      scope: omitScopes
        ? undefined
        : config.CALENDAR_WRITES_ENABLED
          ? 'https://www.googleapis.com/auth/calendar.events'
          : 'https://www.googleapis.com/auth/calendar.events.readonly',
    });
  if (url.hostname === 'www.googleapis.com') {
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-provider-access');
    if (init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as typeof event & { summary: string };
      return Response.json({ ...event, ...body, iCalUID: 'created-event' });
    }
    return Response.json({ items: [event] });
  }
  if (url.hostname === 'graph.microsoft.com')
    return Response.json({
      value: [
        {
          id: 'outlook-event',
          iCalUId: 'family-common',
          subject: 'Kohtumine',
          start: { dateTime: start.toUTC().toISO({ includeOffset: false }), timeZone: 'UTC' },
          end: { dateTime: end.toUTC().toISO({ includeOffset: false }), timeZone: 'UTC' },
        },
      ],
    });
  throw new Error('Unexpected deterministic calendar endpoint');
});
const screen = (method: 'get' | 'post', suffix: string, body?: object) =>
  request(app)
    [method]('/api/v1/devices/' + deviceId + suffix)
    .set('Authorization', 'Bearer ' + deviceToken)
    .send(body);
const path = (suffix = '') => '/api/v1/households/' + groupId + suffix;
beforeAll(async () => {
  Object.assign(config, {
    MOCK_MODE: false,
    INTEGRATIONS_KEY: Buffer.alloc(32, 9).toString('base64'),
    SMTP_HOST: 'smtp.example.org',
    SMTP_FROM: 'hommik@example.org',
    GOOGLE_CALENDAR_CLIENT_ID: 'test-google-id',
    GOOGLE_CALENDAR_CLIENT_SECRET: 'test-google-secret',
    GOOGLE_CALENDAR_PUBLISHED: true,
    OUTLOOK_CLIENT_ID: 'test-outlook-id',
    OUTLOOK_CLIENT_SECRET: 'test-outlook-secret',
    CALENDAR_WRITES_ENABLED: false,
  });
  vi.spyOn(delivery, 'sendEmail').mockResolvedValue(true);
  vi.stubGlobal('fetch', fetcher);
  await seed();
  for (const [client, email, name, assign] of [
    [owner, 'family-owner@hommik.test', 'Mari', (id: string) => (ownerId = id)],
    [member, 'family-member@hommik.test', 'Jüri', (id: string) => (memberId = id)],
    [stranger, 'family-stranger@hommik.test', 'Other', (id: string) => (strangerId = id)],
  ] as const) {
    const r = await client
      .post('/api/v1/auth/register')
      .send({ email, displayName: name, password: 'Family-Long!Password_29' })
      .expect(201);
    assign(String(r.body.user.id));
    await db.user.update({ where: { id: String(r.body.user.id) }, data: { emailVerified: true } });
  }
  const r = await request(app)
    .post('/api/v1/devices/register')
    .set('Origin', 'http://localhost:5173')
    .send({ hardwareSerial: 'family-tests-display-001' })
    .expect(201);
  deviceId = String(r.body.deviceId);
  deviceToken = String(r.body.deviceToken);
  const pair = await request(app)
    .post('/api/v1/devices/pairing-code')
    .set('Authorization', 'Bearer ' + deviceToken)
    .send({})
    .expect(200);
  await owner.post('/api/v1/devices/pair').send({ code: pair.body.code }).expect(200);
});
afterAll(async () => {
  Object.assign(config, previous);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await db.user.deleteMany({ where: { id: { in: [ownerId, memberId, strangerId] } } });
  await db.$disconnect();
});
it('creates a shared space and isolates it from unrelated users and device credentials', async () => {
  const r = await owner.post('/api/v1/me/households').send({ name: 'Pere' }).expect(201);
  groupId = String(r.body.household.id);
  expect(
    (await owner.get('/api/v1/me/households').expect(200)).body.households.some(
      (h: { id: string }) => h.id === groupId,
    ),
  ).toBe(true);
  await owner.patch(path()).send({ name: 'Meie kodu' }).expect(200);
  await stranger.get(path()).expect(404);
  await stranger.get(path('/space')).expect(404);
  await screen('get', '/household')
    .expect(200)
    .expect((r) => expect(r.body.household).toBeNull());
  await member
    .put(path('/devices/' + deviceId))
    .send({})
    .expect(404);
  await owner
    .put(path('/devices/' + deviceId))
    .send({})
    .expect(200);
  await screen('get', '/household')
    .expect(200)
    .expect((r) => expect(r.body.household.id).toBe(groupId));
  await request(app)
    .get('/api/v1/me/households')
    .set('Authorization', 'Bearer ' + deviceToken)
    .expect(403);
});
it('delivers encrypted single-use, email-bound invites and keeps member privileges separate', async () => {
  const r = await owner
      .post(path('/invites'))
      .send({ email: 'family-member@hommik.test' })
      .expect(202),
    id = String(r.body.invite.id),
    row = await db.householdInvite.findUniqueOrThrow({ where: { id } }),
    { token } = openIntegration(row.deliverySecret, 'household-invite:' + id) as { token: string };
  expect(JSON.stringify(r.body)).not.toContain(token);
  expect(row.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
  await stranger.post('/api/v1/me/household-invites/accept').send({ token }).expect(404);
  await deliverHouseholdInvites();
  expect((await db.householdInvite.findUniqueOrThrow({ where: { id } })).deliverySecret).toBe('');
  await member.post('/api/v1/me/household-invites/accept').send({ token }).expect(200);
  await member.post('/api/v1/me/household-invites/accept').send({ token }).expect(409);
  await member.get(path('/invites')).expect(403);
  await member.patch(path()).send({ name: 'Denied' }).expect(403);
  const pending = await owner
    .post(path('/invites'))
    .send({ email: 'next@hommik.test' })
    .expect(202);
  await owner.get(path('/invites')).expect(200);
  await owner.delete(path('/invites/' + String(pending.body.invite.id))).expect(204);
  const failed = await owner
      .post(path('/invites'))
      .send({ email: 'failed@hommik.test' })
      .expect(202),
    failedId = String(failed.body.invite.id);
  vi.mocked(delivery.sendEmail).mockResolvedValueOnce(false);
  await deliverHouseholdInvites();
  expect((await db.householdInvite.findUniqueOrThrow({ where: { id: failedId } })).lastError).toBe(
    'EMAIL_DELIVERY_FAILED',
  );
  await db.householdInvite.update({ where: { id: failedId }, data: { attempts: 5 } });
  expect(
    (await owner.get(path('/invites')).expect(200)).body.invites.find(
      (v: { id: string }) => v.id === failedId,
    ).delivery,
  ).toBe('failed');
  for (const email of ['fourth@hommik.test', 'fifth@hommik.test'])
    await owner.post(path('/invites')).send({ email }).expect(202);
  await owner.post(path('/invites')).send({ email: 'sixth@hommik.test' }).expect(429);
  const profile = await member.get(path()).expect(200);
  expect(profile.body.members).toHaveLength(2);
  expect(JSON.stringify(profile.body)).not.toContain('family-owner@');
});
it('edits shared lists, items and notes with version conflicts and constrained display actions', async () => {
  listId = String(
    (await owner.post(path('/lists')).send({ name: 'Ostud', kind: 'shopping' }).expect(201)).body
      .list.id,
  );
  await member
    .patch(path('/lists/' + listId))
    .send({ name: 'Poe nimekiri', version: 1 })
    .expect(200);
  itemId = String(
    (
      await member
        .post(path('/lists/' + listId + '/items'))
        .send({ text: 'Piim', quantity: '2 l' })
        .expect(201)
    ).body.item.id,
  );
  await owner
    .patch(path('/lists/' + listId + '/items/' + itemId))
    .send({ version: 1, done: true })
    .expect(200);
  await member
    .patch(path('/lists/' + listId + '/items/' + itemId))
    .send({ version: 1, text: 'stale overwrite' })
    .expect(409);
  await screen('post', '/household/actions', {
    kind: 'item.update',
    listId,
    itemId,
    version: 2,
    done: false,
  })
    .expect(200)
    .expect((r) => expect(r.body.version).toBe(3));
  await screen('post', '/household/actions', {
    kind: 'invite.create',
    email: 'bad@example.org',
  }).expect(400);
  noteId = String(
    (await owner.post(path('/notes')).send({ text: 'Koer õue', pinned: true }).expect(201)).body
      .note.id,
  );
  await member
    .patch(path('/notes/' + noteId))
    .send({ version: 1, text: 'Koer sai õue' })
    .expect(200);
  const changed = await screen('post', '/household/actions', {
    kind: 'note.update',
    noteId,
    version: 2,
    pinned: false,
  }).expect(200);
  expect(changed.body.version).toBe(3);
  await owner.get(path('/space')).expect(200);
  const screenItem = await screen('post', '/household/actions', {
    kind: 'item.create',
    listId,
    text: 'Leib',
  }).expect(200);
  await screen('post', '/household/actions', {
    kind: 'item.delete',
    listId,
    itemId: screenItem.body.id,
  }).expect(200);
  const screenNote = await screen('post', '/household/actions', {
    kind: 'note.create',
    text: 'Akna märkus',
  }).expect(200);
  await screen('post', '/household/actions', {
    kind: 'note.delete',
    noteId: screenNote.body.id,
  }).expect(200);
  await owner
    .patch(path('/lists/' + listId))
    .send({ name: 'Bad version', version: 2147483648 })
    .expect(400);
});
it('evaluates repeated reminders once, catches up late occurrences, and separates notice/inbox reads', async () => {
  const schedule = {
    startDate: date,
    time: '08:00',
    timezone: 'Europe/Tallinn',
    repeat: 'daily',
    weekdays: [],
    monthDay: null,
  };
  reminderId = String(
    (await owner.post(path('/reminders')).send({ title: 'Lilled', schedule }).expect(201)).body
      .reminder.id,
  );
  await member
    .patch(path('/reminders/' + reminderId))
    .send({ version: 1, title: 'Kasta lilli' })
    .expect(200);
  const at = new Date(Date.now() - 120000);
  await db.householdReminder.update({ where: { id: reminderId }, data: { nextAt: at } });
  await Promise.all([evaluateReminders(), evaluateReminders()]);
  const notices = await db.householdNotice.findMany({ where: { reminderId } });
  expect(notices).toHaveLength(1);
  expect(notices[0]!.late).toBe(true);
  const notifications = await db.notification.findMany({
    where: { householdNoticeId: notices[0]!.id },
  });
  expect(notifications).toHaveLength(2);
  await owner
    .post(path('/notices/' + notices[0]!.id + '/read'))
    .send({})
    .expect(204);
  expect(
    (await db.notification.findUniqueOrThrow({ where: { id: notifications[0]!.id } })).readAt,
  ).toBeNull();
  await screen('post', '/household/actions', {
    kind: 'notice.read',
    noticeId: notices[0]!.id,
  }).expect(200);
  expect(
    (await member.get('/api/v1/me/notifications').expect(200)).body.notifications.some(
      (n: { type: string }) => n.type === 'reminder',
    ),
  ).toBe(true);
});
it('keeps ICS subscriptions private, protects URLs, and only shares calendars by opt-in', async () => {
  await owner
    .post('/api/v1/me/calendars/ics')
    .send({ name: 'Unsafe', url: 'https://127.0.0.1/private.ics', color: '#123456' })
    .expect(400);
  const r = await owner
    .post('/api/v1/me/calendars/ics')
    .send({
      name: 'Privaatne',
      url: 'webcal://calendar.example.org/private-token.ics',
      color: '#10B981',
    })
    .expect(201);
  icsId = String(r.body.connection.id);
  expect(r.body.connection.connected).toBe(true);
  expect(JSON.stringify(r.body)).not.toContain('private-token');
  expect((await screen('get', '/agenda?date=' + date).expect(200)).body.calendars).toHaveLength(0);
  expect(
    (await member.get('/api/v1/me/agenda?date=' + date).expect(200)).body.calendars,
  ).toHaveLength(0);
  await owner
    .patch('/api/v1/me/calendars/connections/' + icsId)
    .send({ householdId: groupId })
    .expect(200);
  expect((await member.get('/api/v1/me/agenda?date=' + date).expect(200)).body.items).toHaveLength(
    1,
  );
  expect((await screen('get', '/agenda?date=' + date).expect(200)).body.items).toHaveLength(1);
  await member.delete('/api/v1/me/calendars/connections/' + icsId).expect(404);
  await owner.get('/api/v1/me/agenda?date=2026-02-30').expect(400);
});
it('manages a calendar by its new path and enforces busy and hidden wall privacy', async () => {
  const result = await owner
    .post('/api/v1/me/calendars')
    .send({
      source: 'ics',
      name: 'Telefonis',
      color: '#113355',
      url: 'https://calendar.example.org/personal-secret.ics',
      wallPrivacy: 'busy_only',
    })
    .expect(201);
  expect(result.body.kind).toBe('connected');
  const id = String(result.body.connection.id);
  const url = '/api/v1/me/calendars/' + id;
  expect(result.body.connection.sourceHint).toBe('calendar.example.org · ….ics');
  expect(JSON.stringify(result.body)).not.toContain('personal-secret');
  await member.get(url).expect(404);
  await owner.get(url).expect(200);
  const displayed = await screen('get', '/agenda?date=' + date).expect(200);
  const busy = displayed.body.items.find((item: { calendarIds: string[] }) =>
    item.calendarIds.includes(id),
  );
  expect(busy).toMatchObject({ title: 'Hõivatud', description: null, location: null, url: null });
  const test = await owner
    .post(url + '/test')
    .send({})
    .expect(200);
  expect(test.body.available).toBe(true);
  expect(test.body.items.length).toBeLessThanOrEqual(5);
  expect(await db.calendarEvent.count({ where: { connectionId: id } })).toBeGreaterThan(0);
  await owner.patch(url).send({ wallPrivacy: 'hidden' }).expect(200);
  const hidden = await screen('get', '/agenda?date=' + date).expect(200);
  expect(hidden.body.calendars.some((calendar: { id: string }) => calendar.id === id)).toBe(false);
  await owner.delete(url).expect(204);
  expect(await db.calendarEvent.count({ where: { connectionId: id } })).toBe(0);
});
it('uses session-bound PKCE, rejects OAuth replay, merges sources, and gates event creation', async () => {
  const first = await owner
      .post('/api/v1/me/calendars/oauth/google/start')
      .send({ name: 'Google', color: '#3B82F6', householdId: groupId })
      .expect(200),
    url = new URL(String(first.body.authorizationUrl)),
    state = url.searchParams.get('state')!;
  expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  expect(url.searchParams.get('scope')).toContain('readonly');
  await stranger
    .post('/api/v1/me/calendars/oauth/google/complete')
    .send({ code: 'test-code', state })
    .expect(409);
  const result = await owner
    .post('/api/v1/me/calendars/oauth/google/complete')
    .send({ code: 'test-code', state })
    .expect(200);
  calendarId = String(result.body.connection.id);
  await owner
    .post('/api/v1/me/calendars/oauth/google/complete')
    .send({ code: 'test-code', state })
    .expect(409);
  const ms = await owner
      .post('/api/v1/me/calendars/oauth/outlook/start')
      .send({ name: 'Outlook', color: '#223344', householdId: groupId })
      .expect(200),
    msState = new URL(String(ms.body.authorizationUrl)).searchParams.get('state')!;
  await owner
    .post('/api/v1/me/calendars/oauth/outlook/complete')
    .send({ code: 'test-outlook', state: msState })
    .expect(200);
  const agenda = agendaSchema.parse(
    (await member.get('/api/v1/me/agenda?date=' + date + '&days=7').expect(200)).body,
  );
  expect(agenda.items.find((e) => e.title === 'Kohtumine')?.calendarIds).toHaveLength(2);
  const input = {
    requestId: randomUUID(),
    title: 'Uus kohtumine',
    from: start.toUTC().toISO(),
    to: end.toUTC().toISO(),
  };
  await owner
    .post('/api/v1/me/calendars/connections/' + calendarId + '/events')
    .send(input)
    .expect(503);
  config.CALENDAR_WRITES_ENABLED = true;
  await owner
    .post('/api/v1/me/calendars/connections/' + calendarId + '/events')
    .send(input)
    .expect(403);
  await db.calendarConnection.update({ where: { id: calendarId }, data: { canCreate: true } });
  const created = await owner
      .post('/api/v1/me/calendars/connections/' + calendarId + '/events')
      .send(input)
      .expect(201),
    repeat = await owner
      .post('/api/v1/me/calendars/connections/' + calendarId + '/events')
      .send(input)
      .expect(201);
  expect(created.body.event.id).toBe(repeat.body.event.id);
  await owner
    .post('/api/v1/me/calendars/connections/' + calendarId + '/events')
    .send({ ...input, title: 'Changed input' })
    .expect(409);
  config.CALENDAR_WRITES_ENABLED = false;
  await owner.get('/api/v1/me/calendars/connections').expect(200);
});
it('does not silently upgrade an OAuth consent if the write flag changes during authorization', async () => {
  const started = await owner
      .post('/api/v1/me/calendars/oauth/google/start')
      .send({ name: 'Read-only consent', color: '#556677' })
      .expect(200),
    state = new URL(String(started.body.authorizationUrl)).searchParams.get('state')!;
  config.CALENDAR_WRITES_ENABLED = true;
  omitScopes = true;
  try {
    const result = await owner
      .post('/api/v1/me/calendars/oauth/google/complete')
      .send({ code: 'test-code', state })
      .expect(200);
    expect(result.body.connection.canCreate).toBe(false);
  } finally {
    config.CALENDAR_WRITES_ENABLED = false;
    omitScopes = false;
  }
});
it('skips expired one-time reminders and catches up recurring reminders only within the last day', async () => {
  const schedule = {
      startDate: '2026-01-01',
      time: '00:00',
      timezone: 'Europe/Tallinn',
      repeat: 'once',
      weekdays: [],
      monthDay: null,
    },
    once = await owner.post(path('/reminders')).send({ title: 'Past once', schedule }).expect(201),
    onceId = String(once.body.reminder.id);
  await db.householdReminder.update({
    where: { id: onceId },
    data: { nextAt: new Date('2026-01-01T00:00:00Z') },
  });
  const daily = await owner
      .post(path('/reminders'))
      .send({ title: 'Missed daily', schedule: { ...schedule, repeat: 'daily' } })
      .expect(201),
    dailyId = String(daily.body.reminder.id);
  await db.householdReminder.update({
    where: { id: dailyId },
    data: { nextAt: new Date(Date.now() - 3 * 86400000) },
  });
  await evaluateReminders();
  expect(await db.householdReminder.findUniqueOrThrow({ where: { id: onceId } })).toMatchObject({
    enabled: false,
    nextAt: null,
    lastError: 'MISSED_WHILE_OFFLINE',
  });
  expect(await db.householdNotice.count({ where: { reminderId: onceId } })).toBe(0);
  expect(await db.householdNotice.count({ where: { reminderId: dailyId } })).toBe(1);
  expect((await db.householdReminder.findUniqueOrThrow({ where: { id: dailyId } })).lastError).toBe(
    'MISSED_WHILE_OFFLINE',
  );
});
it('returns stale real agenda data on failure with explicit connection health', async () => {
  providerDown = true;
  await db.calendarSnapshot.updateMany({ data: { expiresAt: new Date(0) } });
  const response = await owner.get('/api/v1/me/agenda?date=' + date).expect(200);
  expect(response.body.stale).toBe(true);
  expect(response.body.items.length).toBeGreaterThan(0);
  expect(response.body.unavailableConnectionIds).toContain(icsId);
  const connections = await owner.get('/api/v1/me/calendars/connections').expect(200);
  expect(connections.body.connections.every((c: { connected: boolean }) => !c.connected)).toBe(
    true,
  );
  providerDown = false;
});
it('stores encrypted manual parcel bookmarks, scopes deletion, and revokes shared device access', async () => {
  const carriers = await viewerRequest(app).get('/api/v1/parcels/carriers').expect(200);
  expect(
    carriers.body.carriers.every((c: { automaticTracking: boolean }) => !c.automaticTracking),
  ).toBe(true);
  const saved = await owner
      .post('/api/v1/me/parcels')
      .send({
        carrier: 'omniva',
        label: 'Tellimus',
        trackingCode: 'EE123456789',
        householdId: groupId,
      })
      .expect(201),
    id = String(saved.body.parcel.id),
    row = await db.parcelBookmark.findUniqueOrThrow({ where: { id } });
  expect(row.secret).not.toContain('EE123456789');
  expect((await member.get('/api/v1/me/parcels').expect(200)).body.items).toHaveLength(1);
  await member.delete('/api/v1/me/parcels/' + id).expect(404);
  await owner.delete('/api/v1/me').send({ password: 'Family-Long!Password_29' }).expect(409);
  await owner.delete(path('/devices/' + deviceId)).expect(204);
  expect((await screen('get', '/agenda?date=' + date).expect(200)).body.items).toHaveLength(0);
  await owner
    .put(path('/devices/' + deviceId))
    .send({})
    .expect(200);
  await owner.delete('/api/v1/me/parcels/' + id).expect(204);
});
it('transfers ownership, removes membership and content, then cascades deletion', async () => {
  await owner.post(path('/transfer')).send({ userId: memberId }).expect(200);
  await owner.delete(path()).expect(403);
  await member.delete(path('/members/' + ownerId)).expect(204);
  await owner.get(path('/space')).expect(404);
  const space = await screen('get', '/household').expect(200);
  expect(space.body.household).toBeNull();
  expect(
    (await owner.get('/api/v1/me/calendars/connections').expect(200)).body.connections.every(
      (c: { householdId: string | null }) => c.householdId === null,
    ),
  ).toBe(true);
  await member.delete(path('/lists/' + listId + '/items/' + itemId)).expect(204);
  await member.delete(path('/lists/' + listId)).expect(204);
  await member.delete(path('/notes/' + noteId)).expect(204);
  await member.delete(path('/reminders/' + reminderId)).expect(204);
  await owner.delete('/api/v1/me/calendars/connections/' + icsId).expect(204);
  await member.delete(path()).expect(204);
  await householdRetention();
  expect(await db.household.findUnique({ where: { id: groupId } })).toBeNull();
  expect(
    await db.notification.count({ where: { householdNotice: { householdId: groupId } } }),
  ).toBe(0);
});
