import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { mediaPath } from '../src/services/device-media.js';

const viewerRequest = authenticatedRequests();

const app = createApp(),
  original = config.MEDIA_DIR,
  key = 'b'.repeat(64);
let directory = '',
  image: Buffer;
beforeAll(async () => {
  directory = await mkdtemp(path.resolve('.test-media-http-'));
  config.MEDIA_DIR = directory;
  image = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#334455' } })
    .webp()
    .toBuffer();
  await writeFile(mediaPath(key), image);
});
afterAll(async () => {
  config.MEDIA_DIR = original;
  if (directory) {
    expect(directory.startsWith(path.resolve('.test-media-http-'))).toBe(true);
    await rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
});
it('serves a real cached thumbnail from a hidden media directory', async () => {
  const result = await viewerRequest(app)
    .get(`/api/v1/media/${key}.webp`)
    .expect(200)
    .expect('Content-Type', /image\/webp/);
  expect(result.body).toEqual(image);
  expect(result.headers['cache-control']).toContain('immutable');
});
it('supports byte ranges and returns an explicit unsatisfiable-range error', async () => {
  const result = await viewerRequest(app)
    .get(`/api/v1/media/${key}.webp`)
    .set('Range', 'bytes=0-3')
    .expect(206);
  expect(result.body.toString()).toBe('RIFF');
  const invalid = await viewerRequest(app)
    .get(`/api/v1/media/${key}.webp`)
    .set('Range', 'bytes=999999-')
    .expect(416);
  expect(invalid.body.error.code).toBe('RANGE_NOT_SATISFIABLE');
  expect(invalid.headers['cache-control']).toBe('no-store');
});
it('keeps invalid and missing thumbnail keys as JSON 404 responses', async () => {
  for (const id of ['invalid', 'c'.repeat(64)]) {
    const result = await viewerRequest(app).get(`/api/v1/media/${id}.webp`).expect(404);
    expect(result.body.error.code).toBe('MEDIA_NOT_FOUND');
  }
});
it('keeps malformed URL encoding as a JSON 400 rather than an internal error', async () => {
  const result = await viewerRequest(app).get('/api/v1/media/%E0%A4%A.webp').expect(400);
  expect(result.body.error.code).toBe('VALIDATION_ERROR');
});
