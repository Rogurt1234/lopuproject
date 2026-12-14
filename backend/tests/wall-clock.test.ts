import { DateTime } from 'luxon';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.js';
import { civilClock, clockCorrection, timeAt } from '../src/lib/wall-clock.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { secretToken, tokenHash } from '../src/services/account-security.js';

test('Tallinn reports the exact March and October DST boundaries', () => {
  const spring = Date.parse('2026-03-29T01:00:00.000Z');
  const autumn = Date.parse('2026-10-25T01:00:00.000Z');
  expect(timeAt(spring - 1)).toMatchObject({
    utcOffsetMinutes: 120,
    isDst: false,
    nextDstChange: new Date(spring).toISOString(),
  });
  expect(timeAt(spring)).toMatchObject({
    utcOffsetMinutes: 180,
    isDst: true,
    nextDstChange: new Date(autumn).toISOString(),
  });
  expect(timeAt(autumn - 1)).toMatchObject({ utcOffsetMinutes: 180, isDst: true });
  expect(timeAt(autumn)).toMatchObject({ utcOffsetMinutes: 120, isDst: false });
  expect(timeAt(autumn, 'UTC').nextDstChange).toBeNull();
});

test('ISO week year changes at the first Monday and offsets correct in both directions', () => {
  const estonian = (date: string) => civilClock(DateTime.fromISO(date, { zone: 'Europe/Tallinn' }));
  expect(estonian('2027-01-01')).toMatchObject({ isoWeek: 53, isoWeekYear: 2026 });
  expect(estonian('2027-01-04')).toMatchObject({ isoWeek: 1, isoWeekYear: 2027 });
  expect(clockCorrection(30000)).toBeNull();
  expect(clockCorrection(-30001)).toBe(30001);
  expect(clockCorrection(60000)).toBe(-60000);
});

test('the public synchronization probe uses real epoch milliseconds and rejects an unknown timezone', async () => {
  const app = createApp();
  const before = Date.now();
  const result = await request(app).get('/api/v1/time?timezone=Europe%2FTallinn').expect(200);
  expect(result.body.timezone).toBe('Europe/Tallinn');
  expect(result.body.unixMs).toBeGreaterThanOrEqual(before);
  expect(Date.parse(result.body.serverTime)).toBe(result.body.unixMs);
  expect(result.headers['cache-control']).toBe('no-store');
  await request(app).get('/api/v1/time?timezone=Not%2FAZone').expect(400);
  const canonical = await request(app)
    .get('/api/v1/time')
    .set('Accept', 'application/vnd.hommik.v2+json')
    .expect(200);
  expect(canonical.body.data.timezone).toBe('Europe/Tallinn');
});

test('clock settings require a session and permit 12-hour time only in English', async () => {
  const app = createApp();
  await request(app).get('/api/v1/me/clock-settings').expect(401);
  const user = await db.user.create({
    data: {
      displayName: 'Mari',
      email: 'clock-user@hommik.example',
      passwordHash: 'isolated-test-account',
    },
  });
  const token = secretToken();
  await db.session.create({
    data: { id: tokenHash(token), userId: user.id, expiresAt: new Date(Date.now() + 600000) },
  });
  const pathname = '/api/v1/me/clock-settings';
  const cookie = 'hommik_session=' + token;
  const edit = (body: object) =>
    request(app).put(pathname).set('Cookie', cookie).set('Origin', config.VITE_ORIGIN).send(body);
  const initial = await request(app).get(pathname).set('Cookie', cookie).expect(200);
  expect(initial.body).toMatchObject({ style: 'splitflap', hourFormat: '24h', showSeconds: false });
  await edit({ hourFormat: '12h' }).expect(400);
  await db.city.createMany({
    data: [{ id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 }],
    skipDuplicates: true,
  });
  await db.preferences.create({
    data: {
      userId: user.id,
      cityId: 'tallinn',
      language: 'en',
      sources: [],
      topics: [],
      watchlist: [],
      layout: [],
    },
  });
  await edit({ secondaryTimezones: ['UTC', 'Europe/Tallinn', 'Europe/London'] }).expect(400);
  const saved = await edit({
    style: 'digital',
    hourFormat: '12h',
    secondaryTimezones: ['UTC', 'Europe/London'],
  }).expect(200);
  expect((await request(app).get(pathname).set('Cookie', cookie).expect(200)).body).toEqual(
    saved.body,
  );
});
