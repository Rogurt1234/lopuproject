import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { UI_LOCALES } from '../src/lib/ui-locale.js';
import { collectInterfaceCopy } from '../src/lib/interface-copy.js';
import { interfaceCatalogueReport } from '../src/lib/i18n-catalogue.js';
import { interfaceBundle } from '../src/services/i18n.js';
import { i18nBundleSchema } from '../src/api/i18n-types.js';
import { endpoints, openApiDocument } from '../src/api/schemas.js';
import { canonicalModel, CANONICAL_JSON } from '../src/api/conventions/representation.js';
import fixture from '../tests/mocks/data/v34-i18n.json' with { type: 'json' };

const viewerRequest = authenticatedRequests();

const app = createApp(),
  originalMock = config.MOCK_MODE,
  network = vi.fn<typeof fetch>();
const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/i18n/:lang')!;
beforeAll(() => {
  config.MOCK_MODE = true;
  vi.stubGlobal('fetch', network.mockRejectedValue(new Error('Interface bundles are static')));
});
afterEach(() => {
  vi.restoreAllMocks();
  config.MOCK_MODE = true;
});
afterAll(async () => {
  vi.unstubAllGlobals();
  config.MOCK_MODE = originalMock;
  await db.$disconnect();
});
it('matches every complete contract fixture and the CI missing-key report', () => {
  expect(interfaceCatalogueReport()).toEqual(fixture.coverageReport);
  for (const locale of UI_LOCALES) {
    const body = i18nBundleSchema.parse(fixture.responses[locale]);
    expect(interfaceBundle(locale).messages).toEqual(body.messages);
    expect(Object.keys(body.messages)).toHaveLength(fixture.coverageReport.totalKeys);
    expect(body.coverage.locales[locale]).toEqual({
      translatedKeys: fixture.coverageReport.totalKeys,
      missingKeys: [],
      invalidKeys: [],
    });
  }
  canonicalModel(endpoint).schema.parse(fixture.canonicalResponse);
  expect(fixture.responses.et.messages['settings.fields.energy.package.label']).toBe('Võrgupakett');
  expect(fixture.responses.en.messages['activity.titles.notification.created']).toBe(
    'New notification',
  );
});
it('keeps content hashes stable across language selection and protects the cached catalogue', () => {
  const first = interfaceBundle('et'),
    expected = first.messages['search.commands.night-on.title'];
  first.messages['search.commands.night-on.title'] = 'client mutation';
  expect(interfaceBundle('et').messages['search.commands.night-on.title']).toBe(expected);
  expect(new Set(UI_LOCALES.map((locale) => interfaceBundle(locale).bundleVersion)).size).toBe(1);
});
it('publishes the two path-language values and a valid path example', () => {
  expect(openApiDocument()).toMatchObject({
    paths: {
      '/api/v1/i18n/{lang}': {
        get: {
          parameters: expect.arrayContaining([
            expect.objectContaining({
              name: 'lang',
              in: 'path',
              example: 'et',
              schema: expect.objectContaining({ enum: [...UI_LOCALES] }),
            }),
          ]),
        },
      },
    },
  });
});
it('reports missing translations and common Unicode damage rather than substituting another language', () => {
  const valid = { et: 'Tere', en: 'Hello' };
  const { en: _en, ...missing } = valid;
  const report = collectInterfaceCopy({
    example: { missing, damaged: { ...valid, et: 'T?re', en: '\uFFFD' } },
  });
  expect(report.complete).toBe(false);
  expect(report.reports.en.missingKeys).toEqual(['example.missing']);
  expect(report.messages.en['example.missing']).toBeUndefined();
  for (const locale of ['et', 'en'] as const)
    expect(report.reports[locale].invalidKeys).toEqual(['example.damaged']);
});
it('detects flattened collisions and uses stable array identifiers', () => {
  const text = { et: 'Tere', en: 'Hello' };
  const duplicate = collectInterfaceCopy({ sample: { 'a.b': text, a: { b: text } } });
  expect(duplicate.complete).toBe(false);
  expect(duplicate.reports.et.invalidKeys).toEqual(['sample.a.b']);
  const first = collectInterfaceCopy({
    sample: [
      { id: 'one', title: text },
      { id: 'two', title: text },
    ],
  });
  const reversed = collectInterfaceCopy({
    sample: [
      { id: 'two', title: text },
      { id: 'one', title: text },
    ],
  });
  expect(first.messages).toEqual(reversed.messages);
  expect(first.messages.et['sample.one.title']).toBe('Tere');
});
for (const locale of UI_LOCALES)
  it('serves the complete public bundle: ' + locale, async () => {
    const response = await viewerRequest(app)
      .get('/api/v1/i18n/' + locale)
      .set('Accept-Language', 'en')
      .expect(200);
    const body = i18nBundleSchema.parse(response.body);
    expect(body.language).toBe(locale);
    expect(body.messages).toEqual(fixture.responses[locale].messages);
    expect(body.source.type).toBe('derived');
    expect(response.headers['cache-control']).toBe('private, max-age=3600');
    expect(response.headers['content-language']).toBe(locale);
    expect(network).not.toHaveBeenCalled();
  });
it('uses the path locale for canonical envelopes and rejects conflicting selectors', async () => {
  const response = await viewerRequest(app)
    .get('/api/v1/i18n/en')
    .set('Accept', CANONICAL_JSON)
    .expect(200);
  const body = canonicalModel(endpoint).schema.parse(response.body);
  expect(body.locale).toBe('en');
  expect(response.headers['cache-control']).toBe('private, no-store');
  expect(i18nBundleSchema.parse(body.data).language).toBe('en');
  await viewerRequest(app)
    .get('/api/v1/i18n/en?lang=en&tz=Asia/Tokyo')
    .set('Accept', CANONICAL_JSON)
    .expect(200);
  await viewerRequest(app).get('/api/v1/i18n/en?lang=et').set('Accept', CANONICAL_JSON).expect(400);
  await viewerRequest(app).get('/api/v1/i18n/de').expect(400);
  await viewerRequest(app).get('/api/v1/i18n/et?unknown=true').expect(400);
});
it('expands the existing catalogue in both representations and keeps its native language query', async () => {
  const native = await viewerRequest(app).get('/api/v1/catalog/i18n?language=en').expect(200);
  expect(native.body.messages).toEqual(fixture.responses.en.messages);
  const canonical = await viewerRequest(app)
    .get('/api/v1/catalog/i18n?lang=en')
    .set('Accept', CANONICAL_JSON)
    .expect(200);
  expect(canonical.body.data.messages).toEqual(fixture.responses.en.messages);
  await viewerRequest(app).get('/api/v1/catalog/i18n?language=fi').expect(400);
});
it('serves derived static strings in real mode without a fixture fallback', async () => {
  config.MOCK_MODE = false;
  const response = await viewerRequest(app).get('/api/v1/i18n/en').expect(200);
  expect(i18nBundleSchema.parse(response.body).source.type).toBe('derived');
  expect(response.body.messages).toEqual(fixture.responses.en.messages);
});
