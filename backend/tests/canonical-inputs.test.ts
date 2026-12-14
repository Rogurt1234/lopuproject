import type { Request } from 'express';
import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { createContractMiddleware } from '../src/api/contract.js';
import {
  canonicalInputDocumentation,
  configureInputSchemas,
  parseCanonicalInput,
} from '../src/api/conventions/inputs.js';
import { CANONICAL_JSON } from '../src/api/conventions/negotiation.js';
import { localizeErrorBody } from '../src/lib/localization.js';
import { errorHandler } from '../src/lib/errors.js';
import { requestLocale } from '../src/middleware/request-locale.js';
import fixtures from '../tests/mocks/data/v27-inputs.json' with { type: 'json' };

const endpointFor = (operation: string) =>
  endpoints.find((row) => row.method.toUpperCase() + ' ' + row.path === operation)!;
function native(operation: string, body: unknown, path?: string) {
  const endpoint = endpointFor(operation),
    req = {
      body: structuredClone(body),
      path: path ?? endpoint.path.replace(/:([\w]+)/g, 'example'),
      get: () => CANONICAL_JSON,
    } as unknown as Request;
  parseCanonicalInput(endpoint, req);
  return req.body as unknown;
}
for (const fixture of [...fixtures.direct, ...fixtures.preferences])
  it('inverts the exact request fixture: ' + fixture.operation, () => {
    const before = structuredClone(fixture.canonical),
      endpoint = endpointFor(fixture.operation);
    expect(canonicalInputDocumentation(endpoint)!.schema.safeParse(fixture.canonical).success).toBe(
      true,
    );
    expect(native(fixture.operation, fixture.canonical)).toEqual(
      endpoint.body!.parse(fixture.native),
    );
    expect(fixture.canonical).toEqual(before);
  });
for (const fixture of fixtures.steps)
  it('selects and inverts the ' + fixture.step + ' onboarding schema', () => {
    expect(native('PUT /onboarding/steps/:stepId', fixture.canonical, fixture.path)).toEqual(
      fixture.native,
    );
  });
for (const fixture of fixtures.invalid)
  it('rejects invalid metadata before a write: ' + fixture.reason, () => {
    expect(() => native(fixture.operation, fixture.body)).toThrow();
  });
