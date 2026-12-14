import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler, AppError } from '../src/lib/errors.js';
import { UpstreamError } from '../src/lib/http.js';
import { CircuitOpen } from '../src/lib/circuit.js';
import { Prisma } from '@prisma/client';
it.each([
  ['P2025', '', 404, 'NOT_FOUND'],
  ['P2003', '', 409, 'CONFLICT'],
  ['P2028', '', 503, 'DATABASE_UNAVAILABLE'],
  ['P2010', '08006', 503, 'DATABASE_UNAVAILABLE'],
  ['P2010', '42601', 500, 'INTERNAL_ERROR'],
] as const)(
  'distinguishes Prisma %s/%s from an application bug',
  async (code, native, status, expectedCode) => {
    const app = express();
    app.get('/', () => {
      throw new Prisma.PrismaClientKnownRequestError('isolated test failure', {
        code,
        clientVersion: '6.19.0',
        meta: { code: native },
      });
    });
    app.use(errorHandler);
    const response = await request(app).get('/');
    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(expectedCode);
  },
);
describe('dependency errors cannot become empty or unhandled 500 responses', () => {
  const errors = [
    new UpstreamError('provider.example'),
    new CircuitOpen('provider.example'),
    new DOMException('timeout', 'TimeoutError'),
    Object.assign(new Error('disk full'), { code: 'ENOSPC' }),
    new TypeError('fetch failed', {
      cause: Object.assign(new Error('closed'), { code: 'ECONNRESET' }),
    }),
  ];
  for (const [index, error] of errors.entries())
    it('returns a specific JSON 503 for dependency failure ' + index, async () => {
      const app = express();
      app.get('/', () => {
        throw error;
      });
      app.use(errorHandler);
      const result = await request(app).get('/');
      expect(result.status).toBe(503);
      expect(result.body.error.code).toMatch(/^(UPSTREAM_UNAVAILABLE|DISK_LOW)$/);
    });
  it('reserves JSON 500 for an actual bug and keeps serving subsequent requests', async () => {
    const app = express();
    app.get('/bug', () => {
      throw new Error('test bug');
    });
    app.get('/ok', (_req, res) => res.json({ ok: true }));
    app.use(errorHandler);
    expect((await request(app).get('/bug')).body.error.code).toBe('INTERNAL_ERROR');
    expect((await request(app).get('/ok')).status).toBe(200);
  });
  it('preserves explicit configuration and ownership errors', async () => {
    const app = express();
    app.get('/', () => {
      throw new AppError(503, 'NOT_CONFIGURED', 'Missing FIRMS_MAP_KEY');
    });
    app.use(errorHandler);
    expect((await request(app).get('/')).body.error).toEqual({
      code: 'NOT_CONFIGURED',
      message: 'Missing FIRMS_MAP_KEY',
    });
  });
});
