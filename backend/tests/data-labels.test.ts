import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel, CANONICAL_JSON } from '../src/api/conventions/representation.js';
import { dataLabelModel } from '../src/api/conventions/data-labels.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { requestLocale } from '../src/middleware/request-locale.js';
import { requestContext } from '../src/lib/request-context.js';
import { UI_LOCALES, uiLocaleSchema } from '../src/lib/ui-locale.js';
import {
  assertDataLabels,
  dataDisplayName,
  dataLabel,
  outlookDataText,
  selectedDataLabel,
  weatherDataLabel,
} from '../src/lib/ui-data.js';
import { uiCatalogueMessages } from '../src/lib/localization.js';
import { mapPresets } from '../src/services/maps/presets.js';
import { collectFixedUiLabels } from '../scripts/ui-label-inventory.js';
import { explicitSchemaTypes } from '../src/api/conventions/schema-types.js';
import fixtures from '../tests/mocks/data/v27-data-labels.json' with { type: 'json' };
import scenes from '../tests/mocks/data/v27-scenes.json' with { type: 'json' };

const cases = [
  ['weather', '/weather'],
  ['catalogue', '/catalog/features'],
  ['country', '/countries/:iso2'],
  ['forecast', '/electricity/forecast/summary'],
] as const;
for (const [kind, path] of cases)
  for (const fixture of fixtures[kind].localized)
    it('matches the full ' + fixture.locale + ' ' + kind + ' fixture', () => {
      const endpoint = endpoints.find((row) => row.method === 'get' && row.path === path)!,
        model = canonicalModel(endpoint);
      const before = structuredClone(fixtures[kind].native);
      const value = requestContext.run(
        { requestId: 'data-label', locale: uiLocaleSchema.parse(fixture.locale) },
        () => model.convert(endpoint.response!.parse(fixtures[kind].native)),
      );
      expect(value).toEqual(fixture.response.data);
      expect(model.schema.safeParse({ ...fixture.response, data: value }).success).toBe(true);
      expect(fixtures[kind].native).toEqual(before);
    });
