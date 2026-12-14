import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { secretToken, tokenHash } from '../src/services/account-security.js';
import { remoteRetention } from '../src/services/remote-notices.js';
import * as upstream from '../src/lib/public-url.js';
import * as delivery from '../src/services/delivery.js';

const app = createApp();
const prefs = { key: config.INTEGRATIONS_KEY, host: config.SMTP_HOST, from: config.SMTP_FROM };
const api = '/api/v1';
beforeAll(async () => {
  await db.city.createMany({
    data: [
      { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
      { id: 'tartu', name: 'Tartu', lat: 58.378, lon: 26.729 },
    ],
    skipDuplicates: true,
  });
  await db.transportStop.createMany({
    data: [
      { id: '16301', name: 'Kesklinn', lat: 58.378, lon: 26.729 },
      { id: '16302', name: 'Jaam', lat: 58.372, lon: 26.712 },
    ],
    skipDuplicates: true,
  });
});
afterEach(() => {
  config.SMTP_HOST = prefs.host;
  config.SMTP_FROM = prefs.from;
  config.INTEGRATIONS_KEY = prefs.key;
  vi.restoreAllMocks();
});

test('a standalone draft protects its address, records the funnel and transfers ordered filters once', async () => {
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 21).toString('base64');
  const { body: draft } = await request(app)
    .post(api + '/onboarding/drafts')
    .send({})
    .expect(201);
  const path = api + '/onboarding/drafts/' + draft.draftId;
  await request(app)
    .get(path + '/preview?layout=portrait')
    .expect(404);
  const step = (body: object) =>
    request(app)
      .put(path + '/steps/location')
      .set('X-Hommik-Draft-Token', draft.draftToken)
      .send(body);
  await step({ action: 'started' }).expect(200);
  const data = { cityId: 'tartu', homeAddress: 'Raekoja plats 1, Tartu' };
  await step({ action: 'completed', data }).expect(400);
  await step({ action: 'completed', data: { ...data, addressStorageConsent: true } }).expect(200);
  const row = await db.onboardingDraft.findUniqueOrThrow({ where: { id: draft.draftId } });
  expect(JSON.stringify(row)).not.toContain(data.homeAddress);
  expect(JSON.stringify(row)).not.toContain(draft.draftToken);
  expect(row.addressSecret).toMatch(/^v1\./);
  const favourites = [
    { stopId: '16302', lineId: 'national-gtfs:7', direction: 1 },
    { stopId: '16301' },
  ];
  await request(app)
    .put(path + '/transport/favourites')
    .set('X-Hommik-Draft-Token', draft.draftToken)
    .send({ favourites })
    .expect(200);
  expect(
    (
      await request(app)
        .get(path + '/transport/favourites')
        .set('X-Hommik-Draft-Token', draft.draftToken)
        .expect(200)
    ).body.favourites,
  ).toEqual(favourites);
  const create = await request(app)
    .post(api + '/auth/register')
    .send({
      email: 'draft-standalone@example.net',
      password: 'viis-lumetuisku-2026!',
      displayName: 'Mari',
      draftToken: draft.draftToken,
    })
    .expect(201);
  expect(create.body.user.onboardingStatus).toBe('completed');
  expect(create.body.user).toMatchObject({
    emailVerified: false,
    emailVerificationRequired: false,
  });
  expect(create.body.redirectTo).toBe('/');
  expect(await db.onboardingDraft.findUnique({ where: { id: draft.draftId } })).toBeNull();
  const favourite = await db.favoriteStop.findUniqueOrThrow({
    where: { userId_stopId: { userId: create.body.user.id, stopId: '16302' } },
  });
  expect(favourite).toMatchObject({ lineIds: ['national-gtfs:7'], directionIds: ['1'] });
  expect(await db.onboardingFunnel.findUnique({ where: { step: 'location' } })).toMatchObject({
    started: 1,
    completed: 1,
    skipped: 0,
  });
  const old = await request(app)
    .post(api + '/onboarding/drafts')
    .send({})
    .expect(201);
  await db.onboardingDraft.update({
    where: { id: old.body.draftId },
    data: { expiresAt: new Date(0), addressSecret: row.addressSecret },
  });
  await remoteRetention();
  expect(await db.onboardingDraft.findUnique({ where: { id: old.body.draftId } })).toBeNull();
});

