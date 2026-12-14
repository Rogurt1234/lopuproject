import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { createContractMiddleware } from '../src/api/contract.js';
import { openApiDocument } from '../src/api/schemas.js';
import { errorHandler } from '../src/lib/errors.js';
const endpoint = {
  method: 'get' as const,
  path: '/countries/:iso2',
  query: z.object({}).strict(),
  response: z.object({ iso2: z.string().length(2) }).strict(),
};
it('validates paths with digits in parameter names and their response bodies', async () => {
  const app = express();
  app.use(createContractMiddleware([endpoint]));
  app.get('/countries/:iso2', (_req, res) => res.json({ invalid: true }));
  app.use(errorHandler);
  expect((await request(app).get('/countries/EE?unexpected=1')).status).toBe(400);
  const invalid = await request(app).get('/countries/EE');
  expect(invalid.status).toBe(500);
  expect(invalid.body.error.code).toBe('RESPONSE_SCHEMA_ERROR');
});
it('publishes the correct iso2 path/parameter in OpenAPI', () => {
  const document = openApiDocument();
  const path = document.paths['/api/v1/countries/{iso2}']!;
  expect(path).toBeDefined();
  const parameters = (
    path.get as { parameters: { name: string; in: string; required: boolean; schema: unknown }[] }
  ).parameters;
  expect(parameters.filter((parameter) => parameter.in === 'path')).toMatchObject([
    { name: 'iso2', in: 'path', required: true, schema: { type: 'string' } },
  ]);
  expect(parameters.find((parameter) => parameter.name === 'tz')).toMatchObject({
    in: 'query',
    required: false,
  });
  expect(document.paths['/api/v1/countries/{iso}2']).toBeUndefined();
});
it('turns malformed error responses into a safe JSON contract error', async () => {
  const app = express();
  app.use(createContractMiddleware([endpoint]));
  app.get('/countries/:iso2', (_req, res) =>
    res.status(503).json({ stack: 'private upstream detail' }),
  );
  const response = await request(app).get('/countries/EE');
  expect(response.status).toBe(500);
  expect(response.body).toEqual({
    error: { code: 'RESPONSE_SCHEMA_ERROR', message: 'Unexpected response from the server.' },
  });
  expect(response.text).not.toContain('private upstream detail');
});