it('serves selected English weather labels through the HTTP guard and preserves default JSON', async () => {
  const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/weather')!;
  const app = express();
  app.use(requestLocale(endpoints), createContractMiddleware([endpoint]));
  app.get('/weather', (_req, res) => res.json(fixtures.weather.native));
  const response = await request(app).get('/weather?lang=en').set('Accept', CANONICAL_JSON);
  const fixture = fixtures.weather.localized.find((row) => row.locale === 'en')!;
  expect(response.status, response.text).toBe(200);
  expect(response.body).toEqual({
    ...fixture.response,
    source: { ...fixture.response.source, type: 'derived' },
  });
  expect((await request(app).get('/weather')).body).toEqual(fixtures.weather.native);
});
it('validates a mixed digest/weather feed through the complete HTTP conversion pipeline', async () => {
  const endpoint = endpoints.find(
    (row) => row.method === 'get' && row.path === '/devices/:id/feed',
  )!;
  const input = structuredClone(scenes.native);
  Reflect.set(input.scenes, '1', {
    ...input.scenes[0],
    id: 'weather-scene',
    type: 'weather',
    data: fixtures.weather.native,
  });
  const app = express();
  app.use(requestLocale(endpoints), createContractMiddleware([endpoint]));
  app.get(endpoint.path, (_req, res) => res.json(input));
  const response = await request(app)
    .get('/devices/example/feed?lang=en')
    .set('Accept', CANONICAL_JSON);
  expect(response.status, response.text).toBe(200);
  expect(canonicalModel(endpoint).schema.safeParse(response.body).success).toBe(true);
  expect(response.body.data.scenes[1].data).toEqual(
    fixtures.weather.localized.find((row) => row.locale === 'en')!.response.data,
  );
  expect(response.body.data.scenes[0].data.content.electricity.averageSpot.amount).toBe(10);
  expect(input.scenes).toHaveLength(2);
});
it('preserves pattern constraints while adapting the JSON Schema instead of weakening timestamp validation', () => {
  const imported = z.fromJSONSchema(
    explicitSchemaTypes({ type: 'string', allOf: [{ pattern: '^GOOD$' }] }),
  );
  expect(imported.safeParse('BAD').success).toBe(false);
  expect(imported.safeParse('GOOD').success).toBe(true);
  const response = structuredClone(
    fixtures.weather.localized.find((row) => row.locale === 'et')!.response,
  );
  const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/weather')!,
    schema = canonicalModel(endpoint).schema;
  const hourly = {
    time: '2026-03-29T04:30:00+03:00',
    tempC: 1,
    precipProb: 0,
    code: 0,
    localized: { description: 'Selge' },
  };
  Reflect.set(response.data, 'hourly', [hourly]);
  expect(schema.safeParse(response).success).toBe(true);
  hourly.time = 'not-a-date';
  expect(schema.safeParse(response).success).toBe(false);
});
it('covers every fixed dictionary and never falls back to English for a missing custom translation', () => {
  expect(assertDataLabels()).toEqual({ labels: 151, weatherCodes: 28, outlookStrings: 8 });
  expect(() => assertDataLabels(['A new unreviewed label'])).toThrow(
    'Missing fixed interface label',
  );
  const custom = fixtures.unknownLabel;
  expect(selectedDataLabel({ name_en: 'Provider label' }, 'name', 'et')).toBeNull();
  expect(selectedDataLabel(custom.original, 'name', 'et')).toBe(custom.original.name_et);
  expect(selectedDataLabel(custom.original, 'name', 'en')).toBe(custom.original.name_en);
  for (const locale of UI_LOCALES) expect(dataLabel('Cargo', locale)).not.toBeNull();
});
it('keeps opaque provider/user properties untouched and rejects unreviewed schema bindings', () => {
  const input = { payload: { name_et: 'User text', name_en: 'Publisher text', code: 0, tempC: 1 } };
  const opaque = dataLabelModel('GET /opaque', {
    schema: z.object({ payload: z.unknown() }),
    convert: (value) => value,
  });
  expect(opaque.convert(input)).toBe(input);
  expect(() =>
    dataLabelModel('GET /unreviewed', {
      schema: z.object({ name_et: z.string(), name_en: z.string() }),
      convert: (value) => value,
    }),
  ).toThrow('Unclassified localized data binding');
  expect(() =>
    dataLabelModel('GET /weather', { schema: z.object({}), convert: (value) => value }),
  ).toThrow('Obsolete localized data binding');
});
it('maps WMO null/unknown/extreme conditions without inventing a code', () => {
  expect(weatherDataLabel(null, 'en', 'Unknown')).toBeNull();
  expect(weatherDataLabel(999, 'en', 'Unknown')).toBe('Unknown');
  expect(weatherDataLabel(0, 'en', 'Unknown')).toBe('Clear sky');
  expect(weatherDataLabel(99, 'en', 'Unknown')).toBe('Thunderstorm with heavy hail');
});
it('renders official, mixed and negative-price outlooks only from the provided numbers', () => {
  const native = fixtures.forecast.native.days[0]!,
    day = { ...native, avgFinalCentsKwh: -1.25 };
  const official = outlookDataText({ ...day, source: 'official' }, 'en')!;
  expect(official).toContain('-1.3 c/kWh');
  expect(official).toContain('published price');
  expect(official).not.toContain('uncertain');
  const mixed = outlookDataText({ ...day, source: 'mixed' }, 'en')!;
  expect(mixed).toContain('partly forecast');
  expect(mixed).toContain('The forecast is uncertain');
  expect(
    outlookDataText(
      {
        ...day,
        avgFinalCentsKwh: undefined,
        averageFinal: { amount: 1, currency: 'USD', unit: 'c/kWh', incVat: true },
      },
      'en',
    ),
  ).toBeNull();
  expect(outlookDataText({ ...day, date: '2026-02-31' }, 'en')).toBeNull();
});
it('keeps the delivery date stable on DST days and uses both interface catalogues', () => {
  const day = { ...fixtures.forecast.native.days[0]!, date: '2026-03-29' };
  expect(outlookDataText(day, 'et')).toContain('pühapäev, 29.03');
  for (const locale of UI_LOCALES) {
    expect(uiCatalogueMessages(locale)['weather.wmo.0']).toBeTruthy();
    expect(outlookDataText(day, locale)).not.toBeNull();
    expect(dataDisplayName('region', 'EE', locale)).not.toBeNull();
  }
  expect(dataDisplayName('region', 'INVALID', 'en')).toBeNull();
});
it('repairs the two corrupted Estonian preset names and inventories fixed label definitions', () => {
  expect(mapPresets.find((row) => row.id === 'baltic')!.name_et).toBe('Läänemeri');
  expect(mapPresets.find((row) => row.id === 'middle-east')!.name_et).toBe('Lähis-Ida');
  const values = new Set<string>();
  collectFixedUiLabels(
    "const row={name_et:'Nimi',name_en:'Fixed label'}",
    'src/example.ts',
    values,
  );
  collectFixedUiLabels(
    "function vesselType(){return ['Kaubalaev','Cargo']}",
    'src/services/maps/ais.ts',
    values,
  );
  expect([...values].sort()).toEqual(['Cargo', 'Fixed label']);
});