it('does not inject defaults into a partial preference patch', () => {
  expect(
    native('PUT /me/preferences', {
      notifications: {
        electricityBelow: { amount: 10, currency: 'EUR', unit: 'c/kWh', incVat: true },
      },
    }),
  ).toEqual({ notifications: { electricityBelowCents: 10 } });
  expect(
    native('POST /onboarding/preview', { preferences: { display: { theme: 'dark' } } }),
  ).toEqual({ preferences: { display: { theme: 'dark' } } });
});
it('retains the original source validation including cross-field automation rules and timezones', () => {
  const fixture = structuredClone(
    fixtures.direct.find((row) => row.operation === 'POST /me/automations')!.canonical,
  );
  Reflect.set(fixture, 'kind', 'charge');
  expect(() => native('POST /me/automations', fixture)).toThrow();
  expect(() => native('PUT /me/preferences', { location: { timezone: 'Mars/Olympus' } })).toThrow();
  expect(() => native('PUT /me/preferences', { language: 'fi' })).toThrow();
  expect(() =>
    native(
      'PUT /onboarding/steps/:stepId',
      { data: { sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: false } } },
      '/onboarding/steps/news',
    ),
  ).toThrow();
});
it('requires explicit portfolio currency with a new price but accepts non-price updates', () => {
  expect(() =>
    native('PUT /me/portfolio/:id', {
      buyPrice: { amount: 1, currency: 'EUR', unit: 'quote', incVat: null },
    }),
  ).toThrow();
  expect(() =>
    native('PUT /me/portfolio/:id', {
      quantity: 2,
      buyPrice: { amount: 1, currency: 'EUR', unit: 'quote', incVat: null },
    }),
  ).toThrow();
  expect(native('PUT /me/portfolio/:id', { quantity: 2 })).toEqual({ quantity: 2 });
  expect(
    native('PUT /me/portfolio/:id', {
      buyPrice: { amount: 1, currency: 'USD', unit: 'quote', incVat: null },
      currency: 'USD',
    }),
  ).toEqual({ buyPrice: 1, currency: 'USD' });
});
it('does not accept an empty amount through a monetary default', () => {
  const fixture = structuredClone(
    fixtures.direct.find((row) => row.operation === 'POST /me/automations')!.canonical,
  );
  const params = Reflect.get(fixture, 'params');
  if (!params || typeof params !== 'object') throw new Error('Missing automation parameters');
  Reflect.set(params, 'priceLimit', { currency: 'EUR', unit: 'c/kWh', incVat: true });
  expect(() => native('POST /me/automations', fixture)).toThrow();
});
it('keeps percentages numeric and tax-exclusive monthly rates explicit', () => {
  const component = structuredClone(
    fixtures.direct.find((row) => row.operation === 'POST /admin/tariffs/components')!.canonical,
  );
  Object.assign(component, { code: 'vat', unit: '%', value: 24 });
  expect(native('POST /admin/tariffs/components', component)).toMatchObject({
    unit: '%',
    valueExVat: 24,
  });
  const network = fixtures.direct.find(
    (row) => row.operation === 'POST /admin/tariffs/network',
  )!.canonical;
  expect(network).toHaveProperty('monthlyFee.0.fixed.incVat', false);
});
function app(operation: string, observe: (body: unknown) => void) {
  const endpoint = { ...endpointFor(operation), response: undefined, status: 204 },
    instance = express();
  instance.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => json(localizeErrorBody(body, req, res));
    next();
  });
  instance.use(
    express.json({ type: ['application/json', CANONICAL_JSON] }),
    requestLocale(endpoints),
    createContractMiddleware([endpoint]),
  );
  instance[endpoint.method](endpoint.path, (req, res) => {
    observe(req.body);
    res.status(204).end();
  });
  instance.use(errorHandler);
  return instance;
}
it('runs the media bridge before the original handler and leaves legacy JSON unchanged', async () => {
  const operation = 'PUT /me/energy-settings',
    fixture = fixtures.direct.find((row) => row.operation === operation)!;
  const observed: unknown[] = [];
  const server = app(operation, (body) => observed.push(body));
  expect(
    (
      await request(server)
        .put('/me/energy-settings')
        .set('Content-Type', CANONICAL_JSON)
        .send(fixture.canonical)
    ).status,
  ).toBe(204);
  expect((await request(server).put('/me/energy-settings').send(fixture.native)).status).toBe(204);
  expect(observed).toEqual([fixture.native, fixture.native]);
  expect(
    (
      await request(server)
        .put('/me/energy-settings')
        .set('Content-Type', CANONICAL_JSON)
        .send(fixtures.invalid[0]!.body)
    ).status,
  ).toBe(400);
  expect(observed).toHaveLength(2);
});
for (const fixture of fixtures.rejections)
  it(
    'rejects invalid representation input before invoking a handler: ' + fixture.locale,
    async () => {
      let called = false;
      const response = await request(
        app('POST /auth/login', () => {
          called = true;
        }),
      )
        .post('/auth/login?lang=' + fixture.locale)
        .set('Accept', CANONICAL_JSON)
        .set('Content-Type', CANONICAL_JSON)
        .send({ email: 'demo@hommik.test', password: 'Example password' });
      if (['et', 'en'].includes(fixture.locale)) {
        expect(response.status, response.text).toBe(415);
        expect(response.body).toEqual(fixture.body);
      } else {
        expect(response.status, response.text).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      }
      expect(called).toBe(false);
    },
  );
it('covers every configured input operation and all source-only fields stay immutable', () => {
  expect(configureInputSchemas(endpoints)).toEqual({ operations: 14 });
  expect(() => native('PUT /me/preferences', { version: 6 })).toThrow();
  const source = fixtures.preferences[0]!.canonical;
  expect(source).not.toHaveProperty('version');
  expect(() => native('PUT /me/preferences', { energy: { sellerMarginCentsKwh: 1 } })).toThrow();
});
