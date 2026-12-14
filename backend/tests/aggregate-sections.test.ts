import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { apiExamples } from '../tests/mocks/examples.js';
import { CANONICAL_JSON, canonicalModel } from '../src/api/conventions/representation.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { typedSectionModel } from '../src/api/conventions/sections.js';
import fixtures from '../tests/mocks/data/v27-sections.json' with { type: 'json' };

const endpoint = (path: string) =>
  endpoints.find((row) => row.method === 'get' && row.path === path)!;
const model = (path: string) => canonicalModel(endpoint(path));
function dashboard(value: unknown) {
  const app = express();
  app.use(createContractMiddleware([endpoint('/dashboard')]));
  app.get('/dashboard', (_req, res) => res.json(value));
  return request(app).get('/dashboard').set('Accept', CANONICAL_JSON);
}
it('validates the exact successful/stale dashboard fixture and normalizes nested money', async () => {
  expect(model('/dashboard').schema.safeParse(fixtures.dashboard.canonical).success).toBe(true);
  const response = await dashboard(fixtures.dashboard.native);
  expect(response.status, response.text).toBe(200);
  expect(response.body).toEqual({
    ...fixtures.dashboard.canonical,
    source: { ...fixtures.dashboard.canonical.source, type: 'derived' },
  });
  const electricity = response.body.data.sections.electricity;
  expect(electricity.status).toBe('stale');
  expect(electricity.data.prices[0].spot).toMatchObject({
    currency: 'EUR',
    unit: 'c/kWh',
    incVat: false,
  });
  expect(electricity.data.prices[0].final.incVat).toBe(true);
  expect(electricity.data.prices[0]).not.toHaveProperty('priceEurMwh');
});
it('isolates malformed child data with a safe section-local error', async () => {
  const input = structuredClone(fixtures.dashboard.native);
  const privateValue = 'private-section-value-never-echo';
  Reflect.set(input.sections, 'news', { status: 'ok', data: { password: privateValue } });
  const response = await dashboard(input);
  expect(response.status, response.text).toBe(200);
  expect(response.body.data.sections.news).toEqual(fixtures.invalid);
  expect(response.body.data.sections.weather).toEqual(
    fixtures.dashboard.canonical.data.sections.weather,
  );
  expect(response.text).not.toContain(privateValue);
});
for (const code of [
  'FEATURE_DISABLED',
  'NOT_CONFIGURED',
  'MARKET_KEY_REQUIRED',
  'MARKET_DISPLAY_LICENSE_REQUIRED',
  'MARKET_SYMBOL_NOT_LICENSED',
  'MARKET_PROVIDER_DISABLED',
])
  it('distinguishes known configuration/rights unavailability: ' + code, async () => {
    const input = structuredClone(fixtures.dashboard.native);
    Reflect.set(input.sections, 'news', {
      status: 'error',
      error: { code, message: fixtures.unavailable.error.message },
    });
    const response = await dashboard(input);
    expect(response.status).toBe(200);
    expect(response.body.data.sections.news).toEqual({
      status: 'unavailable',
      error: { code, message: fixtures.unavailable.error.message },
    });
  });
it('retains upstream failures and rejects uncatalogued section error codes', async () => {
  const input = structuredClone(fixtures.dashboard.native);
  Reflect.set(input.sections, 'news', {
    status: 'error',
    error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Source temporarily unavailable.' },
  });
  expect((await dashboard(input)).body.data.sections.news.status).toBe('error');
  Reflect.set(input.sections, 'news', {
    status: 'error',
    error: { code: 'UNREGISTERED_SECTION_CODE', message: 'Unsafe diagnostic' },
  });
  expect((await dashboard(input)).body.data.sections.news).toEqual(fixtures.invalid);
});
it('uses unavailable for a null observation rather than inventing data from parent context', async () => {
  const input = structuredClone(fixtures.dashboard.native);
  Reflect.set(input.sections, 'news', { status: 'ok', data: null });
  const response = await dashboard(input);
  expect(response.status).toBe(200);
  expect(response.body.data.sections.news).toEqual({
    status: 'unavailable',
    error: {
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'Selle jaotise kohta pole andmeid.',
    },
  });
});
it('types digest portfolio values using the normalized content and applies VAT/money once', () => {
  const input = structuredClone(apiExamples.responses['GET /me/digest/today']) as {
    content: { portfolioChangeEur: number | null };
    sections: Record<string, unknown>;
  };
  input.content.portfolioChangeEur = 12.34;
  input.sections.portfolio = { status: 'ok', data: 12.34 };
  const value = model('/me/digest/today').convert(
    endpoint('/me/digest/today').response!.parse(input),
  );
  expect(value).toMatchObject({
    content: {
      portfolioChange: { amount: 12.34, currency: 'EUR', unit: 'currency', incVat: null },
    },
    sections: {
      portfolio: {
        status: 'ok',
        data: { amount: 12.34, currency: 'EUR', unit: 'currency', incVat: null },
      },
    },
  });
});
it('uses the normalized country event page and trade amounts in their typed sections', () => {
  const input = structuredClone(apiExamples.responses['GET /countries/:iso2']) as {
    iso2: string;
    estonia: { trade: { exportsEur: number; importsEur: number } };
    sections: Record<string, unknown>;
  };
  input.iso2 = 'FI';
  input.estonia.trade.exportsEur = 20;
  input.estonia.trade.importsEur = 30;
  input.sections.trade = { status: 'stale', data: input.estonia.trade };
  input.sections.events = { status: 'ok', data: [] };
  const value = model('/countries/:iso2').convert(
    endpoint('/countries/:iso2').response!.parse(input),
  );
  expect(value).toMatchObject({
    sections: {
      trade: {
        status: 'stale',
        data: {
          exports: { amount: 20, currency: 'EUR' },
          imports: { amount: 30, currency: 'EUR' },
        },
      },
      events: {
        status: 'ok',
        data: { items: [], nextCursor: null, selection: { kind: 'current-view', size: 0 } },
      },
    },
  });
});
it('rejects new unclassified aggregate sections before serving them', () => {
  expect(() =>
    typedSectionModel(
      'GET /dashboard',
      {
        schema: z.object({ sections: z.object({ undocumented: z.unknown() }) }),
        convert: (value) => value,
      },
      () => {
        throw new Error('Should not resolve unclassified fields');
      },
    ),
  ).toThrow('Unclassified aggregate section');
});
