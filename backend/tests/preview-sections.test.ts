import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { canonicalModel, CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { monetaryModel } from '../src/api/conventions/money.js';
import fixtures from '../tests/mocks/data/v27-preview.json' with { type: 'json' };
const endpoint = endpoints.find(
  (row) => row.method === 'post' && row.path === '/onboarding/preview',
)!;
const model = canonicalModel(endpoint);
function preview(value: unknown, accept = CANONICAL_JSON) {
  const app = express();
  app.use(express.json(), createContractMiddleware([endpoint]));
  app.post(endpoint.path, (_req, res) => res.json(value));
  return request(app).post(endpoint.path).set('Accept', accept).send({ preferences: {} });
}
it('publishes the exact typed preview fixture with per-quote currency and normalized final prices', async () => {
  expect(model.schema.safeParse(fixtures.canonical).success).toBe(true);
  const response = await preview(fixtures.native);
  expect(response.status, response.text).toBe(200);
  expect(response.body).toEqual({
    ...fixtures.canonical,
    source: { ...fixtures.canonical.source, type: 'derived' },
  });
  expect(response.body.data.markets[0].price).toEqual({
    amount: 99,
    currency: 'GBp',
    unit: 'quote',
    incVat: null,
  });
  expect(response.body.data.sections.markets.data).toEqual(response.body.data.markets);
  expect(response.body.data.sections.weather.status).toBe('stale');
  expect(response.body.data.sections.news.status).toBe('unavailable');
  expect(response.body.data.electricity.final.incVat).toBe(true);
});
it('keeps the original JSON representation, including raw quote units', async () => {
  const response = await preview(fixtures.native, 'application/json');
  expect(response.status).toBe(200);
  expect(response.body.markets[0].price).toBe(99);
  expect(response.body.sections.news.status).toBe('ok');
});
for (const field of ['weather', 'markets'] as const)
  it('isolates malformed cache samples and never echoes rejected values: ' + field, async () => {
    const input = structuredClone(fixtures.native),
      secret = 'private-cache-field-never-echo';
    Reflect.set(
      input,
      field,
      field === 'weather' ? { current: { password: secret } } : [{ password: secret }],
    );
    Reflect.set(input.sections, field, { status: 'ok', data: Reflect.get(input, field) });
    const response = await preview(input);
    expect(response.status, response.text).toBe(200);
    expect(response.body.data[field]).toBeNull();
    expect(response.body.data.sections[field]).toEqual({
      status: 'error',
      error: { code: 'RESPONSE_SCHEMA_ERROR', message: 'Serveri vastus oli ootamatu.' },
    });
    expect(response.text).not.toContain(secret);
    expect(response.body.data.sections.electricity.status).toBe('ok');
  });
it('distinguishes disabled panels from missing cached observations', async () => {
  const input = structuredClone(fixtures.native);
  input.enabled = [];
  const disabled = await preview(input);
  for (const section of Object.values(disabled.body.data.sections) as {
    status: string;
    error: { code: string };
  }[])
    expect(section).toMatchObject({ status: 'unavailable', error: { code: 'FEATURE_DISABLED' } });
  input.enabled = ['weather'];
  Reflect.set(input, 'weather', null);
  Reflect.set(input.sections, 'weather', {
    status: 'error',
    error: {
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'No observation is available for this section.',
    },
  });
  const missing = await preview(input);
  expect(missing.body.data.sections.weather).toMatchObject({
    status: 'unavailable',
    error: { code: 'UPSTREAM_UNAVAILABLE' },
  });
});
it('retains per-symbol currencies instead of assuming EUR or changing provider subunits', async () => {
  const input = structuredClone(fixtures.native);
  input.markets.push({ ...input.markets[0]!, symbol: 'EXAMPLE', currency: 'USD', price: 12 });
  Reflect.set(input.sections, 'markets', { status: 'ok', data: input.markets });
  const response = await preview(input);
  expect(
    response.body.data.markets.map(
      (row: { price: { currency: string; amount: number } }) => row.price,
    ),
  ).toMatchObject([
    { currency: 'GBp', amount: 99 },
    { currency: 'USD', amount: 12 },
  ]);
});
it('inherits monetary rules only inside valid explicitly selected source containers', () => {
  const market = endpoints.find((row) => row.method === 'get' && row.path === '/markets')!,
    fragment = monetaryModel('GET /markets', market.response!, '/properties/quotes/items');
  const quote = fixtures.native.markets[0]!,
    result = fragment.convert(quote);
  expect(result).toEqual(fixtures.canonical.data.markets[0]);
  expect(() => monetaryModel('GET /markets', market.response!, '/properties/missing')).toThrow(
    'Invalid monetary container',
  );
  expect(() => monetaryModel('GET /markets', market.response!, '/properties/updatedAt')).toThrow(
    'Invalid monetary container',
  );
  expect(
    fragment.schema.safeParse({ ...(result as Record<string, unknown>), price: 2 }).success,
  ).toBe(false);
});
it('validates source constraints before converting cache samples', async () => {
  const input = structuredClone(fixtures.native);
  Reflect.set(input.weather.hourly, '0', {
    time: 'not-an-instant',
    tempC: 1,
    precipProb: 0,
    code: 0,
  });
  const response = await preview(input);
  expect(response.body.data.weather).toBeNull();
  expect(response.body.data.sections.weather.error.code).toBe('RESPONSE_SCHEMA_ERROR');
  expect(z.iso.datetime({ offset: true }).safeParse(response.body.updatedAt).success).toBe(true);
});
