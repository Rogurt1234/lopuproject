import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import {
  getApiV1I18nByLang,
  getApiV1I18nByLangV2,
  type GetApiV1I18nByLangRequest,
} from '../src/operations.generated.js';

it('uses the typed path language and keeps canonical locale selection explicit', async () => {
  const fetcher = vi.fn(
    async (_request: Request) =>
      new Response('{}', { headers: { 'Content-Type': 'application/json' } }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  await getApiV1I18nByLang(client, { params: { path: { lang: 'en' } } });
  await getApiV1I18nByLangV2(client, { params: { path: { lang: 'et' }, query: { lang: 'et' } } });
  expect(new URL(fetcher.mock.calls[0]![0].url).pathname).toBe('/api/v1/i18n/en');
  const second = fetcher.mock.calls[1]![0];
  expect(new URL(second.url).pathname).toBe('/api/v1/i18n/et');
  expect(second.headers.get('Accept')).toBe('application/vnd.hommik.v2+json');
  const invalid: GetApiV1I18nByLangRequest = {
    params: {
      path: {
        // @ts-expect-error The generated path schema only accepts the two supported locales.
        lang: 'de',
      },
    },
  };
  expect(invalid.params.path.lang).toBe('de');
});
