import { afterEach, expect, test } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { estoniaGrid } from '../src/services/inads.js';
import { stopBearing } from '../src/services/stop-picker.js';
import { basemapFile } from '../src/services/basemap.js';
import { secretToken, tokenHash } from '../src/services/account-security.js';

const app = createApp();
const original = config.ESTONIA_BASEMAP_PATH;
afterEach(() => {
  config.ESTONIA_BASEMAP_PATH = original;
});

test('projects coordinates to the national grid and distinguishes opposing route shapes', () => {
  expect(estoniaGrid(59.44032781294462, 24.7149801134969)).toEqual({ x: 540568, y: 6589383 });
  const stop = { lat: 59.4, lon: 24.7 };
  const east = [
    [24.7, 59.4],
    [24.71, 59.4],
  ];
  const west = [
    [24.7, 59.4],
    [24.69, 59.4],
  ];
  expect(stopBearing(stop, [east])).toBe(90);
  expect(stopBearing(stop, [west])).toBe(270);
  expect(
    stopBearing(stop, [
      [
        [25, 59],
        [26, 59],
      ],
    ]),
  ).toBeNull();
});

test('clusters nearby stops below zoom 14 and filters the viewport at stop zoom', async () => {
  const { id: userId } = await db.user.create({
    data: {
      email: 'stop-picker@example.com',
      displayName: 'Mari',
      passwordHash: 'isolated-test-account',
    },
  });
  const token = secretToken();
  const cookie = 'hommik_session=' + token;
  await db.session.create({
    data: { id: tokenHash(token), userId, expiresAt: new Date(Date.now() + 60000) },
  });
  await db.transportStop.createMany({
    data: [
      { id: '85515', name: 'Keskus', code: 'A', lat: 58.0551, lon: 26.004 },
      { id: '85516', name: 'Keskus', code: 'B', lat: 58.0552, lon: 26.004 },
      { id: '85517', name: 'Keskus', code: 'C', lat: 58.4551, lon: 26.004 },
    ],
  });
  const endpoint = '/api/v1/transport/stops/viewport';
  const bbox = '26,58.05,26.01,58.06';
  const low = await request(app)
    .get(endpoint)
    .set('Cookie', cookie)
    .query({ bbox, zoom: 10 })
    .expect(200);
  expect(low.body.features.map((feature: { properties: unknown }) => feature.properties)).toEqual([
    { kind: 'cluster', count: 2 },
  ]);
  const high = await request(app)
    .get(endpoint)
    .set('Cookie', cookie)
    .query({ bbox, zoom: 14 })
    .expect(200);
  expect(high.body.features.map((feature: { id: string }) => feature.id)).toEqual([
    '85515',
    '85516',
  ]);
  await request(app)
    .get(endpoint)
    .set('Cookie', cookie)
    .query({ bbox: '26,58,25,59', zoom: 10 })
    .expect(400);
});

test('serves versioned PMTiles byte ranges and rejects an unknown archive', async () => {
  config.ESTONIA_BASEMAP_PATH = basemapFile;
  const metadata = await request(app).get('/api/v1/map/estonia').expect(200);
  expect(metadata.body.available).toBe(true);
  const ranged = await request(app).get(metadata.body.url).set('Range', 'bytes=0-7').expect(206);
  expect(ranged.headers['content-range']).toBe(`bytes 0-7/${metadata.body.bytes}`);
  expect(ranged.headers['cache-control']).toContain('immutable');
  await request(app).get(metadata.body.url).set('Range', 'bytes=999999999-').expect(416);
  await request(app)
    .get('/api/v1/map/estonia.pmtiles?v=' + '0'.repeat(64))
    .expect(404);
});
