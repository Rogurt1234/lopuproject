import { it, expect } from 'vitest';
import parser from '@apidevtools/swagger-parser';
import { openApiDocument } from '../src/api/schemas.js';
import { apiExamples } from '../tests/mocks/examples.js';
import { assertRouteCoverage } from '../src/api/route-inventory.js';
import { openApiResponseSchema, streamComponentName } from '../src/api/documentation-types.js';
import { streamSchemas } from '../src/api/v3-schemas.js';
import { createApp } from '../src/app.js';
import request from 'supertest';
it('resolves every generated OpenAPI reference, including portable privacy records', async () => {
  const document = JSON.parse(JSON.stringify(openApiDocument()));
  await expect(parser.validate(document)).resolves.toMatchObject({ openapi: '3.1.0' });
});
it('covers every mounted owned route with a unique operationId', () => {
  const document = openApiDocument();
  const routes = assertRouteCoverage(createApp().router, document);
  const operations = Object.values(document.paths).flatMap((methods) => Object.values(methods)),
    ids = operations.map((operation) => (operation as { operationId: string }).operationId);
  expect(routes.length).toBe(operations.length);
  expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
});
it('publishes every typed SSE payload', () => {
  const document = openApiDocument();
  expect(Object.keys(document['x-hommik-sse'].events).sort()).toEqual(
    Object.keys(streamSchemas).sort(),
  );
  for (const [name, schema] of Object.entries(streamSchemas)) {
    expect(schema.safeParse(apiExamples.events[name]).success).toBe(true);
    expect(document.components.schemas).toHaveProperty(streamComponentName(name));
  }
  expect(document.paths['/ready']!.get).not.toBe(document.paths['/health/ready']!.get);
});
it('serves the generated contract through its published schema without database access', async () => {
  const response = await request(createApp()).get('/api/openapi.json');
  expect(response.status).toBe(200);
  expect(openApiResponseSchema.safeParse(response.body).success).toBe(true);
});
it('keeps the readiness routes in the public contract', () => {
  const paths = openApiDocument().paths;
  expect(paths['/health/ready']).toBeDefined();
  expect(paths['/health/startup']).toBeDefined();
});
