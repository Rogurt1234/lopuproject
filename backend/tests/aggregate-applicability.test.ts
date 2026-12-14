import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { requestContext } from '../src/lib/request-context.js';
import fixtures from '../tests/mocks/data/v27-applicability.json' with { type: 'json' };
import catalogue from '../tests/mocks/data/v27-catalogue.json' with { type: 'json' };

const country = endpoints.find((row) => row.method === 'get' && row.path === '/countries/:iso2')!,
  feature = endpoints.find((row) => row.method === 'get' && row.path === '/catalog/features')!;
const convert = (endpoint: typeof country, input: unknown) =>
  canonicalModel(endpoint).convert(endpoint.response!.parse(input));

it('matches the complete self-trade and no-capital fixtures', () => {
  for (const fixture of [fixtures.trade, fixtures.capital]) {
    const value = convert(country, fixture.native);
    expect(value).toEqual(fixture.canonical.data);
    expect(
      canonicalModel(country).schema.safeParse({ ...fixture.canonical, data: value }).success,
    ).toBe(true);
  }
});
it('removes a personal digest sample for an explicitly anonymous HTTP caller', () => {
  const before = structuredClone(fixtures.anonymous.native);
  const value = requestContext.run({ requestId: 'anonymous', featureSubject: {} }, () =>
    convert(feature, fixtures.anonymous.native),
  );
  expect(value).toEqual(fixtures.anonymous.canonical.data);
  expect(fixtures.anonymous.native).toEqual(before);
});
it('does not infer anonymity for standalone fixtures or remove an authenticated sample', () => {
  expect(convert(feature, catalogue.native)).toEqual(catalogue.canonical.data);
  const value = requestContext.run(
    { requestId: 'signed-in', featureSubject: { userId: 'example-user' } },
    () => convert(feature, catalogue.native),
  );
  expect(value).toEqual(catalogue.canonical.data);
});
it('does not expose a user sample through device-only credentials', () => {
  const value = requestContext.run(
    { requestId: 'device', featureSubject: { deviceId: 'example-device' } },
    () => convert(feature, catalogue.native),
  );
  expect(value).toEqual(fixtures.anonymous.canonical.data);
});
it('preserves a real capital-weather observation even if profile metadata lacks a capital', () => {
  const input = structuredClone(fixtures.capital.native);
  const weather = {
    capital: null,
    tempC: 1,
    windMs: 2,
    code: 0,
    description_et: 'Selge',
    description_en: 'Clear',
    description: 'Clear',
    source: 'example',
    observedAt: input.updatedAt,
  };
  Reflect.set(input, 'weather', {
    ...weather,
    available: true,
    updatedAt: input.updatedAt,
    stale: false,
  });
  Reflect.set(input.sections, 'weather', { status: 'ok', data: input.weather });
  expect(convert(country, input)).toMatchObject({
    sections: { weather: { status: 'ok', data: weather } },
  });
});
for (const code of ['RESPONSE_SCHEMA_ERROR', 'NOT_CONFIGURED'])
  it('preserves existing capital-weather errors: ' + code, () => {
    const input = structuredClone(fixtures.capital.native);
    Reflect.set(input.sections, 'weather', {
      status: 'error',
      error: { code, message: 'Existing error' },
    });
    expect(convert(country, input)).toMatchObject({
      sections: {
        weather: { status: code === 'NOT_CONFIGURED' ? 'unavailable' : 'error', error: { code } },
      },
    });
  });
it('keeps country-specific source failures when a capital is known', () => {
  const input = structuredClone(fixtures.trade.native);
  input.iso2 = 'FI';
  expect(convert(country, input)).toMatchObject({
    sections: { trade: { error: { code: 'UPSTREAM_UNAVAILABLE' } } },
  });
});