test('a linked draft masks the calendar on its own wall and rotates credentials only after verification', async () => {
  config.SMTP_HOST = 'smtp.example.test';
  config.SMTP_FROM = 'hommik@example.test';
  vi.spyOn(delivery, 'sendEmail').mockResolvedValue(undefined);
  const icsTime = (time: number) => new Date(time).toISOString().replaceAll(/[-:]|\.\d{3}/g, '');
  const now = Date.now();
  vi.spyOn(upstream, 'publicFetch').mockResolvedValue(
    new Response(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        'UID:draft-calendar-test',
        'DTSTAMP:' + icsTime(now),
        'DTSTART:' + icsTime(now + 3_600_000),
        'DTEND:' + icsTime(now + 7_200_000),
        'SUMMARY:Kohtumine',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
      { headers: { 'Content-Type': 'text/calendar' } },
    ),
  );
  const register = (hardwareSerial: string) =>
    request(app)
      .post(api + '/devices/register')
      .send({ hardwareSerial })
      .expect(201);
  const { body: device } = await register('registration-linked-2026');
  const { body: another } = await register('registration-separate-2026');
  const bearer = 'Bearer ' + device.deviceToken;
  const base = api + '/devices/' + device.deviceId;
  const setup = await request(app)
    .post(base + '/setup-session')
    .set('Authorization', bearer)
    .send({ bootId: randomUUID() })
    .expect(200);
  const phone = await request(app)
    .get(api + '/setup/' + new URL(setup.body.setupUrl).pathname.split('/').at(-1))
    .expect(200);
  const cookie = (phone.headers['set-cookie'] as unknown as string[])[0]!.split(';')[0]!;
  const { body: draft } = await request(app)
    .post(api + '/setup/draft')
    .set('Cookie', cookie)
    .set('Origin', config.VITE_ORIGIN)
    .send({})
    .expect(201);
  const path = api + '/onboarding/drafts/' + draft.draftId;
  const preview = path + '/preview?layout=portrait';
  await request(app)
    .post(path + '/calendars/test')
    .set('X-Hommik-Draft-Token', draft.draftToken)
    .send({
      url: 'https://calendar.example/private/not-for-database.ics',
      name: 'Pere',
      wallPrivacy: 'busy_only',
    })
    .expect(200);
  await request(app)
    .get(preview)
    .set('Authorization', 'Bearer ' + another.deviceToken)
    .expect(404);
  const own = await request(app).get(preview).set('Authorization', bearer).expect(200);
  expect(own.body.agenda[0]).toMatchObject({
    title: 'Hõivatud',
    description: null,
    location: null,
    url: null,
  });
  expect(own.headers['cache-control']).toBe('no-store');
  const personal = await request(app)
    .get(preview)
    .set('X-Hommik-Draft-Token', draft.draftToken)
    .expect(200);
  expect(personal.body.agenda[0].title).toBe('Kohtumine');
  const created = await request(app)
    .post(api + '/auth/register')
    .send({
      email: 'draft-linked@example.net',
      password: 'erinevad-suvepilved-2026!',
      displayName: 'Mari',
      draftToken: draft.draftToken,
    })
    .expect(201);
  expect(created.body.user).toMatchObject({
    emailVerified: false,
    emailVerificationRequired: true,
  });
  const userId = created.body.user.id;
  expect(await db.device.findUnique({ where: { id: device.deviceId } })).toMatchObject({
    ownerId: null,
  });
  expect(await db.calendarConnection.findFirst({ where: { userId } })).toMatchObject({
    wallPrivacy: 'busy_only',
    connected: true,
  });
  const verify = secretToken();
  await db.accountToken.create({
    data: {
      id: tokenHash(verify),
      userId,
      kind: 'verify',
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  await request(app)
    .post(api + '/auth/verify-email')
    .send({ token: verify })
    .expect(200);
  expect(await db.device.findUnique({ where: { id: device.deviceId } })).toMatchObject({
    ownerId: userId,
  });
  const recovery = await request(app)
    .post(base + '/setup-credential')
    .set('Authorization', bearer)
    .send({})
    .expect(200);
  expect(recovery.body.deviceToken).not.toBe(device.deviceToken);
  expect(await db.pendingSetupClaim.findUnique({ where: { userId } })).toBeNull();
});
