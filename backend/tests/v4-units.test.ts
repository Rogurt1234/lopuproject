import { it, expect } from 'vitest';
import { geometrySchema, bboxSchema } from '../src/api/v4-types.js';
import {
  magnitudeSeverity,
  gdacsSeverity,
  capSeverity,
  extent,
  pointInGeometry,
  countryGeometry,
  queryBox,
  timeRange,
  flightBox,
} from '../src/services/maps/geo.js';
import {
  parseEarthquakes,
  parseNatural,
  parseDisasters,
  clusterFires,
} from '../src/services/maps/hazards.js';
import { parseCapFeed, parseEstonianWarnings } from '../src/services/maps/warnings.js';
import { parseFlights } from '../src/services/maps/flights.js';
import { parseAis } from '../src/services/maps/ais.js';
import { parseGdelt } from '../src/services/maps/conflict.js';
import { priceMatches, shouldNotify, type RuleCandidate } from '../src/services/alert-rules.js';
import { jsonStatRows } from '../src/services/signals/json-stat.js';
import { parseBoeRate, parseFedRates, nextMeeting } from '../src/services/signals/central-banks.js';
import { parseCommodity } from '../src/services/signals/commodities.js';
import { incidentAssets } from '../src/services/maps/baltic.js';
it.each([
  [0, 0],
  [4, 50],
  [8, 100],
  [20, 100],
  [-2, 0],
])('maps magnitude %s to severity %s', (input, output) =>
  expect(magnitudeSeverity(input!)).toBe(output),
);
it.each([
  ['green', 25],
  ['orange', 60],
  ['red', 90],
])('maps GDACS %s', (input, output) => expect(gdacsSeverity(String(input))).toBe(output));
it.each([
  ['Minor', 25],
  ['Moderate', 50],
  ['Severe', 75],
  ['Extreme', 100],
])('maps CAP %s', (input, output) => expect(capSeverity(String(input))).toBe(output));
it('rejects invalid GeoJSON and viewport bounds', () => {
  for (const value of [
    { type: 'Point', coordinates: [181, 0] },
    {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      ],
    },
    { type: 'Point', coordinates: [0, NaN] },
  ])
    expect(geometrySchema.safeParse(value).success).toBe(false);
  expect(bboxSchema.safeParse([1, 2, 1, 3]).success).toBe(false);
  expect(() => queryBox('bad')).toThrow();
  expect(flightBox()).toEqual([-180, -90, 180, 90]);
  expect(flightBox([-180, -90, 180, 90])).toEqual([-180, -90, 180, 90]);
  expect(
    extent({
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [1, 2],
            [3, 2],
            [3, 4],
            [1, 2],
          ],
        ],
      ],
    }),
  ).toEqual([1, 2, 3, 4]);
  expect(pointInGeometry([25, 58.5], countryGeometry('EE')!)).toBe(true);
  expect(pointInGeometry([0, 0], countryGeometry('EE')!)).toBe(false);
  expect(() => timeRange({ from: '2026-02-30' })).toThrow();
  expect(() => timeRange({ from: '2026-02-30T12:00:00Z' })).toThrow();
  expect(() => timeRange({ from: '2026-11-30T12:00:00' })).toThrow();
  expect(() => timeRange({ from: '2026-12-02', to: '2026-12-01' })).toThrow();
});
it('normalises USGS depth without making GeoJSON positions three dimensional', () => {
  const [quake] = parseEarthquakes({
    type: 'FeatureCollection',
    features: [
      {
        id: 'eq',
        geometry: { type: 'Point', coordinates: [25, 59, 12] },
        properties: {
          title: 'quake',
          mag: 4,
          time: 100000,
          updated: 101000,
          url: 'https://usgs.gov/',
        },
      },
    ],
  });
  expect(quake!.geometry).toEqual({ type: 'Point', coordinates: [25, 59] });
  expect(quake!.data.depthKm).toBe(12);
});
it('uses the latest EONET location while retaining event start and original source', () => {
  const [event] = parseNatural({
    events: [
      {
        id: 'a',
        title: 'Fire',
        link: 'https://eonet.gsfc.nasa.gov/',
        closed: null,
        categories: [{ id: 'wildfires', title: 'Wildfires' }],
        sources: [{ id: 'x', url: 'https://nasa.gov/' }],
        geometry: [
          { date: '2026-01-01', type: 'Point', coordinates: [1, 2] },
          { date: '2026-01-02', type: 'Point', coordinates: [3, 4] },
        ],
      },
    ],
  });
  expect(event!.geometry).toEqual({ type: 'Point', coordinates: [3, 4] });
  expect(event!.severity).toBe(60);
  expect(event!.startedAt.toISOString()).toContain('2026-01-01');
});
it('parses GDACS tiers and ignores rows without identifiers', () => {
  const rows = parseDisasters({
    type: 'FeatureCollection',
    features: [
      {
        geometry: { type: 'Point', coordinates: [1, 2] },
        properties: {
          eventid: 1,
          eventtype: 'EQ',
          name: 'Earthquake',
          alertlevel: 'Red',
          fromdate: '2026-01-01',
          todate: '2026-01-03',
          url: { report: 'https://gdacs.org/report' },
        },
      },
      { geometry: { type: 'Point', coordinates: [1, 2] }, properties: {} },
    ],
  });
  expect(rows).toHaveLength(1);
  expect(rows[0]!.severity).toBe(90);
});
it('clusters FIRMS detections by day and quarter-degree cell', () => {
  const data =
    'latitude,longitude,acq_date,acq_time,frp,confidence\n59.01,25.01,2026-01-01,0130,10,n\n59.02,25.02,2026-01-01,0200,20,h\n60,26,2026-01-01,0300,5,n';
  const rows = clusterFires(data);
  expect(rows).toHaveLength(2);
  expect(rows[0]!.data.detectionCount).toBe(2);
  expect(rows[0]!.data.maxFrpMw).toBe(20);
  expect(rows[0]!.severity).toBeGreaterThan(rows[1]!.severity);
});
it('parses CAP coordinates and retains future onset separately from issue time', () => {
  const xml =
    '<feed><entry><id>https://meteoalarm.org/test</id><title>Wind</title><updated>2026-01-01T00:00:00Z</updated><onset>2026-01-02T00:00:00Z</onset><expires>2026-01-03T00:00:00Z</expires><severity>Severe</severity><status>Actual</status><polygon>58,24 59,24 59,25 58,24</polygon></entry></feed>';
  const [row] = parseCapFeed(xml, 'EE');
  expect(row!.severity).toBe(75);
  expect(row!.startedAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
  expect(row!.data.onset).toBe('2026-01-02T00:00:00Z');
  expect(row!.geometry.type).toBe('MultiPolygon');
  expect(() => parseCapFeed('<!DOCTYPE foo><feed/>')).toThrow();
  expect(parseEstonianWarnings('<warnings/>')).toEqual([]);
  expect(() => parseEstonianWarnings('<!ENTITY x><warnings/>')).toThrow();
});
it('does not expose out-of-box or old aircraft positions', () => {
  const rows = parseFlights(
    {
      time: Math.floor(Date.now() / 1000),
      states: [
        [
          'abc',
          ' TEST ',
          'Estonia',
          Math.floor(Date.now() / 1000),
          null,
          25,
          59.5,
          null,
          false,
          null,
          null,
          null,
          null,
          null,
          '7700',
        ],
        ['old', null, null, Math.floor(Date.now() / 1000) - 301, null, 25, 59.5],
        ['far', null, null, Math.floor(Date.now() / 1000), null, 0, 0],
      ],
    },
    [24, 59, 26, 61],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]!.title).toBe('TEST');
  expect(rows[0]!.severity).toBe(90);
});
it('validates AIS MMSI, positions, metadata and UTC timestamps', () => {
  const value = {
    MessageType: 'PositionReport',
    MetaData: { MMSI: 276000001, ShipName: ' TEST ', time_utc: new Date().toISOString() },
    Message: { PositionReport: { Latitude: 59.7, Longitude: 25, Sog: 12, Cog: 90 } },
  };
  expect(parseAis(value)?.position?.speed).toBe(12);
  expect(parseAis({ ...value, MetaData: { MMSI: 1 } })).toBeNull();
  expect(
    parseAis({ ...value, Message: { PositionReport: { Latitude: 91, Longitude: 0 } } }),
  ).toBeNull();
  expect(
    parseAis({
      MessageType: 'ShipStaticData',
      MetaData: { MMSI: 276000001 },
      Message: { ShipStaticData: { Type: 70, Name: 'Cargo' } },
    })?.shipType,
  ).toBe(70);
});
it('maps GDELT FIPS to countries and accepts only conflict root codes', () => {
  const cells = Array<string>(61).fill('');
  cells[0] = 'event';
  cells[28] = '19';
  cells[53] = 'EN';
  cells[59] = '20261130120000';
  cells[60] = 'https://news.err.ee/test';
  expect(parseGdelt(cells.join('\t'))[0]?.iso2).toBe('EE');
  cells[28] = '4';
  expect(parseGdelt(cells.join('\t'))).toEqual([]);
});
it('notifies once per active condition and again only after rearm or severity-band increase', () => {
  const c: RuleCandidate = {
    key: 'x',
    title: 'x',
    body: 'x',
    severity: 65,
    matched: true,
    data: {},
  };
  expect(shouldNotify(null, c, 50)).toBe(true);
  expect(shouldNotify({ active: true, severity: 60 }, c, 50)).toBe(false);
  expect(shouldNotify({ active: false, severity: 60 }, c, 50)).toBe(true);
  expect(shouldNotify({ active: true, severity: 60 }, { ...c, severity: 85 }, 50)).toBe(true);
  expect(shouldNotify(null, { ...c, matched: false }, 0)).toBe(false);
  expect(shouldNotify(null, c, 70)).toBe(false);
  expect(priceMatches(-5, 0, 'below')).toBe(true);
  expect(priceMatches(10, 10, 'above')).toBe(false);
});
it('flattens sparse multidimensional JSON-stat values in dimension order', () => {
  const rows = jsonStatRows({
    class: 'dataset',
    id: ['FLOW', 'time'],
    size: [2, 2],
    dimension: {
      FLOW: { category: { index: { EXP: 0, IMP: 1 } } },
      time: { category: { index: ['a', 'b'] } },
    },
    value: { 0: 1, 3: 4 },
  });
  expect(rows).toEqual([
    { dimensions: { FLOW: 'EXP', time: 'a' }, value: 1 },
    { dimensions: { FLOW: 'EXP', time: 'b' }, value: null },
    { dimensions: { FLOW: 'IMP', time: 'a' }, value: null },
    { dimensions: { FLOW: 'IMP', time: 'b' }, value: 4 },
  ]);
});
it('parses official bank levels and announcement dates', () => {
  expect(parseBoeRate('<table><tr><td>05 Nov 26</td><td>4.00</td></tr></table>')[0]!.ratePct).toBe(
    4,
  );
  expect(
    parseFedRates(
      '<h4>2026</h4><table><tr><td>September 17</td><td>25</td><td>0</td><td>3.75-4.00</td></tr></table>',
    )[1]!.ratePct,
  ).toBe(4);
  expect(
    nextMeeting(
      '<dt>17/12/2026</dt><dd>Governing Council monetary policy meeting Day 2</dd>',
      'ecb',
      new Date('2026-11-30'),
    ),
  ).toBe('2026-12-17');
  expect(nextMeeting('Next due: 17 December 2026', 'boe', new Date('2026-11-30'))).toBe(
    '2026-12-17',
  );
  expect(
    nextMeeting(
      '2026 FOMC Meetings <div class="fomc-meeting__month">December</div><div class="fomc-meeting__date">8-9</div>',
      'fed',
      new Date('2026-11-30'),
    ),
  ).toBe('2026-12-09');
  expect(() => parseFedRates('<html/>')).toThrow();
  expect(() => parseBoeRate('<html/>')).toThrow();
});
it('computes futures change with explicit quoted currency', () => {
  expect(
    parseCommodity({
      chart: {
        result: [
          {
            meta: {
              regularMarketPrice: 110,
              regularMarketTime: 1700000000,
              currency: 'EUR',
              previousClose: 100,
            },
          },
        ],
      },
    }).changePct,
  ).toBeCloseTo(10);
  expect(() => parseCommodity({ chart: { result: null } })).toThrow();
});
it('requires incident vocabulary as well as an asset name', () => {
  expect(incidentAssets('Estlink 2 cable fault')).toEqual(['estlink-2']);
  expect(incidentAssets('Estlink 2 capacity increases')).toEqual([]);
  expect(incidentAssets('Balticconnector damage')).toEqual(['balticconnector']);
});
