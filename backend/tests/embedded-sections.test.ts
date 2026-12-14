import { expect, it } from 'vitest';
import { z } from 'zod';
import express from 'express';
import request from 'supertest';
import { createContractMiddleware } from '../src/api/contract.js';
import { CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { endpoints } from '../src/api/schemas.js';
import { monetaryModel } from '../src/api/conventions/money.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import {
  assertEmbeddedPolicies,
  configureEmbeddedSchemas,
  embeddedSceneModel,
} from '../src/api/conventions/embedded.js';
import fixtures from '../tests/mocks/data/v27-scenes.json' with { type: 'json' };
import dashboard from '../tests/mocks/data/v27-sections.json' with { type: 'json' };
const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/devices/:id/feed')!;
configureEmbeddedSchemas(endpoints);
const base = monetaryModel('GET /devices/:id/feed', endpoint.response!);
const model = embeddedSceneModel('GET /devices/:id/feed', base, (endpoint) => {
  const child = canonicalModel(endpoint);
  return { schema: child.schema.shape.data, convert: child.convert };
});
it('matches the exact nested digest fixture while preserving all feed protocol fields', () => {
  const value = model.convert(endpoint.response!.parse(fixtures.native));
  expect(model.schema.safeParse(value).success).toBe(true);
  expect(value).toEqual(fixtures.canonical.data);
});
it('serves the nested representation through the normal response guard and retains default JSON', async () => {
  const app = express();
  app.use(createContractMiddleware([endpoint]));
  app.get(endpoint.path, (_req, res) => res.json(fixtures.native));
  const canonical = await request(app).get('/devices/example/feed').set('Accept', CANONICAL_JSON);
  expect(canonical.status, canonical.text).toBe(200);
  expect(canonical.body).toEqual({
    ...fixtures.canonical,
    source: { ...fixtures.canonical.source, type: 'derived' },
  });
  const legacy = await request(app).get('/devices/example/feed');
  expect(legacy.status).toBe(200);
  expect(legacy.body).toEqual(fixtures.native);
});
it('converts money from native values once and does not mutate reusable cached scenes', () => {
  const input = structuredClone(fixtures.native),
    before = structuredClone(input),
    first = model.convert(endpoint.response!.parse(input)),
    second = model.convert(endpoint.response!.parse(input));
  expect(first).toEqual(second);
  expect(input).toEqual(before);
  expect(first).toMatchObject({
    scenes: [
      {
        data: {
          content: {
            electricity: { averageSpot: { amount: 10, unit: 'c/kWh', incVat: false } },
            portfolioChange: { amount: 12.34, currency: 'EUR', incVat: null },
          },
          sections: {
            electricity: { status: 'ok', data: { averageSpot: { amount: 10 } } },
            portfolio: { status: 'ok', data: { amount: 12.34 } },
          },
        },
      },
    ],
  });
});
it('keeps other scene variants and their ordering intact', () => {
  const input = structuredClone(fixtures.native);
  const scene = {
    ...input.scenes[0]!,
    id: 'weather-scene',
    type: 'weather',
    data: dashboard.dashboard.native.sections.weather.data,
  };
  Reflect.set(input.scenes, '1', scene);
  const value = model.convert(endpoint.response!.parse(input)) as {
    scenes: { id: string; data: unknown }[];
  };
  expect(value.scenes.map((row) => row.id)).toEqual(['scene-digest-example', 'weather-scene']);
  expect(value.scenes[1]!.data).toEqual(scene.data);
});
it('detects an unbound nested sections schema and obsolete source paths', () => {
  expect(assertEmbeddedPolicies(endpoints)).toEqual({ operations: 1, bindings: 1 });
  expect(() =>
    assertEmbeddedPolicies([
      ...endpoints,
      {
        method: 'get',
        path: '/unbound',
        response: z.object({ container: z.object({ sections: z.object({ entry: z.unknown() }) }) }),
      },
    ]),
  ).toThrow('Unclassified nested aggregate');
  expect(() => assertEmbeddedPolicies([])).toThrow('Obsolete nested aggregate binding');
});
it('rejects malformed native digest data using the existing source schema', () => {
  const input = structuredClone(fixtures.native);
  Reflect.set(input.scenes[0]!.data.content, 'electricity', {
    hours: 3,
    avgPrice: 'private-bad-data',
  });
  expect(() => endpoint.response!.parse(input)).toThrow();
});
