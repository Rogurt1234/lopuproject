import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { afterEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { readFile, mkdtemp, copyFile, rm } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { createHash } from 'node:crypto';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { lifecycle } from '../src/services/readiness.js';
import { basemapArchive, basemapFile } from '../src/services/basemap.js';
import { serveBasemapArchive } from '../src/routes/basemap.js';
import { errorHandler } from '../src/lib/errors.js';
import { basemapInfoSchema, basemapStyleSchema } from '../src/api/basemap.js';
import metadata from '../assets/basemap.json' with { type: 'json' };
import { listLayers } from '../src/services/maps/layers.js';
const viewerRequest = authenticatedRequests();

const app = createApp();
afterEach(() => {
  lifecycle.ready = true;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('retains static definitions internally while rejecting unauthenticated layer reads during degradation', async () => {
  lifecycle.ready = false;
  vi.spyOn(db.dataSourceState, 'findMany').mockRejectedValue(new Error('offline'));
  const auth = vi.spyOn(db.session, 'findUnique');
  await request(app)
    .get('/api/v1/layers')
    .set('Cookie', 'hommik_session=' + 'a'.repeat(64))
    .expect(401);
  await request(app).get('/api/v1/layers').expect(401);
  const result = await listLayers();
  expect(result.layers).toHaveLength(11);
  expect(
    result.layers.every(
      (row: { available: boolean; reason: string | null }) => !row.available && row.reason,
    ),
  ).toBe(true);
  expect(auth).toHaveBeenCalledTimes(1);
  await viewerRequest(app).get('/api/v1/news').expect(503);
});
it('serves style, tiles and archive with no DB or external network dependency', async () => {
  lifecycle.ready = false;
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  basemapInfoSchema.parse((await viewerRequest(app).get('/api/v1/map/basemap').expect(200)).body);
  const style = basemapStyleSchema.parse(
    (await viewerRequest(app).get('/api/v1/map/style.json').expect(200)).body,
  );
  expect(JSON.stringify(style)).not.toMatch(/https?:/);
  const header = await basemapArchive.getHeader();
  expect(header.specVersion).toBe(3);
  expect(header.maxZoom).toBe(5);
  const tile = await basemapArchive.getZxy(0, 0, 0);
  expect(new Uint8Array(tile!.data)[0]).toBe(26);
  await viewerRequest(app)
    .get('/api/v1/map/tiles/0/0/0.mvt')
    .expect(200)
    .expect('Content-Type', /mapbox-vector-tile/);
  const range = await viewerRequest(app)
    .get('/api/v1/map/world.pmtiles')
    .set('Range', 'bytes=0-126')
    .expect(206);
  expect(range.headers['content-range']).toMatch(/^bytes 0-126\//);
  const file = await readFile('assets/world.pmtiles');
  expect(file.subarray(0, 7).toString()).toBe('PMTiles');
  expect(createHash('sha256').update(file).digest('hex')).toBe(metadata.archiveSha256);
});
it('rejects invalid coordinates and archive ranges as explicit client errors', async () => {
  await viewerRequest(app).get('/api/v1/map/tiles/0/2/0.mvt').expect(400);
  await viewerRequest(app)
    .get('/api/v1/map/world.pmtiles')
    .set('Range', 'bytes=999999999-')
    .expect(416);
});
it('serves the fixed archive when its installation directory is hidden', async () => {
  const directory = await mkdtemp(path.resolve('.test-basemap-'));
  try {
    const file = path.join(directory, 'world.pmtiles');
    await copyFile(basemapFile, file);
    const isolated = express().get('/world.pmtiles', serveBasemapArchive(file));
    isolated.use(errorHandler);
    const result = await request(isolated)
      .get('/world.pmtiles')
      .set('Range', 'bytes=0-6')
      .expect(206);
    expect(result.headers['content-length']).toBe('7');
    expect(result.headers['content-range']).toMatch(/^bytes 0-6\//);
    await request(isolated).get('/world.pmtiles').set('Range', 'bytes=999999999-').expect(416);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
