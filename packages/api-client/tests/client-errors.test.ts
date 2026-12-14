import { expect, it, vi, expectTypeOf } from 'vitest';
import { createHommikClient } from '../src/client.js';
import {
  postApiV1ClientErrors,
  getApiV1AdminClientErrorsV2,
  type PostApiV1ClientErrorsRequest,
  type GetApiV1AdminClientErrorsV2Response,
} from '../src/operations.generated.js';
import { queryPolicy } from '../src/policies.js';
it('sends a bounded typed crash report with optional captured generation', async () => {
  const fetcher = vi.fn(async (_request: Request) =>
    Response.json({ reportId: 'report', accepted: true }, { status: 202 }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const input: PostApiV1ClientErrorsRequest = {
    body: {
      route: '/ekraan',
      version: 'dev',
      kind: 'render',
      errorName: 'TypeError',
      frames: [{ file: 'index-Ab12Cd34.js', line: 48, column: 12 }],
    },
    params: { header: { 'x-hommik-generation': 0 } },
  };
  const result = await postApiV1ClientErrors(client, input);
  expectTypeOf(result.reportId).toEqualTypeOf<string>();
  expect(fetcher.mock.calls[0]![0].headers.get('x-hommik-generation')).toBe('0');
  expect(await fetcher.mock.calls[0]![0].json()).toEqual(input.body);
});
it('preserves admin filters/cursors and canonical media with frequent refresh', async () => {
  const fetcher = vi.fn(async (_request: Request) =>
    Response.json({ data: { items: [], nextCursor: null } }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  await getApiV1AdminClientErrorsV2(client, {
    params: {
      query: {
        kind: 'render',
        version: 'dev',
        limit: 20,
        cursor: 'ce1.opaque.signature',
        lang: 'en',
      },
    },
  });
  const request = fetcher.mock.calls[0]![0],
    url = new URL(request.url);
  expect(url.pathname).toBe('/api/v1/admin/client-errors');
  expect(url.searchParams.get('cursor')).toBe('ce1.opaque.signature');
  expect(request.headers.get('Accept')).toBe('application/vnd.hommik.v2+json');
  expect(queryPolicy(url.pathname).refetchInterval).toBe(10000);
  expectTypeOf<
    GetApiV1AdminClientErrorsV2Response['data']['items'][number]['frames'][number]['assetHash']
  >().toEqualTypeOf<string>();
});
