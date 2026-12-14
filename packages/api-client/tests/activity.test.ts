import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import { getApiV1MeActivity } from '../src/operations.generated.js';
import { queryPolicy } from '../src/policies.js';

it('preserves typed activity filters/cursors and includes the session cookie', async () => {
  const fetcher = vi.fn(
    async (_request: Request) =>
      new Response(JSON.stringify({ items: [], nextCursor: null }), {
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  await getApiV1MeActivity(client, {
    params: {
      query: {
        type: 'automation',
        limit: 3,
        cursor: 'ac1.opaque.signature',
        from: '2026-12-01T00:00:00+02:00',
      },
    },
  });
  const sent = fetcher.mock.calls[0]![0],
    url = new URL(sent.url);
  expect(url.pathname).toBe('/api/v1/me/activity');
  expect(url.searchParams.get('type')).toBe('automation');
  expect(url.searchParams.get('cursor')).toBe('ac1.opaque.signature');
  expect(url.searchParams.get('from')).toBe('2026-12-01T00:00:00+02:00');
  expect(sent.credentials).toBe('include');
});
it('refreshes activity on the existing one-minute timeline policy', () => {
  expect(queryPolicy('/api/v1/me/activity')).toEqual({ staleTime: 60000, refetchInterval: 60000 });
});
