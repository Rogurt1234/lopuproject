import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeAll, expect, test } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { secretToken, tokenHash } from '../src/services/account-security.js';

const app = createApp();
beforeAll(async () => {
  await db.city.createMany({
    data: [{ id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 }],
    skipDuplicates: true,
  });
});
const cookiePair = (headers: { [key: string]: unknown }, name: string) => {
  const cookies = headers['set-cookie'] as string[];
  return cookies.find((value) => value.startsWith(name + '='))!.split(';')[0]!;
};

test('phone setup binds one phone, consumes all links, and leaves the old bearer only for recovery', async () => {
  const owner = await db.user.create({
    data: {
      displayName: 'Mari',
      email: 'setup-owner@hommik.example',
      passwordHash: 'isolated-test-account',
      emailVerified: true,
    },
  });
  const session = secretToken();
  await db.session.create({
    data: { id: tokenHash(session), userId: owner.id, expiresAt: new Date(Date.now() + 600000) },
  });
  const account = 'hommik_session=' + session;
  const registered = await request(app)
    .post('/api/v1/devices/register')
    .send({ hardwareSerial: 'managed-test-7a42' })
    .expect(201);
  const { deviceId, deviceToken }: { deviceId: string; deviceToken: string } = registered.body;
  const prefix = '/api/v1/devices/' + deviceId;
  const auth = 'Bearer ' + deviceToken;
  const bootId = randomUUID();
  const issue = (bootId: string) =>
    request(app)
      .post(prefix + '/setup-session')
      .set('Authorization', auth)
      .send({
        bootId,
        model: 'Raspberry Pi 5',
        orientation: 'landscape',
        screenSize: { widthPx: 1920, heightPx: 1080, diagonalInch: null },
      })
      .expect(200);
  const first = await issue(bootId);
  const second = await issue(bootId);
  const path = (setupUrl: string) =>
    '/api/v1/setup/' + new URL(setupUrl).pathname.split('/').at(-1);
  const open = await request(app).get(path(first.body.setupUrl)).expect(200);
  expect(open.body.model).toBe('Raspberry Pi 5');
  expect(open.body.orientation).toBe('landscape');
  expect(open.body.screenSize.widthPx).toBe(1920);
  expect(open.headers['cache-control']).toBe('no-store');
  expect(open.headers['set-cookie']?.[0]).toContain('HttpOnly');
  const phone = cookiePair(open.headers, 'hommik_setup');
  const blocked = await request(app)
    .post('/api/v1/setup/by-code')
    .send({ shortCode: second.body.shortCode })
    .expect(409);
  expect(blocked.body.error.code).toBe('SETUP_IN_USE');
  await request(app).get(path(second.body.setupUrl)).set('Cookie', phone).expect(200);
  expect(
    await db.streamMessage.count({ where: { recipientDeviceId: deviceId, type: 'setup.opened' } }),
  ).toBe(1);

  const third = await issue(randomUUID());
  await request(app).get(path(first.body.setupUrl)).expect(404);
  await request(app)
    .post('/api/v1/setup/claim')
    .set('Origin', config.VITE_ORIGIN)
    .set('Cookie', account + '; ' + phone)
    .send({})
    .expect(404);
  const opened = await request(app)
    .post('/api/v1/setup/by-code')
    .send({ shortCode: third.body.shortCode })
    .expect(200);
  const nextPhone = cookiePair(opened.headers, 'hommik_setup');
  const claim = () =>
    request(app)
      .post('/api/v1/setup/claim')
      .set('Origin', config.VITE_ORIGIN)
      .set('Cookie', account + '; ' + nextPhone)
      .send({});
  const both = await Promise.all([claim(), claim()]);
  expect(both.map((entry) => entry.status).sort()).toEqual([200, 404]);
  expect(await db.deviceClaimAudit.count({ where: { deviceId, userId: owner.id } })).toBe(1);
  expect(await db.deviceSetupCode.count({ where: { deviceId } })).toBe(0);
  await request(app).get(path(third.body.setupUrl)).expect(404);
  await request(app)
    .get(prefix + '/status')
    .set('Authorization', auth)
    .expect(401);
  const recover = () =>
    request(app)
      .post(prefix + '/setup-credential')
      .set('Authorization', auth)
      .send({});
  const recovery = await recover().expect(200);
  expect((await recover().expect(200)).body).toEqual(recovery.body);
  expect(recovery.body.deviceToken).not.toBe(deviceToken);
  await request(app)
    .get(prefix + '/status')
    .set('Authorization', 'Bearer ' + recovery.body.deviceToken)
    .expect(200);
  await recover().expect(401);
});

test('after 15 minutes without activity a different phone can bind an unexpired link', async () => {
  const registered = await request(app)
    .post('/api/v1/devices/register')
    .send({ hardwareSerial: 'idle-test-7a42' })
    .expect(201);
  const { deviceId, deviceToken } = registered.body;
  const session = await request(app)
    .post('/api/v1/devices/' + deviceId + '/setup-session')
    .set('Authorization', 'Bearer ' + deviceToken)
    .send({ bootId: randomUUID() })
    .expect(200);
  const path = '/api/v1/setup/' + new URL(session.body.setupUrl).pathname.split('/').at(-1);
  const firstPhone = cookiePair((await request(app).get(path).expect(200)).headers, 'hommik_setup');
  await db.device.update({ where: { id: deviceId }, data: { setupPhoneUntil: new Date(0) } });
  const secondPhone = cookiePair(
    (await request(app).get(path).expect(200)).headers,
    'hommik_setup',
  );
  expect(firstPhone).not.toBe(secondPhone);
});
