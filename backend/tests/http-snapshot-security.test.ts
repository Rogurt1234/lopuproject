import { beforeAll, afterAll, afterEach, expect, it } from 'vitest';
import request from 'supertest';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { createApp } from '../src/app.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { clearScreenSnapshots, refreshScreenSnapshots } from '../src/services/screen.js';
import { invalidateReadSnapshots } from '../src/services/read-snapshots.js';
const viewer = authenticatedRequests(),
  other = authenticatedRequests(),
  app = createApp();
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
}, 60000);
afterEach(async () => {
  await refreshScreenSnapshots();
  clearScreenSnapshots();
  invalidateReadSnapshots();
});
afterAll(async () => {
  await db.$disconnect();
});
it('keeps conditional GET behind authentication and avoids a second serialized screen build', async () => {
  let response = await viewer(app).get('/api/v1/screen').expect(200);
  for (let i = 0; i < 3 && response.headers['x-hommik-cache'] !== 'HIT'; i++)
    response = await viewer(app).get('/api/v1/screen').expect(200);
  expect(response.headers['x-hommik-cache']).toBe('HIT');
  expect(response.headers.vary).toContain('Cookie');
  expect(response.headers.vary).toContain('Authorization');
  const tag = String(response.headers.etag);
  await viewer(app).get('/api/v1/screen').set('If-None-Match', tag).expect(304);
  await request(app).get('/api/v1/screen').set('If-None-Match', tag).expect(401);
});
it('invalidates on preferences, separates owners and preserves conditional requests after the change', async () => {
  await viewer(app).get('/api/v1/screen').expect(200);
  const city = await db.city.findUniqueOrThrow({ where: { id: 'tartu' } });
  await viewer(app).put('/api/v1/me/preferences').send({ city, language: 'en' }).expect(200);
  const value = await viewer(app).get('/api/v1/screen').expect(200),
    second = await other(app).get('/api/v1/screen').expect(200);
  expect(value.body.sections.header.data.city.id).toBe('tartu');
  expect(value.body.sections.header.data.language).toBe('en');
  expect(second.body.sections.header.data.city.id).toBe('tallinn');
  expect(value.headers.etag).not.toBe(second.headers.etag);
});
