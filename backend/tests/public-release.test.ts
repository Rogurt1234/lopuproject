import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { writeCache } from '../src/services/cache.js';

const app = createApp();
const syntheticText =
  /development example|arendusnäide|fictional|\bfixtures?\b|\bsample data\b|hommik-demo-2026/i;

it('serves the live API contract and Estonia vector archive without demo content', async () => {
  for (const url of ['/api/openapi.json', '/api/v1/public/intro', '/api/v1/map/estonia']) {
    const response = await request(app).get(url);
    expect(response.status, url + ' ' + response.text.slice(0, 180)).toBe(200);
    expect(response.text).not.toMatch(syntheticText);
  }
  const { body } = await request(app).get('/api/v1/map/estonia').expect(200);
  expect(body).toMatchObject({ available: true, maxZoom: 13 });
  expect(body.url).toMatch(/^\/api\/v1\/map\/estonia\.pmtiles\?v=[0-9a-f]{64}$/);
  const range = await request(app)
    .get(body.url)
    .set('Range', 'bytes=0-126')
    .buffer(true)
    .parse((response, done) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.once('end', () => done(null, Buffer.concat(chunks)));
      response.once('error', done);
    })
    .expect(206);
  expect(range.headers['content-range']).toMatch(/^bytes 0-126\//);
  expect(range.body.subarray(0, 7).toString()).toBe('PMTiles');
});

it('applies registration choices, signs in without SMTP and ranks exact stop names first', async () => {
  await db.city.upsert({
    where: { id: 'tallinn' },
    update: {},
    create: { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
  });
  await db.transportStop.createMany({
    data: [
      { id: '99101', name: 'A Balti jaam', lat: 59.44, lon: 24.74 },
      { id: '99102', name: 'Balti jaam (rong)', lat: 59.44, lon: 24.74 },
      { id: '99103', name: 'Balti jaam', lat: 59.44, lon: 24.74 },
    ],
  });
  await writeCache('transport:stops', { count: 3 }, 60_000);
  const client = request.agent(app);
  const { body: draft } = await client.post('/api/v1/onboarding/drafts').send({}).expect(201);
  await client
    .put('/api/v1/onboarding/drafts/' + draft.draftId + '/steps/display')
    .set('X-Hommik-Draft-Token', draft.draftToken)
    .send({
      action: 'completed',
      data: { theme: 'system', language: 'et', panels: ['news', 'calendar', 'markets'] },
    })
    .expect(200);
  const { body: account } = await client
    .post('/api/v1/auth/register')
    .send({
      email: 'school-registration@example.org',
      password: 'otsing-punkt-mustriga-3917',
      displayName: 'Hommik',
      draftToken: draft.draftToken,
    })
    .expect(201);
  expect(account.user.emailVerified).toBe(false);
  expect((await client.get('/api/v1/me/setup/next').expect(200)).body.action).toBe(
    'connect_display',
  );
  const preferences = await db.preferences.findUniqueOrThrow({
    where: { userId: account.user.id },
  });
  expect(preferences.layout).toEqual(['news', 'calendar', 'markets']);
  expect(preferences.watchlist).toEqual(['TAL1T', 'LHV1T', 'EFT1T']);
  await client.get('/api/v1/admin/status').expect(403);
  const results = await client.get('/api/v1/geo/search').query({ q: 'balti jaam' }).expect(200);
  expect(results.body.stops.map((stop: { id: string }) => stop.id)).toEqual([
    '99103',
    '99102',
    '99101',
  ]);
  expect(results.text).not.toMatch(syntheticText);
});
