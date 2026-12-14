import { expect, it, vi } from 'vitest';
import request from 'supertest';
import type { RequestHandler } from 'express';
vi.mock('../src/middleware/auth.js', async (original) => ({
  ...(await original<typeof import('../src/middleware/auth.js')>()),
  authenticate: ((req, _res, next) => {
    req.user = { id: 'routing-viewer', email: 'routing@example.invalid', displayName: 'Routing' };
    next();
  }) satisfies RequestHandler,
}));
vi.mock('../src/db/client.js', () => ({
  db: {
    city: { findMany: async () => [{ id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 }] },
  },
}));
vi.mock('../src/middleware/features.js', () => ({
  featureGates: (_req: unknown, _res: unknown, next: () => void) => next(),
}));
import fixtures from '../tests/mocks/data/v27-routing.json' with { type: 'json' };
import { createApp } from '../src/app.js';
import { CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { endpoints } from '../src/api/schemas.js';
import { dataRouter } from '../src/routes/data.js';
import express from 'express';
import { z } from 'zod';

it('rejects every undocumented case alias in both representations', async () => {
  const app = createApp();
  for (const fixture of fixtures.cases)
    for (const accept of ['application/json', CANONICAL_JSON]) {
      const response = await request(app)
        .get(fixture.path)
        .set('Accept', accept)
        .set('Cookie', 'hommik_session=' + 'a'.repeat(64));
      expect(response.status, `${fixture.path} ${accept}`).toBe(fixture.status);
      expect(response.body.error.code, fixture.path).toBe(fixture.body.error.code);
    }
});
it('keeps canonical checks on exact static paths and permits trailing slashes', async () => {
  const app = express();
  app.set('case sensitive routing', true);
  app.use('/api/v1', createContractMiddleware(endpoints), dataRouter);
  for (const path of ['/api/v1/cities', '/api/v1/cities/']) {
    const response = await request(app).get(path).set('Accept', CANONICAL_JSON);
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain(CANONICAL_JSON);
    expect(response.body.data).toHaveProperty('items');
  }
});
it('does not uppercase or lowercase parameter values while matching static segments', async () => {
  const app = express();
  app.set('case sensitive routing', true);
  app.use(
    '/api/v1',
    createContractMiddleware([
      { method: 'get', path: '/owned/:iso2', response: z.object({ iso2: z.string() }) },
    ]),
  );
  app.get('/api/v1/owned/:iso2', (req, res) => res.json({ iso2: req.params.iso2 }));
  const response = await request(app).get('/api/v1/owned/EE').set('Accept', CANONICAL_JSON);
  expect(response.status).toBe(200);
  expect(response.body.data.iso2).toBe('EE');
  expect((await request(app).get('/api/v1/OWNED/EE')).status).toBe(404);
});
