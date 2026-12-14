import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { secretToken, tokenHash } from '../src/services/account-security.js';

const app = createApp();
const cookie = (headers: { [key: string]: unknown }, prefix: string) =>
  (headers['set-cookie'] as string[])
    .find((entry) => entry.startsWith(prefix + '='))!
    .split(';')[0]!;
const openPath = (url: string) => '/api/v1' + new URL(url).pathname;

beforeAll(async () => {
  await db.city.createMany({
    data: [
      { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
      { id: 'tartu', name: 'Tartu', lat: 58.378, lon: 26.729 },
    ],
    skipDuplicates: true,
  });
});
afterEach(() => vi.restoreAllMocks());

async function seedDisplay(label: string) {
  const { id: ownerId } = await db.user.create({
    data: {
      displayName: 'Mari',
      email: label + '@hommik.example',
      passwordHash: 'isolated-test-account',
    },
  });
  const token = secretToken();
  const session = secretToken();
  await db.session.create({
    data: { id: tokenHash(session), userId: ownerId, expiresAt: new Date(Date.now() + 86400000) },
  });
  const make = async (serial: string, credential: string) =>
    db.device.create({
      data: {
        serialHash: tokenHash('serial:' + serial),
        serialSuffix: serial,
        tokenHash: tokenHash(credential),
        ownerId,
        name: 'Elutuba',
        generation: 1,
        settings: defaultDisplaySettings(),
      },
    });
  return {
    display: await make(label, token),
    other: await make(label + '-second', secretToken()),
    auth: 'Bearer ' + token,
    account: 'hommik_session=' + session,
  };
}

test('QR view strictly limits changes, scopes the profile to one display and revokes live anonymous cookies', async () => {
  const { display, other, auth, account } = await seedDisplay('remote-whitelist');
  const endpoint = '/api/v1/devices/' + display.id + '/remote-qr';
  const path = '/api/v1/remote/' + display.id;
  const ownerPath = '/api/v1/me/devices/' + display.id;
  const qr = await request(app).get(endpoint).set('Authorization', auth).expect(200);
  expect(new URL(qr.body.url).pathname).toMatch(/^\/r\/[A-Za-z0-9_-]{16}$/);
  expect(Date.parse(qr.body.expiresAt) - Date.parse(qr.body.validFrom)).toBe(32 * 60000);
  const open = await request(app).get(openPath(qr.body.url)).expect(200);
  const anonymous = cookie(open.headers, 'hommik_remote');
  expect(open.body.rights).toBe('view');
  expect(open.headers['set-cookie']?.[0]).toContain('Path=' + path);
  await request(app).get(path).expect(401);
  await request(app)
    .get('/api/v1/remote/' + other.id)
    .set('Cookie', anonymous)
    .expect(401);
  const before = await request(app).get(path).set('Cookie', anonymous).expect(200);
  expect(before.body.attention[0]).not.toHaveProperty('fixPath');
  const amend = (body: object) =>
    request(app)
      .patch(path + '/profile')
      .set('Origin', config.VITE_ORIGIN)
      .set('Cookie', anonymous)
      .send(body);
  for (const body of [
    { calendars: [] },
    { wallPrivacy: 'full' },
    { homeAddress: 'secret' },
    { energy: { contract: 'fixed' } },
    { wifi: { ssid: 'home' } },
    { rotationDegrees: 90 },
    { account: { email: 'changed@example.com' } },
    { weather: { cityId: 'tartu', homeAddress: 'secret' } },
  ])
    await amend(body).expect(400);
  await amend({ nightMode: { brightness: 100 } }).expect(403);
  await request(app)
    .patch(path + '/profile')
    .set('Cookie', anonymous)
    .send({ dayBrightness: 30 })
    .expect(403);
  const edit = await amend({
    dayBrightness: 51,
    weather: { cityId: 'tartu' },
    theme: 'dark',
  }).expect(200);
  expect(edit.body.profile.weather.cityId).toBe('tartu');
  expect(edit.body.change.source).toBe('qr');
  expect((await db.device.findUniqueOrThrow({ where: { id: other.id } })).settings).toEqual(
    other.settings,
  );
  expect(await db.preferences.count({ where: { userId: display.ownerId! } })).toBe(0);
  const undo = await request(app)
    .post(path + '/undo')
    .set('Origin', config.VITE_ORIGIN)
    .set('Cookie', anonymous)
    .send({})
    .expect(200);
  expect(undo.body.profile).toEqual(before.body.profile);
  const settings = await request(app).get(ownerPath).set('Cookie', account).expect(200);
  expect(settings.body.remote.scansByDay[0].count).toBe(1);
  expect(settings.body.remote.qrChangeCount).toBe(1);
  await request(app)
    .patch(ownerPath)
    .set('Cookie', account)
    .set('Origin', config.VITE_ORIGIN)
    .send({ accessMode: 'household_only' })
    .expect(200);
  await request(app).get(path).set('Cookie', anonymous).expect(401);
  await request(app).get(openPath(qr.body.url)).expect(403);
  const reopened = await request(app).get(openPath(qr.body.url)).set('Cookie', account).expect(200);
  expect(reopened.body.rights).toBe('full');
  const full = cookie(reopened.headers, 'hommik_remote');
  const current = await request(app)
    .get(path)
    .set('Cookie', full + '; ' + account)
    .expect(200);
  expect(current.body.attention[0].fixPath).toContain(display.id);
  await request(app).get(path).set('Cookie', full).expect(401);
});

test('rotating QR has a two-minute overlap and cannot be opened before validity', async () => {
  const { display, auth } = await seedDisplay('remote-overlap');
  const start = Math.floor(Date.now() / 1800000) * 1800000;
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start + 29 * 60000);
  const endpoint = '/api/v1/devices/' + display.id + '/remote-qr';
  const old = await request(app).get(endpoint).set('Authorization', auth).expect(200);
  const future = await request(app)
    .get(endpoint + '?next=1')
    .set('Authorization', auth)
    .expect(200);
  expect(future.body.validFrom).toBe(old.body.rotateAt);
  await request(app).get(openPath(future.body.url)).expect(401);
  await request(app).get(openPath(old.body.url)).expect(200);
  clock.mockReturnValue(start + 31 * 60000);
  await request(app).get(openPath(future.body.url)).expect(200);
  await request(app).get(openPath(old.body.url)).expect(200);
  clock.mockReturnValue(start + 32 * 60000);
  await request(app).get(openPath(old.body.url)).expect(401);
  await request(app).get(openPath(future.body.url)).expect(200);
});

