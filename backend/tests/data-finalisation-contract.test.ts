import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { electricityPlanQuerySchema } from '../src/api/data-finalisation-types.js';
import fixture from '../tests/mocks/data/v38-data.json' with { type: 'json' };
for (const [operation, row] of Object.entries(fixture.operations))
  it('validates exact native/canonical electricity and signal examples ' + operation, () => {
    const endpoint = endpoints.find(
      (value) => value.method.toUpperCase() + ' ' + value.path === operation,
    )!;
    expect(endpoint).toBeDefined();
    const native = endpoint.response!.parse(row.response),
      model = canonicalModel(endpoint);
    expect(model.schema.parse(row.canonicalResponse).data).toEqual(model.convert(native));
    const request: Record<string, unknown> = row.request;
    for (const key of ['query', 'params', 'body'] as const)
      if (endpoint[key]) expect(endpoint[key]!.safeParse(request[key]).success).toBe(true);
  });
it.each([{ hours: 0 }, { hours: 0.3 }, { hours: 25 }, { days: 0 }, { days: 8 }, { kwh: -1 }])(
  'rejects invalid unified planner input %j',
  (value) => {
    expect(electricityPlanQuerySchema.safeParse(value).success).toBe(false);
  },
);
it('allows exactly seven future local days and a 15-minute task without an invented consumption value', () => {
  expect(electricityPlanQuerySchema.parse({ hours: 0.25, days: 7 })).toEqual({
    hours: 0.25,
    days: 7,
  });
});
it('gives every public forecast read an explicit availability distinction', () => {
  for (const path of [
    '/electricity/forecast',
    '/electricity/forecast/summary',
    '/electricity/forecast/best-days',
  ]) {
    const endpoint = endpoints.find((value) => value.method === 'get' && value.path === path)!;
    expect(endpoint.response!.safeParse({ forecastAvailable: false }).success).toBe(false);
    expect(JSON.stringify(endpoint.response!.toJSONSchema())).toContain('forecastAvailable');
  }
});
