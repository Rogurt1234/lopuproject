import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { canonicalModel, CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { createViewQueries } from '../src/api/conventions/views.js';
import { assertAggregatePolicies } from '../src/api/conventions/sections.js';
import { sourceSchema } from '../src/api/conventions/source-schema.js';
import fixtures from '../tests/mocks/data/v27-catalogue.json' with { type: 'json' };
const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/catalog/features')!;
const model = canonicalModel(endpoint);
function catalogue(
  value: unknown,
  query: Record<string, string | number> = {},
  accept = CANONICAL_JSON,
) {
  const app = express();
  app.use(createViewQueries([endpoint]), createContractMiddleware([endpoint]));
  app.get(endpoint.path, (_req, res) => res.json(value));
  return request(app).get(endpoint.path).query(query).set('Accept', accept);
}
it('validates all eleven sample kinds and the exact canonical fixture', async () => {
  expect(model.schema.safeParse(fixtures.canonical).success).toBe(true);
  const response = await catalogue(fixtures.native);
  expect(response.status, response.text).toBe(200);
  expect(response.body).toEqual({
    ...fixtures.canonical,
    source: { ...fixtures.canonical.source, type: 'derived' },
  });
  for (const item of response.body.data.items as { id: string; sample: unknown }[])
    expect(item.sample).toEqual(response.body.data.sections[item.id].data ?? null);
});
it('normalizes grid instants and projects measurements without inventing flows', async () => {
  const input = structuredClone(fixtures.native);
  Reflect.set(input.sections, 'baltic', {
    status: 'ok',
    data: {
      success: true,
      data: {
        real: [{ timestamp: 1796357400, production: 1, consumption: 2, system_balance: -1 }],
      },
    },
  });
  const response = await catalogue(input),
    data = response.body.data.sections.baltic.data;
  expect(data).toEqual({
    observedAt: new Date(1796357400000).toISOString(),
    productionMw: 1,
    consumptionMw: 2,
    systemBalanceMw: -1,
    renewableMw: null,
    solarMw: null,
  });
  expect(data).not.toHaveProperty('importMw');
});
it('treats an empty grid observation as unavailable and an empty valid departure list as usable', async () => {
  const input = structuredClone(fixtures.native);
  Reflect.set(input.sections, 'baltic', {
    status: 'ok',
    data: { success: true, data: { real: [] } },
  });
  Reflect.set(input.sections, 'transport', { status: 'ok', data: [] });
  const response = await catalogue(input);
  expect(response.body.data.sections.baltic.status).toBe('unavailable');
  expect(
    response.body.data.items.find((row: { id: string }) => row.id === 'baltic').sample,
  ).toBeNull();
  expect(response.body.data.sections.transport).toEqual({ status: 'ok', data: [] });
});
for (const id of [
  'news',
  'weather',
  'electricity',
  'markets',
  'currency',
  'map',
  'baltic',
  'signals',
  'transport',
  'calendar',
  'digest',
])
  it('isolates malformed cache samples and clears their item aliases: ' + id, async () => {
    const input = structuredClone(fixtures.native),
      secret = 'private-catalogue-sample-never-echo';
    Reflect.set(input.sections, id, { status: 'ok', data: { password: secret } });
    const row = input.features.find((row) => row.id === id)!;
    Reflect.set(row, 'sample', { password: secret });
    const response = await catalogue(input);
    expect(response.status, response.text).toBe(200);
    expect(response.body.data.sections[id]).toEqual({
      status: 'error',
      error: { code: 'RESPONSE_SCHEMA_ERROR', message: 'Serveri vastus oli ootamatu.' },
    });
    expect(response.body.data.items.find((row: { id: string }) => row.id === id).sample).toBeNull();
    expect(response.text).not.toContain(secret);
  });
it('retains feature pagination alongside all typed sample sections', async () => {
  const first = await catalogue(fixtures.native, { pageSize: 2 });
  expect(first.status, first.text).toBe(200);
  expect(first.body.data.items).toHaveLength(2);
  expect(Object.keys(first.body.data.sections)).toHaveLength(11);
  const second = await catalogue(fixtures.native, {
    cursor: first.body.data.nextCursor,
    pageSize: 200,
  });
  expect(second.status, second.text).toBe(200);
  expect(second.body.data.items).toHaveLength(9);
  expect(second.body.data.nextCursor).toBeNull();
});
it('preserves original JSON sample shapes', async () => {
  const response = await catalogue(fixtures.native, {}, 'application/json');
  expect(response.status).toBe(200);
  expect(response.body.features[0].sample).toEqual(fixtures.native.features[0]!.sample);
  expect(response.body.sections.baltic.data.data.real[0].timestamp).toBeTypeOf('number');
});
it('covers every actual sectioned aggregate and rejects unclassified additions', () => {
  expect(assertAggregatePolicies(endpoints)).toEqual({ operations: 6, sections: 46 });
  expect(() =>
    assertAggregatePolicies([
      ...endpoints,
      {
        method: 'get',
        path: '/unclassified',
        response: z.object({ sections: z.object({ extra: z.unknown() }) }),
      },
    ]),
  ).toThrow('Unclassified aggregate operation');
});
it('rejects obsolete source selections instead of silently publishing unknown shapes', () => {
  expect(() => sourceSchema(endpoints, 'GET /missing')).toThrow('Missing source schema');
  expect(() => sourceSchema(endpoints, 'GET /markets', '/properties/missing')).toThrow(
    'Invalid source field',
  );
  expect(() => sourceSchema(endpoints, 'GET /markets', '/unknown')).toThrow(
    'Unsupported source schema path',
  );
});
