import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { endpoints } from '../src/api/schemas.js';
import { createContractMiddleware } from '../src/api/contract.js';
import { requestLocale } from '../src/middleware/request-locale.js';
import { CANONICAL_JSON, canonicalModel } from '../src/api/conventions/representation.js';
import { UI_LOCALES, requestUiLocale } from '../src/lib/ui-locale.js';
import {
  assertUiCatalogues,
  uiCatalogueMessages,
  uiErrorText,
  localizeErrorBody,
  requestLanguage,
} from '../src/lib/localization.js';
import { errorHandler } from '../src/lib/errors.js';
import { apiErrorCatalog } from '../src/api/conventions/error-catalog.js';
import { apiExamples } from '../tests/mocks/examples.js';
import { requestContext } from '../src/lib/request-context.js';
import { openApiDocument } from '../src/api/schemas.js';
import fixtures from '../tests/mocks/data/v27-locales.json' with { type: 'json' };

const catalogue = endpoints.find((row) => row.path === '/catalog/i18n')!;
const presentationContext = requestLocale(endpoints);
function app() {
  const instance = express();
  instance.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => json(localizeErrorBody(body, req, res));
    next();
  });
  instance.use(presentationContext, createContractMiddleware(endpoints));
  instance.get('/catalog/i18n', (_req, res) =>
    res.json(apiExamples.responses['GET /catalog/i18n']),
  );
  instance.get('/clock', (req, res) =>
    res.json({ locale: requestUiLocale(req, res), content: requestLanguage(req, res) }),
  );
  instance.use(errorHandler);
  return instance;
}
it('has an identical complete catalogue in both languages', () => {
  expect(assertUiCatalogues()).toEqual({
    locales: 2,
    keys: Object.keys(fixtures.catalogues[0]!.response.data.messages).length,
  });
  for (const fixture of fixtures.catalogues) {
    const lang = z.enum(UI_LOCALES).parse(fixture.lang);
    expect(uiCatalogueMessages(lang)).toEqual(fixture.response.data.messages);
    expect(canonicalModel(catalogue).schema.safeParse({
      ...fixture.response,
      source: { ...fixture.response.source, type: 'derived' },
    }).success).toBe(true);
  }
});
for (const fixture of fixtures.catalogues)
  it(
    'serves the exact localized catalogue over the canonical transport: ' + fixture.lang,
    async () => {
      const response = await request(app())
        .get('/catalog/i18n')
        .query({ lang: fixture.lang })
        .set('Accept', CANONICAL_JSON);
      expect(response.status, response.text).toBe(200);
      expect(response.body).toEqual({
        ...fixture.response,
        source: { ...fixture.response.source, type: 'derived' },
      });
    },
  );
it('rejects invalid interface locales and keeps legacy JSON unchanged', async () => {
  const response = await request(app()).get('/catalog/i18n?lang=de').set('Accept', CANONICAL_JSON);
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('VALIDATION_ERROR');
  expect((await request(app()).get('/catalog/i18n?language=en')).body).toEqual(
    apiExamples.responses['GET /catalog/i18n'],
  );
});
it('keeps content-language parsing independent and uses weighted regional language preferences', async () => {
  const response = await request(app())
    .get('/clock?lang=et&language=en')
    .set('Accept', CANONICAL_JSON);
  expect(response.body).toEqual({ locale: 'et', content: 'en' });
  const weighted = await request(app())
    .get('/clock')
    .set('Accept', CANONICAL_JSON)
    .set('Accept-Language', 'de-DE,et-EE;q=0.4,en-GB;q=0.9,ru;q=0');
  expect(weighted.body.locale).toBe('en');
});
it('isolates locales between concurrent requests', async () => {
  const responses = await Promise.all(
    ['et', 'en', 'et'].map((lang) =>
      request(app()).get('/catalog/i18n').query({ lang }).set('Accept', CANONICAL_JSON),
    ),
  );
  expect(responses.map((response) => response.body.locale)).toEqual(['et', 'en', 'et']);
  expect(requestContext.getStore()).toBeUndefined();
});
it('keeps Estonian-only narration selection separate from English interface locale', async () => {
  const probe = express();
  probe.use(presentationContext);
  probe.get('/events/:id/briefing/audio', (req, res) =>
    res.json({ query: req.query, locale: requestUiLocale(req, res) }),
  );
  probe.use(errorHandler);
  const response = await request(probe)
    .get('/events/example/briefing/audio')
    .query(fixtures.narration.query)
    .set('Accept', CANONICAL_JSON);
  expect(response.status, response.text).toBe(200);
  expect(response.body).toEqual({ query: fixtures.narration.nativeQuery, locale: 'en' });
  const invalid = await request(probe)
    .get('/events/example/briefing/audio?lang=en&contentLanguage=fi')
    .set('Accept', CANONICAL_JSON);
  expect(invalid.status).toBe(400);
});
it('documents one shared lang parameter and preserves the native narration query schema', () => {
  const document = openApiDocument();
  const { parameters } = z
    .object({
      parameters: z.array(
        z.object({
          name: z.string(),
          schema: z.unknown(),
          'x-hommik-legacy-schema': z.unknown().optional(),
        }),
      ),
    })
    .parse(document.paths['/api/v1/events/{id}/briefing/audio']!.get);
  expect(parameters.filter((row) => row.name === 'lang')).toHaveLength(1);
  expect(parameters.find((row) => row.name === 'lang')!['x-hommik-legacy-schema']).toMatchObject({
    const: 'et',
  });
  expect(parameters.find((row) => row.name === 'contentLanguage')!.schema).toMatchObject({
    const: 'et',
  });
});
it('localizes every HTTP code without echoing arbitrary diagnostics', () => {
  for (const code of Object.keys(apiErrorCatalog))
    for (const locale of UI_LOCALES) {
      const text = uiErrorText(code, 'private-provider-diagnostic', locale);
      expect(text.trim()).not.toBe('');
      expect(text).not.toContain('private-provider-diagnostic');
    }
});
for (const fixture of fixtures.errors)
  it('matches exact error text: ' + fixture.lang, () => {
    const locale = z.enum(UI_LOCALES).parse(fixture.lang);
    expect(uiErrorText(fixture.body.error.code, 'untrusted', locale)).toBe(
      fixture.body.error.message,
    );
  });
