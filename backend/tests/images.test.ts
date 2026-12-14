import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { z } from 'zod';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { tokenHash } from '../src/services/account-security.js';
import { additionalAccountData as additionalExport } from '../src/services/account-export.js';
import {
  imageInfoSchema,
  ownerImagePageSchema,
  deviceImagePageSchema,
  imageRecordSchema,
} from '../src/api/image-types.js';
import * as upstream from '../src/lib/public-url.js';
import * as renderer from '../src/services/image-renderer.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  key = 'images-' + randomUUID(),
  deviceToken = 'd'.repeat(64),
  origin = new URL(config.PUBLIC_APP_URL).origin;
const original = {
  encryption: config.INTEGRATIONS_KEY,
  uploads: config.IMAGE_UPLOADS_ENABLED,
  max: config.IMAGE_STORAGE_BYTES,
  assets: config.IMAGE_MAX_ASSETS,
};
let owner = '',
  stranger = '',
  device = '',
  cookie = '',
  strangerCookie = '',
  base64 = '';
const post = (path: string, body: object, session = cookie) =>
  request(app)
    .post('/api/v1' + path)
    .set('Origin', origin)
    .set('Cookie', session)
    .send(body);
const get = (path: string, session = cookie) =>
  request(app)
    .get(path.startsWith('/api/v1') ? path : '/api/v1' + path)
    .set('Cookie', session);
const upload = (label = 'Test geometry', sharedWithDevices = false) =>
  post('/me/images', { contentType: 'image/png', contentBase64: base64, label, sharedWithDevices });
