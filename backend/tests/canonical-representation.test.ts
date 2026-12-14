import { authenticatedRequests } from './helpers/authenticated-requests.js';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { endpoints } from '../src/api/schemas.js';
import { apiExamples, exampleKey } from '../tests/mocks/examples.js';
import { createContractMiddleware } from '../src/api/contract.js';
import {
  canonicalModel,
  CANONICAL_JSON,
  canonicalErrorSchema,
  supportsCanonical,
  wantsCanonical,
} from '../src/api/conventions/representation.js';
import { assertMonetaryRules } from '../src/api/conventions/money.js';
import fixtures from '../tests/mocks/data/v27.json' with { type: 'json' };
import energy from '../tests/mocks/data/v5.json' with { type: 'json' };
import { errorHandler } from '../src/lib/errors.js';
import { createApp } from '../src/app.js';
import { lifecycle } from '../src/services/readiness.js';
const viewerRequest = authenticatedRequests();

const endpoint = (path: string) =>
  endpoints.find((item) => item.method === 'get' && item.path === path)!;
const data = (path: string, value: unknown) =>
  canonicalModel(endpoint(path)).convert(endpoint(path).response!.parse(value));

describe('canonical representations and exact monetary rules', () => {
  it('can document every canonical response and its monetary mapping', () => {
    for (const item of endpoints.filter(supportsCanonical)) {
      assertMonetaryRules(exampleKey(item), item.response!);
      expect(z.toJSONSchema(canonicalModel(item).schema)).toHaveProperty('properties.data');
    }
  });
  it('preserves canonical error shapes', () => {
    for (const example of Object.values(fixtures.errors))
      expect(canonicalErrorSchema.safeParse(example).success).toBe(true);
  });
});
it('preserves explicit opt-in and quality preferences', () => {
  for (const accept of [
    '',
    '*/*',
    'application/json',
    CANONICAL_JSON + ';q=0',
    'application/json, ' + CANONICAL_JSON + ';q=0.5',
  ])
    expect(wantsCanonical({ get: () => accept })).toBe(false);
  expect(wantsCanonical({ get: () => CANONICAL_JSON + ';charset=utf-8' })).toBe(true);
  expect(wantsCanonical({ get: () => CANONICAL_JSON.toUpperCase() })).toBe(true);
});
it('converts an actual final-price fixture without mixing monthly cash and per-kWh units', () => {
  const original = structuredClone(apiExamples.responses['GET /electricity']) as Record<
    string,
    unknown
  >;
  original.prices = [energy.slot];
  original.current = energy.slot;
  const result = data('/electricity', original) as {
    prices: { spot: unknown; final: unknown; breakdown: { network: unknown } }[];
  };
  expect(result.prices[0]).toMatchObject({
    spot: { amount: 5, currency: 'EUR', unit: 'c/kWh', incVat: false },
    final: { amount: 16.43124, unit: 'c/kWh', incVat: true },
    breakdown: { network: { amount: 6.07, unit: 'c/kWh', incVat: false } },
  });
  expect(result.prices[0]).not.toHaveProperty('priceEurMwh');
  const monthly = data('/electricity/monthly-estimate', energy.monthlyEstimate) as {
    breakdownEur: { network: unknown };
    total: unknown;
  };
  expect(monthly.breakdownEur.network).toMatchObject({
    unit: 'currency',
    currency: 'EUR',
    incVat: false,
  });
  expect(monthly.total).toMatchObject({ unit: 'currency', currency: 'EUR', incVat: true });
});
it('keeps negative spot prices negative while retaining the already calculated positive final price', () => {
  const original = structuredClone(apiExamples.responses['GET /electricity']) as Record<
    string,
    unknown
  >;
  const slot = {
    ...energy.slot,
    price: -10,
    priceEurMwh: -10,
    priceCentsKwh: -1,
    spotCentsKwh: -1,
  };
  original.prices = [slot];
  const result = data('/electricity', original) as {
    prices: { spot: { amount: number }; final: { amount: number } }[];
  };
  expect(result.prices[0]!.spot.amount).toBe(-1);
  expect(result.prices[0]!.final.amount).toBeGreaterThan(0);
});
it('retains percentage tariff values and converts monetary fee units', () => {
  const original = structuredClone(apiExamples.responses['GET /electricity/tariffs']) as Record<
    string,
    unknown
  >;
  const template = energy.components[0]!;
  original.components = [
    { ...template, code: 'vat', unit: '%', valueExVat: 24 },
    { ...template, unit: 'c/kWh', valueExVat: 0.84 },
    { ...template, unit: '€/month', valueExVat: 5 },
  ];
  const result = data('/electricity/tariffs', original) as {
    components: { items: { value: unknown }[] };
  };
  expect(result.components.items[0]!.value).toBe(24);
  expect(result.components.items[1]!.value).toEqual({
    amount: 0.84,
    currency: 'EUR',
    unit: 'c/kWh',
    incVat: false,
  });
  expect(result.components.items[2]!.value).toEqual({
    amount: 5,
    currency: 'EUR',
    unit: 'month',
    incVat: false,
  });
});
it('preserves provider quote subunits, unknown currency, percentage change and nullable money', () => {
  const model = canonicalModel(endpoint('/markets'));
  const quote = {
    symbol: 'VOD.L',
    name: 'Vodafone',
    exchange: 'LSE',
    price: 99,
    currency: 'GBp',
    change: -1,
    changePct: -1,
    sparkline: [98, 99],
  };
  const original = { quotes: [quote], updatedAt: '2026-12-04T05:30:00Z', stale: false };
  expect(model.convert(endpoint('/markets').response!.parse(original))).toMatchObject({
    items: [
      {
        price: { amount: 99, currency: 'GBp', unit: 'quote' },
        changePct: -1,
        sparkline: [
          { amount: 98, currency: 'GBp' },
          { amount: 99, currency: 'GBp' },
        ],
      },
    ],
  });
  const profile = structuredClone(apiExamples.responses['GET /markets/:symbol/profile']) as Record<
    string,
    unknown
  >;
  profile.marketCap = null;
  profile.fiftyTwoWeekLow = null;
  expect(data('/markets/:symbol/profile', profile)).toMatchObject({
    marketCap: null,
    fiftyTwoWeekLow: null,
  });
});
it('validates original refinements before conversion and preserves legacy responses', async () => {
  const item = endpoint('/electricity'),
    app = express();
  app.use(createContractMiddleware([item]));
  app.get('/electricity', (_req, res) => res.json(apiExamples.responses['GET /electricity']));
  app.use(errorHandler);
  const legacy = await viewerRequest(app).get('/electricity').set('Accept', '*/*');
  expect(legacy.status).toBe(200);
  expect(legacy.body).toEqual(apiExamples.responses['GET /electricity']);
  const canonical = await viewerRequest(app).get('/electricity').set('Accept', CANONICAL_JSON);
  expect(canonical.status).toBe(200);
  expect(canonical.headers['content-type']).toContain(CANONICAL_JSON);
  expect(canonical.headers.vary).toContain('Accept');
  expect(canonicalModel(item).schema.safeParse(canonical.body).success).toBe(true);
  expect(canonical.body.source.type).toBe('derived');
});
it('keeps original response validation effective on canonical calls', async () => {
  const original = z
      .object({ amountEur: z.number() })
      .strict()
      .refine((value) => value.amountEur > 0),
    item = { method: 'get' as const, path: '/example', response: original },
    app = express();
  app.use(createContractMiddleware([item]));
  app.get('/example', (_req, res) => res.json({ amountEur: -1 }));
  const result = await viewerRequest(app).get('/example').set('Accept', CANONICAL_JSON);
  expect(result.status).toBe(500);
  expect(result.body.error.code).toBe('RESPONSE_SCHEMA_ERROR');
});
it('uses safe validation details only on explicit canonical requests', async () => {
  const item = {
      method: 'get' as const,
      path: '/example',
      query: z.object({ days: z.coerce.number().max(7) }).strict(),
      response: z.object({}),
    },
    app = express();
  app.use(createContractMiddleware([item]));
  app.get('/example', (_req, res) => res.json({}));
  app.use(errorHandler);
  const legacy = await viewerRequest(app).get('/example?days=99');
  const canonical = await viewerRequest(app).get('/example?days=99').set('Accept', CANONICAL_JSON);
  expect(legacy.body.error).not.toHaveProperty('details');
  expect(canonical.body.error.details).toEqual([{ path: 'days', code: 'too_big' }]);
  expect(canonical.body.error.details[0]).not.toHaveProperty('input');
});
it('negotiates safe errors before route validation, including startup errors', async () => {
  const ready = lifecycle.ready;
  try {
    lifecycle.ready = false;
    const result = await request(createApp()).get('/api/v1/auth/me').set('Accept', CANONICAL_JSON);
    expect(result.status).toBe(503);
    expect(result.headers['content-type']).toContain(CANONICAL_JSON);
    expect(canonicalErrorSchema.parse(result.body).error.code).toBe('SERVICE_STARTING');
  } finally {
    lifecycle.ready = ready;
  }
});
