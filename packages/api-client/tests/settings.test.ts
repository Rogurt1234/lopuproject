import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import { getApiV1SettingsSchema } from '../src/operations.generated.js';
import { queryPolicy } from '../src/policies.js';

it('fetches the generated settings operation with typed scope and pagination', async () => {
  const body = {
    schemaVersion: 1,
    items: [],
    nextCursor: null,
    updatedAt: '2026-12-05T00:00:00Z',
    stale: false,
    source: { id: 'hommik:settings-schema', type: 'derived', observedAt: null },
  };
  const fetcher = vi.fn(
    async (_request: Request) =>
      new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const result = await getApiV1SettingsSchema(client, {
    params: {
      query: { scope: 'device', limit: 1 },
    },
  });
  expect(result.schemaVersion).toBe(1);
  expect(result.items).toEqual([]);
  const sent = fetcher.mock.calls[0]![0];
  expect(new URL(sent.url).pathname).toBe('/api/v1/settings/schema');
  expect(new URL(sent.url).searchParams.get('scope')).toBe('device');
  expect(new URL(sent.url).searchParams.get('limit')).toBe('1');
  expect(sent.credentials).toBe('include');
});
it('caches reference metadata for five minutes without background polling', () => {
  expect(queryPolicy('/api/v1/settings/schema')).toEqual({
    staleTime: 300000,
    refetchInterval: false,
  });
});