const link = (id: string) => post(`/me/images/${id}/url`, { w: 64, format: 'webp' });
const local = (url: string) => {
  const u = new URL(url);
  return u.pathname + u.search;
};
beforeAll(async () => {
  await seed();
  const password = 'Images-Cedar-93!',
    passwordHash = await bcrypt.hash(password, 4);
  for (const role of ['owner', 'stranger']) {
    const user = await db.user.create({
      data: {
        email: `${key}-${role}@hommik.test`,
        displayName: role,
        emailVerified: true,
        passwordHash,
      },
    });
    const response = await post('/auth/login', { email: user.email, password }, '').expect(200);
    const session = z.array(z.string()).parse(response.headers['set-cookie'])[0]!.split(';')[0]!;
    if (role === 'owner') {
      owner = user.id;
      cookie = session;
    } else {
      stranger = user.id;
      strangerCookie = session;
    }
  }
  device = (
    await db.device.create({
      data: {
        serialHash: key,
        serialSuffix: '9876',
        tokenHash: tokenHash(deviceToken),
        ownerId: owner,
        generation: 1,
        settings: {},
      },
    })
  ).id;
  base64 = (await readFile(new URL('../tests/mocks/data/v35-image.png', import.meta.url))).toString(
    'base64',
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  config.IMAGE_UPLOADS_ENABLED = original.uploads;
  config.IMAGE_STORAGE_BYTES = original.max;
  config.IMAGE_MAX_ASSETS = original.assets;
  config.INTEGRATIONS_KEY = original.encryption;
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: device } });
  await db.user.deleteMany({ where: { id: { in: [owner, stranger] } } });
  await db.$disconnect();
});
it('authenticates the upload before parsing its exceptional large body', async () => {
  await post('/me/images', { contentBase64: 'x'.repeat(100000) }, '').expect(401);
  await request(app)
    .post('/api/v1/me/preferences')
    .send({ x: 'x'.repeat(70000) })
    .expect(413);
});
it('normalizes, encrypts and lists a private owner asset with storage totals', async () => {
  const result = await upload().expect(201),
    body = imageRecordSchema.parse(result.body);
  expect(body.image).toMatchObject({
    label: 'Test geometry',
    sharedWithDevices: false,
    width: 128,
    height: 96,
    contentType: 'image/webp',
  });
  const row = await db.imageAsset.findUniqueOrThrow({ where: { id: body.image.id } });
  expect(Buffer.from(row.encryptedBytes).subarray(0, 3).toString()).toBe('HB1');
  expect(Buffer.from(row.encryptedBytes).includes(Buffer.from('RIFF'))).toBe(false);
  const page = ownerImagePageSchema.parse((await get('/me/images').expect(200)).body);
  expect(page.storage.usedBytes).toBeGreaterThan(0);
  expect(page.items.some((item) => item.id === body.image.id)).toBe(true);
});
it('issues owner-session-bound links, returns real binary bytes and pins transforms', async () => {
  const id = z.string().parse((await upload().expect(201)).body.image.id);
  const info = imageInfoSchema.parse((await link(id).expect(200)).body);
  await get(local(info.image.url), '').expect(401);
  const bytes = await get(local(info.image.url))
    .expect(200)
    .expect('Content-Type', /image\/webp/);
  expect(bytes.headers['cache-control']).toBe('private, no-store');
  expect(Buffer.isBuffer(bytes.body)).toBe(true);
  await get(local(info.image.url) + '&w=32').expect(400);
  const changed = new URL(info.image.url);
  changed.searchParams.set('w', '32');
  await get(local(changed.href)).expect(403);
  const metadata = new URL(info.image.url);
  metadata.pathname += '/info';
  expect(
    imageInfoSchema.parse((await get(local(metadata.href)).expect(200)).body).image.private,
  ).toBe(true);
});
it('isolates owners and requires explicit display sharing', async () => {
  const id = z.string().parse((await upload().expect(201)).body.image.id);
  await post(`/me/images/${id}/url`, {}, strangerCookie).expect(404);
  await post(`/me/images/${id}/url`, { deviceId: device }).expect(403);
  const list = await request(app)
    .get(`/api/v1/devices/${device}/images`)
    .set('Authorization', 'Bearer ' + deviceToken)
    .expect(200);
  expect(deviceImagePageSchema.parse(list.body).items.some((item) => item.id === id)).toBe(false);
  expect('storage' in list.body).toBe(false);
});
it('fences signed display links on unshare, generation changes and deletion', async () => {
  const id = z.string().parse((await upload('Shared', true).expect(201)).body.image.id);
  const issue = () =>
    request(app)
      .post(`/api/v1/devices/${device}/images/${id}/url`)
      .set('Authorization', 'Bearer ' + deviceToken)
      .send({ w: 64 });
  const first = imageInfoSchema.parse((await issue().expect(200)).body);
  await get(local(first.image.url)).expect(200);
  await request(app)
    .patch(`/api/v1/me/images/${id}`)
    .set('Cookie', cookie)
    .set('Origin', origin)
    .send({ sharedWithDevices: false })
    .expect(200);
  await get(local(first.image.url)).expect(403);
  await request(app)
    .patch(`/api/v1/me/images/${id}`)
    .set('Cookie', cookie)
    .set('Origin', origin)
    .send({ sharedWithDevices: true })
    .expect(200);
  const second = imageInfoSchema.parse((await issue().expect(200)).body);
  await get(local(first.image.url)).expect(403);
  await db.device.update({ where: { id: device }, data: { generation: { increment: 1 } } });
  await get(local(second.image.url)).expect(403);
  const third = imageInfoSchema.parse((await link(id).expect(200)).body);
  await request(app)
    .delete(`/api/v1/me/images/${id}`)
    .set('Cookie', cookie)
    .set('Origin', origin)
    .expect(204);
  await get(local(third.image.url)).expect(403);
});
it('invalidates owner links at real-time expiry even under a simulated clock', async () => {
  const id = z.string().parse((await upload().expect(201)).body.image.id),
    info = imageInfoSchema.parse((await link(id).expect(200)).body);
  const expires = Date.parse(info.image.expiresAt!);
  vi.spyOn(Date, 'now').mockReturnValue(expires + 1);
  await get(local(info.image.url)).expect(403);
});
it('rechecks sharing after image processing before sending any bytes', async () => {
  const id = z.string().parse((await upload('Race', true).expect(201)).body.image.id);
  const info = imageInfoSchema.parse(
    (await post(`/me/images/${id}/url`, { deviceId: device, w: 64 }).expect(200)).body,
  );
  const real = renderer.renderImage;
  vi.spyOn(renderer, 'renderImage').mockImplementationOnce(async (...args) => {
    const result = await real(...args);
    await db.imageAsset.update({ where: { id }, data: { sharedWithDevices: false } });
    return result;
  });
  await get(local(info.image.url)).expect(403);
});
it('serializes competing uploads at the owner quota boundary', async () => {
  const before = await db.imageAsset.count({ where: { ownerId: owner } });
  config.IMAGE_MAX_ASSETS = before + 1;
  const results = await Promise.all([upload('Race A'), upload('Race B')]);
  expect(results.map((row) => row.status).sort()).toEqual([201, 409]);
  expect(await db.imageAsset.count({ where: { ownerId: owner } })).toBe(before + 1);
});
it('rejects invalid media/base64 and enforces physical storage quota without partial rows', async () => {
  await post('/me/images', { contentType: 'image/jpeg', contentBase64: base64 }).expect(400);
  await post('/me/images', { contentType: 'image/png', contentBase64: 'abcd====' }).expect(400);
  const before = await db.imageAsset.count({ where: { ownerId: owner } });
  config.IMAGE_STORAGE_BYTES = 1;
  await upload().expect(409);
  expect(await db.imageAsset.count({ where: { ownerId: owner } })).toBe(before);
});
it('disables new uploads while preserving existing reads and removal', async () => {
  const id = z.string().parse((await upload().expect(201)).body.image.id);
  config.IMAGE_UPLOADS_ENABLED = false;
  await upload().expect(503);
  await link(id).expect(200);
  await request(app)
    .delete(`/api/v1/me/images/${id}`)
    .set('Cookie', cookie)
    .set('Origin', origin)
    .expect(204);
});
it('binds signed list cursors to owner/session and uses stable keysets', async () => {
  const first = ownerImagePageSchema.parse((await get('/me/images?limit=1').expect(200)).body);
  expect(first.nextCursor).not.toBeNull();
  const second = ownerImagePageSchema.parse(
    (await get('/me/images?limit=1&cursor=' + encodeURIComponent(first.nextCursor!)).expect(200))
      .body,
  );
  expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
  await get(
    '/me/images?limit=1&cursor=' + encodeURIComponent(first.nextCursor!),
    strangerCookie,
  ).expect(400);
});
it('exports only the current owner normalized image bytes and metadata', async () => {
  const data = await additionalExport(owner),
    group = data.records.find((row) => row.kind === 'imageAssets')!;
  expect(data.schemaVersion).toBe(22);
  expect(data.records).toHaveLength(61);
  expect(group.items.length).toBeGreaterThan(0);
  const text = JSON.stringify(group);
  expect(text).toContain('contentBase64');
  expect(text).not.toContain('encryptedBytes');
  expect(text).not.toContain('token');
  expect(
    (await additionalExport(stranger)).records.find((row) => row.kind === 'imageAssets')?.items,
  ).toEqual([]);
});
it('does not reuse fixture images when the public provider is unavailable', async () => {
  const query = { url: 'https://images.hommik.example/parity.png', w: 64, format: 'webp' };
  const fetcher = vi.spyOn(upstream, 'publicFetch').mockResolvedValue(
    new Response(Uint8Array.from(Buffer.from(base64, 'base64')), {
      headers: { 'Content-Type': 'image/png' },
    }),
  );
  const response = await viewerRequest(app).get('/api/v1/img/info').query(query).expect(200);
  expect(imageInfoSchema.parse(response.body)).toMatchObject({
    source: { type: 'derived' },
    image: { private: false },
  });
  const marked = await db.apiCache.updateMany({
    where: { key: { startsWith: 'images:v35:real:' }, payload: { path: ['url'], equals: query.url } },
    data: { origin: 'fixture' },
  });
  expect(marked.count).toBe(1);
  fetcher.mockClear().mockRejectedValue(new Error('Unavailable'));
  await viewerRequest(app).get('/api/v1/img/info').query(query).expect(503);
  expect(fetcher).toHaveBeenCalled();
});
it('invalidates owner links on logout', async () => {
  const id = z.string().parse((await upload().expect(201)).body.image.id),
    info = imageInfoSchema.parse((await link(id).expect(200)).body);
  await post('/auth/logout', {}).expect(204);
  await get(local(info.image.url)).expect(401);
  await get(local(info.image.url), strangerCookie).expect(403);
});
