import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { sourceSchema } from '../src/api/conventions/source-schema.js';
import {
  nearbyStopsQuerySchema,
  departuresQuerySchema,
  transportVehiclesQuerySchema,
  transportShapeSchema,
  favouriteStopUpdateSchema,
} from '../src/api/transport-types.js';
import fixture from '../tests/mocks/data/v38-transport.json' with { type: 'json' };

for (const [operation, row] of Object.entries(fixture.operations))
  it('validates the native and canonical transport fixture ' + operation, () => {
    const endpoint = endpoints.find(
      (endpoint) => endpoint.method.toUpperCase() + ' ' + endpoint.path === operation,
    )!;
    expect(endpoint).toBeDefined();
    const native = endpoint.response!.parse(row.response),
      model = canonicalModel(endpoint);
    expect(model.schema.parse(row.canonicalResponse).data).toEqual(model.convert(native));
    for (const key of ['query', 'params', 'body'] as const) {
      const request: Record<string, unknown> = row.request;
      if (endpoint[key]) expect(endpoint[key]!.safeParse(request[key]).success).toBe(true);
    }
  });
it('omits retired operations from the active contract', () => {
  for (const path of [
    '/transport/ferries',
    '/transport/roads',
    '/signals/predictions',
    '/markets/compare',
  ])
    expect(endpoints.some((endpoint) => endpoint.path === path)).toBe(false);
});
it('resolves the explicit legacy schema variant for cached catalogue samples', () => {
  const { schema } = sourceSchema(
    endpoints,
    'GET /transport/departures',
    '/anyOf/1/properties/departures',
  );
  expect(schema.safeParse([]).success).toBe(true);
  expect(() => sourceSchema(endpoints, 'GET /transport/departures', '/anyOf/99')).toThrow(
    'Invalid source variant',
  );
});
it.each([
  { lat: 59 },
  { lat: 91, lon: 24 },
  { lat: 59, lon: 181 },
  { lat: 59, lon: 24, radius: 99 },
  { lat: 59, lon: 24, radius: 5001 },
  { lat: 59, lon: 24, limit: 21 },
  { lat: 59, lon: 24, unknown: true },
])('rejects invalid nearby-stop input %j', (query) => {
  expect(nearbyStopsQuerySchema.safeParse(query).success).toBe(false);
});
it.each([
  {},
  { stopIds: '1627,1627' },
  { stopIds: '1627', stopId: '1627' },
  { stopIds: '' },
  { stopIds: '1627', lat: 59 },
  { stopId: '1627', lat: 59, lon: 24 },
  { stopIds: Array.from({ length: 11 }, (_, i) => String(i)).join(',') },
])('rejects invalid batched departure input %j', (query) => {
  expect(departuresQuerySchema.safeParse(query).success).toBe(false);
});
it('keeps the explicit singular query branch and validates bounded line/favourite filters', () => {
  expect(departuresQuerySchema.parse({ stopId: '1627' })).toEqual({ stopId: '1627' });
  expect(transportVehiclesQuerySchema.safeParse({ lines: 'tal:bus:18,tal:bus:18' }).success).toBe(
    false,
  );
  expect(favouriteStopUpdateSchema.safeParse({}).success).toBe(false);
  expect(favouriteStopUpdateSchema.safeParse({ lineIds: ['a', 'a'] }).success).toBe(false);
  expect(favouriteStopUpdateSchema.parse({ lineIds: [] })).toEqual({ lineIds: [] });
});
it('rejects invalid route coordinates and a fabricated one-point route', () => {
  const shape = structuredClone(fixture.operations['GET /transport/lines/:id/shape'].response);
  shape.features[0]!.geometry.coordinates = [
    [181, 59],
    [24, 59],
  ];
  expect(transportShapeSchema.safeParse(shape).success).toBe(false);
  shape.features[0]!.geometry.coordinates = [[24, 59]];
  expect(transportShapeSchema.safeParse(shape).success).toBe(false);
});