test('commands require a device-scoped acknowledgement and factory reset is queued only after a second request', async () => {
  const { display, auth, account } = await seedDisplay('remote-command');
  const owner = '/api/v1/me/devices/' + display.id;
  const device = '/api/v1/devices/' + display.id;
  const command = (kind: string, body: object = {}) =>
    request(app)
      .post(owner + '/commands/' + kind)
      .set('Cookie', account)
      .set('Origin', config.VITE_ORIGIN)
      .send(body);
  const pending = await command('factory-reset').expect(202);
  expect(pending.body.confirmation.id).toBeTruthy();
  const out = await request(app)
    .get(device + '/actions')
    .set('Authorization', auth)
    .expect(200);
  expect(out.body.actions).toEqual([]);
  await command('factory-reset', { confirmationId: 'stale-challenge' }).expect(404);
  const queued = await command('factory-reset', {
    confirmationId: pending.body.confirmation.id,
  }).expect(202);
  expect(queued.body.action.status).toBe('queued');
  await command('factory-reset', { confirmationId: pending.body.confirmation.id }).expect(404);
  const id = queued.body.action.id;
  await request(app)
    .post(device + '/actions/' + id + '/ack')
    .set('Authorization', auth)
    .send({ status: 'completed' })
    .expect(200);
  const status = await request(app)
    .get(owner + '/commands/' + id)
    .set('Cookie', account)
    .expect(200);
  expect(status.body.action.status).toBe('completed');
  const identify = await command('identify').expect(202);
  await db.deviceAction.update({
    where: { id: identify.body.action.id },
    data: { expiresAt: new Date(0) },
  });
  const timedOut = await request(app)
    .get(owner + '/commands/' + identify.body.action.id)
    .set('Cookie', account)
    .expect(200);
  expect(timedOut.body.action).toMatchObject({ status: 'timed_out', message: 'Ekraan ei vasta' });
});

test('rotation is saved only during the acknowledged 15-second confirmation window', async () => {
  const { display, auth, account } = await seedDisplay('rotation-trial');
  const owner = '/api/v1/me/devices/' + display.id;
  const device = '/api/v1/devices/' + display.id;
  const mutate = (method: 'post' | 'patch', path: string, body: object) =>
    request(app)[method](path).set('Cookie', account).set('Origin', config.VITE_ORIGIN).send(body);
  const begin = () =>
    mutate('patch', owner, { rotation: { orientation: 'landscape', rotationDegrees: 90 } });
  const trial = (await begin().expect(200)).body.rotationTrial;
  expect(trial.applied).toBe(false);
  const confirm = (id: string) => mutate('post', owner + '/rotation/' + id + '/confirm', {});
  const ack = (id: string) =>
    request(app)
      .post(device + '/rotation/' + id + '/ack')
      .set('Authorization', auth)
      .send({ applied: true })
      .expect(200);
  await confirm(trial.id).expect(404);
  await begin().expect(409);
  expect(
    (await request(app).get(owner).set('Cookie', account).expect(200)).body.device.displaySettings
      .rotationDegrees,
  ).toBe(0);
  await ack(trial.id);
  await db.deviceRotationTrial.update({
    where: { id: trial.id },
    data: { expiresAt: new Date(0) },
  });
  await confirm(trial.id).expect(404);
  const next = (await begin().expect(200)).body.rotationTrial;
  const before = Date.now();
  const acknowledged = await ack(next.id);
  const expires = Date.parse(acknowledged.body.expiresAt);
  expect(expires).toBeGreaterThanOrEqual(before + 15000);
  expect(expires).toBeLessThanOrEqual(Date.now() + 15000);
  await confirm(next.id).expect(200, { confirmed: true });
  const result = await request(app).get(owner).set('Cookie', account).expect(200);
  expect(result.body.rotationTrial).toBeNull();
  expect(result.body.device.displaySettings).toMatchObject({
    orientation: 'landscape',
    rotationDegrees: 90,
  });
});
