import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { zipSync, strToU8 } from 'fflate';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { loadDailyFixtures } from '../tests/mocks/v10-daily.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { dailyEndpoints } from '../src/api/daily-types.js';
import {
  gtfsServiceTime,
  serviceRuns,
  importNationalGtfs,
  transitStatus,
  nationalDepartures,
} from '../src/services/daily/national-transit.js';
import { parseAirport } from '../src/services/daily/airport.js';
import { parseRoadSection, roadCoordinates } from '../src/services/daily/roads.js';
import { parseKp, parseNowcast } from '../src/services/daily/nature.js';
import { radarBudget, radarDocumentSchema } from '../src/services/daily/radar.js';
import { publicHolidays } from '../src/services/daily/holidays.js';
import { evaluateAlertRules } from '../src/services/alert-rules.js';
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  mode = config.MOCK_MODE;
let userId = '';
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
  const r = await owner
    .post('/api/v1/auth/register')
    .send({
      email: 'v10-daily@hommik.test',
      displayName: 'Daily',
      password: 'Daily-Test!Cedar_River_5294',
    })
    .expect(201);
  userId = r.body.user.id as string;
}, 60000);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  config.MOCK_MODE = true;
});
afterAll(async () => {
  config.MOCK_MODE = mode;
  await db.$disconnect();
});
it('serves every new JSON endpoint from explicit mock observations and validates its exact response', async () => {
  const network = vi.fn<typeof fetch>().mockRejectedValue(new Error('No external network in mock'));
  vi.stubGlobal('fetch', network);
  for (const endpoint of dailyEndpoints.filter((row) => !row.binary)) {
    const r = await owner.get('/api/v1' + endpoint.path).expect(200);
    expect(endpoint.response!.safeParse(r.body), endpoint.path).toMatchObject({ success: true });
  }
  expect(network).not.toHaveBeenCalled();
  const radar = await owner.get('/api/v1/weather/radar').expect(200),
    frame = radar.body.frames[0] as { tileUrl: string };
  const tile = await owner
    .get(frame.tileUrl.replace('{z}', '0').replace('{x}', '0').replace('{y}', '0'))
    .expect(200)
    .expect('Content-Type', /image\/png/);
  expect((tile.body as Buffer).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});
it('supports national stop search, static departures and account-owned favourite stops', async () => {
  const stops = await owner.get('/api/v1/transport/stops?q=Kaubamaja').expect(200);
  expect(stops.body.stops.some((row: { id: string }) => row.id === 'gtfs:fixture-tartu')).toBe(
    true,
  );
  const r = await owner.get('/api/v1/transport/departures?stopId=gtfs:fixture-tartu').expect(200);
  expect(r.body.departures[0]).toMatchObject({ mode: 'bus', realtime: false, delaySeconds: 0 });
  expect(r.body.departures[0].expectedAt).toBe(r.body.departures[0].scheduledAt);
  await owner.post('/api/v1/me/stops').send({ stopId: 'gtfs:fixture-tartu' }).expect(201);
  expect((await owner.get('/api/v1/me/stops')).body.stops).toContainEqual(
    expect.objectContaining({ id: 'gtfs:fixture-tartu' }),
  );
  await request(app).get('/api/v1/me/stops').expect(401);
  await owner.delete('/api/v1/me/stops/gtfs:fixture-tartu').expect(204);
});
it('rejects invalid coordinates, stop IDs, dates and nonadvertised radar frames', async () => {
  for (const path of [
    '/weather/nowcast?lat=59',
    '/weather/nowcast?lat=91&lon=2',
    '/weather/radar/tiles/1/8/0/0.png',
    '/weather/radar/tiles/1/0/1/0.png',
    '/calendar/holidays?year=2500',
    '/transport/departures?stopId=../secret',
  ])
    await owner.get('/api/v1' + path).expect(400);
  await owner.get('/api/v1/weather/radar/tiles/1/0/0/0.png').expect(404);
  await owner.get('/api/v1/weather/nature?city=unknown').expect(404);
  const ferry = await owner.get('/api/v1/transport/ferries?date=2000-01-01').expect(410);
  expect(ferry.body).toMatchObject({
    error: { code: 'FEATURE_REMOVED' },
  });
});
it('uses GTFS noon-minus-twelve service time across DST and supports >24:00', () => {
  expect(gtfsServiceTime('2026-03-29', '06:00:00').toISOString()).toBe('2026-03-29T03:00:00.000Z');
  expect(gtfsServiceTime('2026-10-25', '06:00:00').toISOString()).toBe('2026-10-25T04:00:00.000Z');
  expect(gtfsServiceTime('2026-12-01', '25:30:00').toISOString()).toBe('2026-12-01T23:30:00.000Z');
  expect(() => gtfsServiceTime('2026-12-01', '48:00:00')).toThrow();
  expect(() => gtfsServiceTime('bad', '12:00:00')).toThrow();
  const row = { service_id: 'a', start_date: '20260101', end_date: '20261231', tuesday: '1' },
    date = DateTime.fromISO('2026-12-01');
  expect(serviceRuns(row, date, new Map())).toBe(true);
  expect(serviceRuns(row, date, new Map([['a:20261201', false]]))).toBe(false);
  expect(serviceRuns({ service_id: 'b' }, date, new Map([['b:20261201', true]]))).toBe(true);
});
it('imports actual service dates and preserves the published generation after an invalid archive', async () => {
  const make = (stops: string) =>
    Buffer.from(
      zipSync(
        Object.fromEntries(
          Object.entries({
            'agency.txt': 'agency_id,agency_name,agency_timezone\na,Test,Europe/Tallinn\n',
            'stops.txt': stops,
            'routes.txt': 'route_id,agency_id,route_short_name,route_type\nr,a,42,3\n',
            'calendar.txt':
              'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\ns,1,1,1,1,1,1,1,20260101,20261231\n',
            'calendar_dates.txt': 'service_id,date,exception_type\ns,20261202,2\n',
            'trips.txt': 'route_id,service_id,trip_id,trip_headsign\nr,s,t,Kesklinn\n',
            'stop_times.txt':
              'trip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type\nt,25:30:00,25:30:00,v10-national,1,0\n',
          }).map(([name, value]) => [name, strToU8(value)]),
        ),
      ),
    );
  config.MOCK_MODE = false;
  const bytes = make(
      'stop_id,stop_name,stop_lat,stop_lon,stop_code\nv10-national,Põlva,58.06,27.07,1\n',
    ),
    now = new Date('2026-12-01T12:00:00Z');
  const imported = await importNationalGtfs(bytes, now);
  expect(imported.departureCount).toBe(2);
  const rows = await db.transitDeparture.findMany({
    where: { generation: imported.generation },
    orderBy: { scheduledAt: 'asc' },
  });
  expect(rows.map((row) => row.scheduledAt.toISOString())).toEqual(
    ['2026-11-30T23:30:00.000Z', '2026-12-01T23:30:00.000Z', '2026-12-03T23:30:00.000Z'].filter(
      (time) => Date.parse(time) < Date.parse('2026-12-03T22:00:00Z'),
    ),
  );
  const head = await db.transitFeed.findUniqueOrThrow({ where: { id: 'national-gtfs' } });
  await expect(
    importNationalGtfs(make('stop_id,stop_name,stop_lat,stop_lon\n'), now),
  ).rejects.toThrow('Empty national stops');
  expect(
    (await db.transitFeed.findUniqueOrThrow({ where: { id: 'national-gtfs' } })).generation,
  ).toBe(head.generation);
  config.MOCK_MODE = true;
  await loadDailyFixtures();
});
it('rejects fixture feed metadata in real mode and refuses mock loader outside mock mode', async () => {
  config.MOCK_MODE = false;
  expect((await transitStatus()).available).toBe(false);
  await expect(nationalDepartures('gtfs:fixture-tartu')).rejects.toMatchObject({
    code: 'TRANSIT_UNAVAILABLE',
  });
  await expect(loadDailyFixtures()).rejects.toThrow('explicit mock');
});
it('parses airport source dates and scheduled versus estimated time without using fetch time', () => {
  const html =
    '<ul class="js-flights-container" data-type="departures"><li>1. detsember 2026</li><li><article class="card-flight"><a class="card-flight__link" href="/flight-details/?id=123"><time datetime="00:10"><del class="card-flight__time">23:50</del><ins class="card-flight__time">00:10</ins></time><h2 class="card-flight__title">Helsinki</h2><span class="card-flight__flight-numbers">AY 1012</span><span class="card-flight__service-providers">Finnair</span><em class="card-flight__tag">Delayed</em></a></article></li></ul>';
  const result = parseAirport({ html });
  expect(result.dates).toEqual(['2026-12-01']);
  expect(result.flights[0]).toMatchObject({
    scheduledAt: '2026-12-01T21:50:00.000Z',
    estimatedAt: '2026-12-01T22:10:00.000Z',
    destination: 'Helsinki',
    number: 'AY 1012',
  });
  expect(() => parseAirport({ html: '<html>Unexpected</html>' })).toThrow('Missing airport board');
});
it('converts Estonian road coordinates and keeps closed ice roads and missing values truthful', () => {
  const p = roadCoordinates(542810, 6589236, 3301);
  expect(p.lat).toBeCloseTo(59.437, 2);
  expect(p.lon).toBeCloseTo(24.7536, 2);
  expect(() => roadCoordinates(1, 2, 123)).toThrow();
  const parsed = parseRoadSection(
    {
      spatialReference: { wkid: 4326 },
      features: [
        {
          attributes: {
            objectid: 1,
            site_name: 'Station',
            air_temp: -2,
            road_temp: null,
            measurement_time: 1796126400000,
          },
          geometry: { x: 24.75, y: 59.43 },
        },
      ],
    },
    'weather',
  );
  expect(parsed.weather[0]).toMatchObject({
    lat: 59.43,
    lon: 24.75,
    airTempC: -2,
    roadTempC: null,
  });
  const ice = parseRoadSection(
    {
      features: [
        { attributes: { objectid: 1, description: '<b>Closed</b>', isopen: 0, maxweight: 0 } },
      ],
    },
    'iceRoads',
  );
  expect(ice.iceRoads[0]).toMatchObject({
    open: false,
    maxWeightTonnes: null,
    description: 'Closed',
    updatedAt: null,
  });
});
it('bounds radar hosts, paths and shared request budgets', async () => {
  expect(
    radarDocumentSchema.safeParse({ generated: 1, host: 'http://127.0.0.1', radar: { past: [] } })
      .success,
  ).toBe(false);
  expect(
    radarDocumentSchema.safeParse({
      generated: 1,
      host: 'https://tilecache.rainviewer.com',
      radar: { past: [{ time: 1, path: '/v2/radar/../../secret' }] },
    }).success,
  ).toBe(false);
  const now = new Date('2026-12-01T12:00:00Z');
  await db.dataSourceState.update({
    where: { id: 'radar' },
    data: { requestDay: now.toISOString().slice(0, 16), requestCount: 79 },
  });
  await radarBudget(now);
  await expect(radarBudget(now)).rejects.toMatchObject({ code: 'RADAR_RATE_LIMIT' });
  await radarBudget(new Date('2026-12-01T12:01:00Z'));
});
it('parses Kp as UTC, ignores invalid/stale observations and creates one matching aurora notice', async () => {
  const parsed = parseKp(
    [
      ['time_tag', 'Kp'],
      ['2026-12-01 09:00:00.000', '5.33'],
      ['2026-11-29 09:00:00.000', '8'],
      ['bad', '1'],
    ],
    [{ time_tag: '2026-12-01T15:00:00', kp: 6, observed: 'predicted' }],
    Date.parse('2026-12-01T12:00:00Z'),
  );
  expect(parsed.current).toEqual({ time: '2026-12-01T09:00:00.000Z', kp: 5.33 });
  expect(parsed.forecast[0]?.time).toBe('2026-12-01T15:00:00.000Z');
  const rule = await owner
    .post('/api/v1/me/alert-rules')
    .send({ type: 'aurora', params: { thresholdKp: 5 }, minSeverity: 50 })
    .expect(201);
  await evaluateAlertRules(userId);
  await evaluateAlertRules(userId);
  expect(
    await db.notification.count({ where: { userId, ruleId: rule.body.rule.id as string } }),
  ).toBe(1);
});
it('does not replace missing precipitation with zero and returns twelve lawful Estonian holidays', () => {
  expect(
    parseNowcast({ minutely_15: { time: ['2026-12-01T12:00'], precipitation: [null] } }),
  ).toEqual([{ time: '2026-12-01T12:00:00.000Z', precipMm: null }]);
  expect(() =>
    parseNowcast({ minutely_15: { time: ['2026-12-01T12:00'], precipitation: [] } }),
  ).toThrow('length');
  const holidays = publicHolidays(2026, 'en');
  expect(holidays.holidays).toHaveLength(12);
  expect(holidays.holidays.find((row) => row.date === '2026-04-03')?.name).toBe('Good Friday');
  expect(holidays.holidays.find((row) => row.date === '2026-06-24')?.name).toBe('Midsummer Day');
});
