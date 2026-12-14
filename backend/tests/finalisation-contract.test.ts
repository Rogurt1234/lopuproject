import { expect, it } from 'vitest';
import { finalisationEndpoints } from '../src/api/finalisation-endpoints.js';
import fixture from '../tests/mocks/data/v37-finalisation.json' with { type: 'json' };
import { canonicalModel } from '../src/api/conventions/representation.js';
import { endpoints, openApiDocument } from '../src/api/schemas.js';
import { publicDataPath } from '../src/api/access-policy.js';
import { API_CONTRACT_VERSION } from '../src/api/documentation-types.js';

it('provides complete strict native/canonical fixtures and OpenAPI before handlers', () => {
  const rows: Record<
    string,
    { request: Record<string, unknown>; response: unknown; canonicalResponse: unknown }
  > = fixture.operations;
  expect(Object.keys(rows)).toHaveLength(finalisationEndpoints.length);
  for (const endpoint of finalisationEndpoints) {
    const key = endpoint.method.toUpperCase() + ' ' + endpoint.path;
    const row = rows[key]!;
    expect(endpoint.response!.safeParse(row.response).success, key).toBe(true);
    expect(canonicalModel(endpoint).schema.safeParse(row.canonicalResponse).success, key).toBe(
      true,
    );
    for (const field of ['body', 'query', 'params'] as const)
      if (endpoint[field])
        expect(endpoint[field]!.safeParse(row.request[field]).success, key + ' ' + field).toBe(
          true,
        );
  }
  const doc = openApiDocument();
  expect(doc.info.version).toBe(API_CONTRACT_VERSION);
  for (const endpoint of endpoints) {
    if (publicDataPath(endpoint.path)) continue;
    const path = '/api/v1' + endpoint.path.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, '{$1}');
    expect(doc.paths[path]![endpoint.method], path).toHaveProperty('security');
  }
});
