import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { monitoredJob, healthStatus, recordUpstream } from '../src/services/monitoring.js';
import { endpoints } from '../src/api/schemas.js';
import SwaggerParser from '@apidevtools/swagger-parser';
import { readFile } from 'node:fs/promises';
import { parse as parseYaml } from 'yaml';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  admin = request.agent(app).set('Origin', 'http://localhost:5173'),
  ordinary = request.agent(app).set('Origin', 'http://localhost:5173');
let cookie = '';
beforeAll(async () => {
  await seed();
  await loadFixtures();
  config.ADMIN_EMAILS = ['admin@hommik.test'];
  const login = await admin
    .post('/api/v1/auth/register')
    .send({ email: 'admin@hommik.test', password: 'a-private-test-password', displayName: 'Admin' })
    .expect(201);
  cookie = String(login.headers['set-cookie']).split(';')[0]!;
  await db.user.update({
    where: { email: 'admin@hommik.test' },
    data: { role: 'admin', emailVerified: true },
  });
  await ordinary
    .post('/api/v1/auth/register')
    .send({
      email: 'ordinary@hommik.test',
      password: 'a-private-test-password',
      displayName: 'Ordinary',
    })
    .expect(201);
}, 60000);
afterAll(async () => {
  vi.restoreAllMocks();
  await db.$disconnect();
});
describe('operations, schema documentation and monitoring', () => {
  it('generates OpenAPI 3.1 for every API route from runtime Zod definitions', async () => {
    const result = await viewerRequest(app).get('/api/openapi.json').expect(200);
    expect(result.body.openapi).toBe('3.1.0');
    const documented = Object.entries(result.body.paths as Record<string, object>).flatMap(
      ([path, methods]) => Object.keys(methods).map((method) => method + ' ' + path),
    );
    const expected = [
      ...endpoints.map(
        (endpoint) =>
          endpoint.method + ' /api/v1' + endpoint.path.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, '{$1}'),
      ),
      ...[
        '/health',
        '/live',
        '/ready',
        '/health/ready',
        '/health/startup',
        '/metrics',
        '/api/openapi.json',
      ].map((path) => 'get ' + path),
    ];
    expect(documented.sort()).toEqual(expected.sort());
    await SwaggerParser.validate(result.body);
    expect(
      result.body.paths['/api/v1/electricity'].get.responses['200'].content['application/json']
        .schema.properties.prices.items.properties.priceCentsKwhWithVat.type,
    ).toBe('number');
    await viewerRequest(app).get('/api/docs/').expect(200).expect('Content-Type', /html/);
  });
  it('keeps Docker Compose and CI configurations parseable', async () => {
    const compose: unknown = parseYaml(await readFile('../docker-compose.yml', 'utf8'), {
        merge: true,
      }),
      workflow: unknown = parseYaml(await readFile('../.github/workflows/backend.yml', 'utf8'));
    expect(compose).toHaveProperty('services.postgres');
    expect(compose).toHaveProperty('services.api.depends_on.postgres.condition', 'service_healthy');
    expect(workflow).toHaveProperty('jobs.full.steps');
    expect(workflow).toHaveProperty('jobs.slow.steps');
  });
  it('records job completion and sanitized failure and limits admin access', async () => {
    expect(await monitoredJob('success-test', async () => 42)).toBe(42);
    await expect(
      monitoredJob('failure-test', async () => {
        throw new Error('private-secret-value');
      }),
    ).rejects.toThrow();
    await request(app).get('/api/v1/admin/jobs').expect(401);
    await ordinary.get('/api/v1/admin/jobs').expect(403);
    const result = await admin.get('/api/v1/admin/jobs?limit=10').expect(200);
    expect(result.body.jobs.some((job: { status: string }) => job.status === 'success')).toBe(true);
    expect(JSON.stringify(result.body)).not.toContain('private-secret-value');
    const health = await viewerRequest(app).get('/health').expect(200);
    expect(health.body.database).toBe('ok');
    expect(health.body.lastSuccessfulJobAt).not.toBeNull();
  });
  it('tracks every upstream by host and preserves its last successful timestamp', async () => {
    await recordUpstream('verified.example', true);
    const first = await db.upstreamStatus.findUniqueOrThrow({
      where: { name: 'verified.example' },
    });
    await recordUpstream('verified.example', false);
    const result = await healthStatus();
    expect(result.upstreams.find((row) => row.name === 'verified.example')).toEqual({
      name: 'verified.example',
      status: 'stale',
      lastSuccessAt: first.lastSuccessAt!.toISOString(),
    });
    const failure = vi
      .spyOn(db, '$queryRaw')
      .mockRejectedValueOnce(new Error('Database unavailable'));
    const unavailable = await viewerRequest(app).get('/health').expect(503);
    expect(unavailable.body.database).toBe('error');
    failure.mockRestore();
  });
  it('limits IP and user requests before expensive processing and limits body size', async () => {
    const originalIp = config.API_RATE_LIMIT,
      originalUser = config.USER_RATE_LIMIT;
    config.API_RATE_LIMIT = 1;
    const limited = createApp();
    config.API_RATE_LIMIT = originalIp;
    await request(limited).get('/api/v1/public/intro').expect(200);
    await request(limited).get('/api/v1/public/intro').expect(429);
    config.USER_RATE_LIMIT = 2;
    const userLimited = createApp();
    config.USER_RATE_LIMIT = originalUser;
    for (let i = 0; i < 2; i++)
      await request(userLimited).get('/api/v1/auth/me').set('Cookie', cookie).expect(200);
    await request(userLimited).get('/api/v1/auth/me').set('Cookie', cookie).expect(429);
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'x'.repeat(70000) })
      .expect(413);
  });
});
