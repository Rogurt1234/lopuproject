import express, { Router } from 'express';
import { expect, it } from 'vitest';
import { assertRouteCoverage } from '../src/api/route-inventory.js';
import { operationId } from '../src/api/documentation-types.js';
const document = { paths: { '/api/v1/owned/{iso2}': { get: {} } } };
const handler = (_req: express.Request, res: express.Response) => res.json({});
function owned() {
  const app = express();
  app.set('case sensitive routing', true);
  app.use('/api/v1', Router({ caseSensitive: true }).get('/owned/:iso2', handler));
  return app;
}
it('matches nested mounted paths and parameter names exactly', () => {
  expect(assertRouteCoverage(owned().router, document)).toEqual([
    { method: 'get', path: '/api/v1/owned/{iso2}' },
  ]);
  expect(operationId('get', '/api/v1/owned/{iso2}')).toBe('getApiV1OwnedByIso2');
  expect(operationId('get', '/health')).not.toBe(operationId('get', '/api/v1/health'));
});
it('rejects case-insensitive app or nested router matching', () => {
  const app = express();
  app.use('/api/v1', Router({ caseSensitive: true }).get('/owned/:iso2', handler));
  expect(() => assertRouteCoverage(app.router, document)).toThrow('router must be case-sensitive');
  expect(() =>
    assertRouteCoverage(owned().use('/api/v1', Router().get('/alias', handler)).router, document),
  ).toThrow('router must be case-sensitive');
});
it('fails for an undocumented route and an unknown router mount', () => {
  const direct = owned().get('/forgotten', handler);
  expect(() => assertRouteCoverage(direct.router, document)).toThrow('get /forgotten');
  const nested = owned().use('/hidden-prefix', Router().get('/forgotten', handler));
  expect(() => assertRouteCoverage(nested.router, document)).toThrow('unresolved router');
});
it('allows exactly the retired GET tombstones without adding them to active operations', () => {
  const app = owned().get('/api/v1/transport/ferries', handler);
  expect(assertRouteCoverage(app.router, document)).toHaveLength(1);
  expect(() =>
    assertRouteCoverage(app.post('/api/v1/transport/ferries', handler).router, document),
  ).toThrow('post /api/v1/transport/ferries');
});
it('rejects duplicate handlers, unsupported paths and documentation for missing routes', () => {
  expect(() =>
    assertRouteCoverage(owned().router, {
      paths: { ...document.paths, '/missing': { post: {} } },
    }),
  ).toThrow('post /missing');
  const duplicate = owned().get('/api/v1/owned/:iso2', handler);
  expect(() => assertRouteCoverage(duplicate.router, document)).toThrow(
    '"duplicates":["get /api/v1/owned/{iso2}"]',
  );
  expect(() => assertRouteCoverage(owned().get(/unsupported/, handler).router, document)).toThrow(
    'unsupported non-string route',
  );
});
