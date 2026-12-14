import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import { getApiV1Search, getApiV1SearchV2 } from '../src/operations.generated.js';

it('preserves the independent result cursor and narrows command targets', async () => {
  const command = {
    id: 'command:night-on',
    type: 'command',
    title: 'Enable night schedule',
    description: null,
    capability: null,
    requiresLogin: true,
    target: {
      kind: 'command',
      command: 'device.night-schedule',
      enabled: true,
      requiresDeviceSelection: true,
      requiresConfirmation: true,
    },
  };
  const fetcher = vi.fn(
    async (_request: Request) =>
      new Response(
        JSON.stringify({
          results: {
            items: [command],
            nextCursor: null,
            locale: 'et',
            selection: {
              kind: 'current-view',
              size: 1,
              perTypeLimit: 100,
              householdScanLimit: 500,
            },
            privateScope: { available: true, reason: null },
          },
        }),
        { headers: { 'Content-Type': 'application/json' } },
      ),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const response = await getApiV1Search(client, {
    params: {
      query: {
        q: 'lülita öörežiim',
        resultCursor: 'sr1.opaque.signature',
        limit: 3,
      },
    },
  });
  const hit = response.results.items[0]!;
  if (hit.type !== 'command') throw new Error('Expected the command example');
  expect(hit.target.command).toBe('device.night-schedule');
  expect(hit.target.requiresConfirmation).toBe(true);
  const sent = fetcher.mock.calls[0]![0],
    url = new URL(sent.url);
  expect(url.searchParams.get('q')).toBe('lülita öörežiim');
  expect(url.searchParams.get('resultCursor')).toBe('sr1.opaque.signature');
  expect(sent.credentials).toBe('include');
});
it('sends canonical article and unified-result pagination parameters independently', async () => {
  const fetcher = vi.fn(
    async (_request: Request) =>
      new Response('{}', { headers: { 'Content-Type': 'application/json' } }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  await getApiV1SearchV2(client, {
    params: {
      query: {
        q: 'a',
        lang: 'en',
        cursor: 'vv1.article.signature',
        pageSize: 1,
        resultCursor: 'sr1.results.signature',
        limit: 3,
      },
    },
  });
  const sent = fetcher.mock.calls[0]![0],
    url = new URL(sent.url);
  expect(url.searchParams.get('cursor')).toBe('vv1.article.signature');
  expect(url.searchParams.get('resultCursor')).toBe('sr1.results.signature');
  expect(sent.headers.get('Accept')).toBe('application/vnd.hommik.v2+json');
});
