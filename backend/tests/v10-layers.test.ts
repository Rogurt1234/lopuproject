import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { writeFile } from 'node:fs/promises';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import {
  collectionSchema,
  layerUnavailableReasonSchema,
  type GeoFeature,
} from '../src/api/v4-types.js';
import { unavailableLayerReasons } from '../src/services/maps/availability.js';
import { layerCollection } from '../src/services/maps/layers.js';
import { replaceTraffic, trafficPositions } from '../src/services/maps/traffic.js';
import fixture from '../tests/mocks/data/v10-layers.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  saved = {
    FIRMS_MAP_KEY: config.FIRMS_MAP_KEY,
    AISSTREAM_KEY: config.AISSTREAM_KEY,
    OPENSKY_LICENSED: config.OPENSKY_LICENSED,
  },
  network = vi.fn<typeof fetch>();
beforeAll(async () => {
  vi.stubGlobal('fetch', network.mockRejectedValue(new Error('Map tests are deterministic')));
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  Object.assign(config, saved);
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('explains unavailable sources in both interface languages without leaking provider errors', () => {
  const state = {
    id: 'aisstream' as const,
    name: 'AISStream',
    attribution: 'AISStream',
    licenseUrl: 'https://aisstream.io/documentation',
    configured: false,
    available: false,
    lastAttemptAt: null,
    lastSuccessAt: null,
    lastError: 'KEY_NOT_CONFIGURED',
  };
  expect(unavailableLayerReasons([state])).toEqual([fixture.missingKeyReason]);
  expect(unavailableLayerReasons([{ ...state, available: true }])).toEqual(
    fixture.availableReasons,
  );
  for (const [configured, lastAttemptAt, lastError, expected] of [
    [false, null, 'LICENSE_REQUIRED', 'LICENSE_REQUIRED'],
    [false, null, 'SOURCE_NOT_SELECTED', 'SOURCE_NOT_SELECTED'],
    [true, null, null, 'NOT_FETCHED'],
    [true, new Date().toISOString(), 'provider secret=must-not-leak', 'UPSTREAM_FAILED'],
  ] as const) {
    const reason = unavailableLayerReasons([
      { ...state, configured, lastAttemptAt, lastError },
    ])[0]!;
    expect(layerUnavailableReasonSchema.safeParse(reason).success).toBe(true);
    expect(reason.code).toBe(expected);
    expect(JSON.stringify(reason)).not.toContain('must-not-leak');
  }
});
it('returns missing-key and permission reasons directly in the public layer catalog', async () => {
  const credentials = {
    FIRMS_MAP_KEY: config.FIRMS_MAP_KEY,
    AISSTREAM_KEY: config.AISSTREAM_KEY,
    OPENSKY_LICENSED: config.OPENSKY_LICENSED,
  };
  try {
    Object.assign(config, {
      FIRMS_MAP_KEY: '',
      AISSTREAM_KEY: '',
      OPENSKY_LICENSED: false,
    });
    const response = await viewerRequest(app).get('/api/v1/layers').expect(200);
    const layers = response.body.layers as {
      id: string;
      name_et: string;
      name_en: string;
      available: boolean;
      unavailableReasons: unknown[];
    }[];
    expect(layers).toHaveLength(11);
    expect(layers.every((layer) => layer.name_et.length > 0 && layer.name_en.length > 0)).toBe(
      true,
    );
    expect(layers.find((layer) => layer.id === 'ships')).toMatchObject({
      available: false,
      unavailableReasons: [fixture.missingKeyReason],
    });
    expect(layers.find((layer) => layer.id === 'flights')).toMatchObject({
      available: false,
      unavailableReasons: [{ sourceId: 'opensky', code: 'LICENSE_REQUIRED' }],
    });
    expect(layers.find((layer) => layer.id === 'wildfires')).toMatchObject({
      available: false,
      unavailableReasons: [{ sourceId: 'firms', code: 'KEY_NOT_CONFIGURED' }],
    });
    expect(network).not.toHaveBeenCalled();
  } finally {
    Object.assign(config, credentials);
  }
});
it('keeps storage truncation visible after a large stored query becomes one grid cell', async () => {
  const base = await db.geoEvent.findFirstOrThrow({ where: { layer: 'earthquakes' } }),
    now = new Date(),
    rows = Array.from({ length: 25000 }, (_, i) => ({
      ...base,
      id: 'v10-query-' + i,
      externalId: String(i),
      geometry: { type: 'Point', coordinates: [10, 10] },
      lat: 10,
      lon: 10,
      minLat: 10,
      maxLat: 10,
      minLon: 10,
      maxLon: 10,
      startedAt: new Date(+now - 3600000),
      endedAt: new Date(+now + 86400000),
      updatedAt: now,
      expiresAt: new Date(+now + 86400000),
    }));
  const query = vi.spyOn(db.geoEvent, 'findMany').mockResolvedValueOnce(rows);
  try {
    const result = collectionSchema.parse(await layerCollection('earthquakes', { zoom: 0 }));
    expect(result.features).toHaveLength(1);
    expect(result.total).toBe(25000);
    expect(result.truncated).toBe(true);
    expect(result.features[0]!.properties.data.count).toBe(25000);
  } finally {
    query.mockRestore();
  }
});
it('serves complete global ship and flight grids over HTTP for fifty thousand fixture positions', async () => {
  const original = {
      ships: [...trafficPositions('ships').values()],
      flights: [...trafficPositions('flights').values()],
    },
    now = new Date().toISOString(),
    results = [];
  try {
    for (const layer of ['ships', 'flights'] as const) {
      const points: GeoFeature[] = Array.from({ length: 50000 }, (_, i) => ({
        type: 'Feature',
        id: `load-test:${layer}:${i}`,
        geometry: {
          type: 'Point',
          coordinates: [-179 + (i % 358), (Math.floor(i / 358) % 160) - 80],
        },
        properties: {
          id: `load-test:${layer}:${i}`,
          layer,
          title: 'Synthetic load-test position',
          severity: 0,
          startedAt: now,
          updatedAt: now,
          source: 'load-test-fixture',
          sourceUrl: 'https://example.test/traffic',
          data: { type: i % 2 ? 'cargo' : 'other' },
        },
      }));
      replaceTraffic(layer, points);
      for (const zoom of [0, 4]) {
        const samples: number[] = [];
        for (let i = 0; i < (process.env.RECORD_MAP_LOAD === 'true' ? 11 : 1); i++) {
          const start = performance.now(),
            response = await viewerRequest(app)
              .get(`/api/v1/layers/${layer}?zoom=${zoom}`)
              .expect(200),
            collection = collectionSchema.parse(response.body);
          if (i > 0 || process.env.RECORD_MAP_LOAD !== 'true')
            samples.push(performance.now() - start);
          expect(collection.total).toBe(50000);
          expect(
            collection.features.reduce((sum, f) => sum + Number(f.properties.data.count ?? 0), 0),
          ).toBe(50000);
          expect(collection.truncated).toBe(false);
          expect(collection.features.length).toBeLessThan(5000);
        }
        samples.sort((a, b) => a - b);
        results.push({
          layer,
          zoom,
          positions: 50000,
          samplesMs: samples.map((n) => Math.round(n * 100) / 100),
          p95Ms: Math.round(samples[Math.ceil(samples.length * 0.95) - 1]! * 100) / 100,
        });
      }
    }
    if (process.env.RECORD_MAP_LOAD === 'true') {
      await writeFile(
        'verification/map-load-v10.json',
        JSON.stringify(
          {
            recordedAt: new Date().toISOString(),
            mode: 'isolated mock fixture benchmark',
            transport: 'Express HTTP via Supertest, including response validation',
            zooms: [0, 4],
            targetP95Ms: 300,
            results,
          },
          null,
          2,
        ) + '\n',
      );
      expect(results.every((result) => result.p95Ms < 300)).toBe(true);
    }
  } finally {
    replaceTraffic('ships', original.ships);
    replaceTraffic('flights', original.flights);
  }
});
