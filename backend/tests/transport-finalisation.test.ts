import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { loadTransportFixtures } from './mocks/v38-transport.js';
import { writeCache } from '../src/services/cache.js';
import { parseTallinnVehicles, walkingEstimate } from '../src/services/transport-live.js';
import { subscribedTo } from '../src/services/stream-topics.js';
import { airportStatus } from '../src/services/daily/airport.js';
import { gtfsTransportType } from '../src/services/daily/route-catalog.js';
import {
  nearbyStopsSchema,
  transportVehiclesSchema,
  transportDeparturesSchema,
  transportShapeSchema,
} from '../src/api/transport-types.js';
import { retiredOperations } from '../src/api/retired-operations.js';
import fixture from '../tests/mocks/data/v38-transport.json' with { type: 'json' };
const viewer = authenticatedRequests(),
  app = createApp();
beforeAll(async () => {
  await seed();
  await loadFixtures();
  await loadTransportFixtures('real');
}, 60000);
afterAll(async () => {
  await db.$disconnect();
});
it.each(retiredOperations)(
  'requires authentication and returns a permanent tombstone for %s',
  async (path) => {
    await request(app)
      .get('/api/v1' + path)
      .expect(401);
    const result = await viewer(app)
      .get('/api/v1' + path + '?old=ignored')
      .expect(410);
    expect(result.body.error.code).toBe('FEATURE_REMOVED');
  },
);
it('serves the transport results from a published route catalogue and cached GPS data', async () => {
  await writeCache(
    'transport:vehicles:v38',
    fixture.operations['GET /transport/vehicles'].response.vehicles,
    60000,
  );
  const network = vi.fn<typeof fetch>().mockRejectedValue(new Error('No external network'));
  vi.stubGlobal('fetch', network);
  try {
    nearbyStopsSchema.parse(
      (await viewer(app).get('/api/v1/transport/stops/nearby?lat=59.437&lon=24.7536').expect(200))
        .body,
    );
    transportVehiclesSchema.parse(
      (await viewer(app).get('/api/v1/transport/vehicles').expect(200)).body,
    );
    const example = fixture.operations['GET /transport/lines/:id/shape'].response;
    transportShapeSchema.parse(
      (
        await viewer(app)
          .get('/api/v1/transport/lines/' + encodeURIComponent(example.line.id) + '/shape')
          .expect(200)
      ).body,
    );
    const batch = transportDeparturesSchema.parse(
      (await viewer(app).get('/api/v1/transport/departures?stopIds=1627').expect(200)).body,
    );
    expect(batch.stops[0]!.walking).toMatchObject({
      origin: null,
      minutes: null,
      reason: 'ORIGIN_REQUIRED',
    });
    expect(batch.stops[0]!.departures.every((row) => row.leaveIn === null)).toBe(true);
    expect(network).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
it('persists account-owned favourite filters and preserves an omitted filter', async () => {
  await viewer(app)
    .post('/api/v1/me/stops')
    .send({ stopId: '1627', lineIds: ['line:18'], directionIds: ['0'] })
    .expect(201);
  const updated = await viewer(app)
    .put('/api/v1/me/stops/1627')
    .send({ lineIds: ['line:20'] })
    .expect(200);
  expect(updated.body.stop).toMatchObject({ lineIds: ['line:20'], directionIds: ['0'] });
  await viewer(app).post('/api/v1/me/stops').send({ stopId: '1627' }).expect(201);
  const saved = await viewer(app).get('/api/v1/me/stops').expect(200);
  expect(saved.body.stops).toContainEqual(
    expect.objectContaining({ id: '1627', lineIds: ['line:20'], directionIds: ['0'] }),
  );
  await viewer(app).delete('/api/v1/me/stops/1627').expect(204);
});
it.each([
  '/transport/stops/nearby?lat=91&lon=24',
  '/transport/stops/nearby?lat=59',
  '/transport/stops/nearby?lat=59&lon=24&radius=5001',
  '/transport/departures?stopIds=1627,1627',
  '/transport/departures?stopIds=1627&stopId=1627',
  '/transport/departures?stopIds=1627&lat=59',
  '/transport/vehicles?lines=1,1',
  '/stream?topics=unknown',
])('rejects invalid interactive transport input %s', async (path) => {
  await viewer(app)
    .get('/api/v1' + path)
    .expect(400);
});
it('parses the published GPS columns without inventing timestamps, delays or next stops', () => {
  const now = '2026-12-05T06:00:00.000Z';
  const rows = parseTallinnVehicles(
    '2,18,24753600,59437000,35,180,vehicle-a,Z,123,tooltip\n3,T1,24753600,59437000,,999,vehicle-b,,,',
    [],
    now,
  );
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({
    id: 'tallinn:vehicle-a',
    type: 'bus',
    lat: 59.437,
    lon: 24.7536,
    heading: 180,
    speedKmh: 35,
    delaySeconds: null,
    nextStop: null,
    observedAt: now,
  });
  expect(rows[1]).toMatchObject({ type: 'tram', heading: null, speedKmh: null });
  expect(() => parseTallinnVehicles('HTML outage page', [])).toThrow(
    'Invalid Tallinn GPS response',
  );
});
it('estimates walking and only adds weather delay from a real snow/ice observation', () => {
  const origin = { lat: 59.437, lon: 24.7536 },
    stop = { lat: 59.442, lon: 24.7536 };
  const dry = walkingEstimate(origin, stop, { tempC: 5, precipMm: 0, code: 0 });
  const snow = walkingEstimate(origin, stop, { tempC: -2, precipMm: 1, code: 73 });
  expect(dry.distanceMeters).toBeCloseTo(723, -1);
  expect(dry.minutes).toBe(Math.ceil(dry.distanceMeters! / 80));
  expect(snow.minutes).toBe(Math.ceil((dry.distanceMeters! * 1.2) / 80));
  expect(walkingEstimate(origin, stop, null)).toMatchObject({
    weatherExtraMinutes: 0,
    reason: 'WEATHER_UNAVAILABLE',
  });
  expect(walkingEstimate(null, stop, null)).toMatchObject({
    minutes: null,
    distanceMeters: null,
    reason: 'ORIGIN_REQUIRED',
  });
});
it('keeps new live transport topics opt-in and separates subscribed notifications and prices', () => {
  expect(subscribedTo('transport.vehicles', null)).toBe(false);
  expect(subscribedTo('price.tick', null)).toBe(true);
  expect(subscribedTo('transport.vehicles', new Set(['vehicles']))).toBe(true);
  expect(subscribedTo('price.tick', new Set(['vehicles']))).toBe(false);
  expect(subscribedTo('notification.unread', new Set(['notifications']))).toBe(true);
});
it.each([
  ['Departed', 'Väljunud'],
  ['Estimated', 'Eeldatav'],
  ['Delayed', 'Hilineb'],
  ['Cancelled', 'Tühistatud'],
  ['Boarding', 'Pardaleminek'],
  ['Landed', 'Maandunud'],
] as const)('localises airport status %s', (en, et) => {
  expect(airportStatus(en, 'et')).toBe(et);
  expect(airportStatus(en, 'en')).toBe(en);
});
it('imports passenger rail, bus and trolley metadata but excludes ferries and aircraft', () => {
  expect(['2', '100', '109'].map(gtfsTransportType)).toEqual(['train', 'train', 'train']);
  expect(gtfsTransportType('800')).toBe('trolley');
  expect(gtfsTransportType('4')).toBeNull();
  expect(gtfsTransportType('1100')).toBeNull();
});
