import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { z } from 'zod';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import {
  defaultPreferences,
  normalizePreferences,
  persistPreferences,
} from '../src/services/preferences.js';
import { resetSettingsCatalogueMemory } from '../src/services/settings-schema.js';
import { settingsCatalogueSchema } from '../src/api/settings-schema-types.js';
import { canonicalModel, CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { endpoints } from '../src/api/schemas.js';

const viewerRequest = authenticatedRequests();

const app = createApp();
const original = { MOCK_MODE: config.MOCK_MODE, NODE_ENV: config.NODE_ENV };
const prefix = 'settings-http-' + randomUUID();
let userId = '',
  cookie = '';
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'settings-schema:v31:' } } });
  resetSettingsCatalogueMemory();
  const password = 'Settings-Cedar-93!';
  const user = await db.user.create({
    data: {
      email: prefix + '@hommik.test',
      displayName: 'Settings test',
      emailVerified: true,
      passwordHash: await bcrypt.hash(password, 4),
    },
  });
  userId = user.id;
  await persistPreferences(
    userId,
    await normalizePreferences(await defaultPreferences(), {
      location: { cityId: 'tartu' },
      news: { mutedKeywords: [prefix] },
    }),
  );
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password })
    .expect(200);
  cookie = z.array(z.string()).min(1).parse(login.headers['set-cookie'])[0]!.split(';')[0]!;
}, 60000);
afterEach(() => {
  vi.restoreAllMocks();
  config.MOCK_MODE = true;
  config.NODE_ENV = 'test';
});
afterAll(async () => {
  Object.assign(config, original);
  resetSettingsCatalogueMemory();
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'settings-schema:v31:' } } });
  if (userId) await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});
it('serves complete public defaults without reading saved personal values', async () => {
  const publicView = await viewerRequest(app).get('/api/v1/settings/schema?limit=100').expect(200);
  const privateView = await request(app)
    .get('/api/v1/settings/schema?limit=100')
    .set('Cookie', cookie)
    .expect(200);
  const body = settingsCatalogueSchema.parse(publicView.body);
  expect(body.items).toHaveLength(16);
  expect(body.items.flatMap((row) => row.fields)).toHaveLength(89);
  expect(
    body.items
      .find((row) => row.id === 'location')!
      .fields.find((row) => row.path === 'location.cityId')!.default,
  ).toBe('tallinn');
  expect(privateView.body.items).toEqual(body.items);
  expect(JSON.stringify(body)).not.toContain(prefix);
  expect(body.source.type).toBe('derived');
  expect(publicView.headers['cache-control']).toBe('private, no-store');
});
it('returns the canonical resource in every supported interface locale', async () => {
  const endpoint = endpoints.find(
    (row) => row.method === 'get' && row.path === '/settings/schema',
  )!;
  for (const lang of ['et', 'en']) {
    const response = await viewerRequest(app)
      .get('/api/v1/settings/schema?limit=100&lang=' + lang)
      .set('Accept', CANONICAL_JSON)
      .expect(200);
    canonicalModel(endpoint).schema.parse(response.body);
    expect(response.body.locale).toBe(lang);
    expect(response.body.data.items).toHaveLength(16);
  }
});
it('paginates without repeats and binds cursors to filter and actor', async () => {
  const first = await viewerRequest(app)
    .get('/api/v1/settings/schema?scope=user&limit=1')
    .expect(200);
  expect(first.body.nextCursor).toBeTruthy();
  const next = await viewerRequest(app)
    .get(
      '/api/v1/settings/schema?scope=user&limit=3&cursor=' +
        encodeURIComponent(first.body.nextCursor),
    )
    .expect(200);
  expect(next.body.items.map((row: { id: string }) => row.id)).not.toContain(
    first.body.items[0].id,
  );
  for (const url of [
    '/api/v1/settings/schema?scope=device&cursor=' + encodeURIComponent(first.body.nextCursor),
    '/api/v1/settings/schema?cursor=tampered',
  ])
    expect((await viewerRequest(app).get(url).expect(400)).body.error.code).toBe('INVALID_CURSOR');
  expect(
    (
      await request(app)
        .get(
          '/api/v1/settings/schema?scope=user&cursor=' + encodeURIComponent(first.body.nextCursor),
        )
        .set('Cookie', cookie)
        .expect(400)
    ).body.error.code,
  ).toBe('INVALID_CURSOR');
  const devices = await viewerRequest(app)
    .get('/api/v1/settings/schema?scope=device&limit=100')
    .expect(200);
  expect(devices.body.items).toHaveLength(2);
  expect(devices.body.items.every((row: { scope: string }) => row.scope === 'device')).toBe(true);
});
it.each(['scope=wrong', 'limit=0', 'limit=101', 'surprise=1'])(
  'rejects invalid query %s',
  async (query) => {
    expect(
      (
        await viewerRequest(app)
          .get('/api/v1/settings/schema?' + query)
          .expect(400)
      ).body.error.code,
    ).toBe('VALIDATION_ERROR');
  },
);
it('falls back within 24h and refuses expired or fixture-origin real-mode snapshots', async () => {
  const baseline = await viewerRequest(app).get('/api/v1/settings/schema?limit=100').expect(200);
  const key = 'settings-schema:v31:mock';
  const row = await db.apiCache.findUniqueOrThrow({ where: { key } });
  await db.apiCache.update({ where: { key }, data: { expiresAt: new Date(Date.now() - 1000) } });
  const source = vi
    .spyOn(db.city, 'findUniqueOrThrow')
    .mockRejectedValue(new Error('Isolated reference lookup failure'));
  const stale = await viewerRequest(app).get('/api/v1/settings/schema?limit=100').expect(200);
  expect(stale.body.stale).toBe(true);
  expect(stale.body.items).toEqual(baseline.body.items);
  expect(source).toHaveBeenCalled();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 3600000);
  try {
    expect(
      (await viewerRequest(app).get('/api/v1/settings/schema').expect(503)).body.error.code,
    ).toBe('UPSTREAM_UNAVAILABLE');
  } finally {
    clock.mockRestore();
  }
  resetSettingsCatalogueMemory();
  config.MOCK_MODE = false;
  config.NODE_ENV = 'production';
  const payload = structuredClone(row.payload);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    throw new Error('Expected the settings cache object.');
  payload.mode = 'real';
  await db.apiCache.upsert({
    where: { key: 'settings-schema:v31:real' },
    create: {
      key: 'settings-schema:v31:real',
      origin: 'fixture',
      payload,
      fetchedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    },
    update: {
      origin: 'fixture',
      payload,
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  const refused = await viewerRequest(app).get('/api/v1/settings/schema').expect(503);
  expect(refused.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  expect(refused.body.items).toBeUndefined();
  expect(source.mock.calls.length).toBeGreaterThanOrEqual(2);
});
