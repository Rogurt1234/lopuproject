import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import {
  getApiV1Electricity,
  getApiV1ElectricityV2,
  getApiV1CitiesV2,
  getApiV1AuthMeV2,
  postApiV1AuthLoginV2,
} from '../src/operations.generated.js';
import fixtures from '../../../backend/tests/mocks/data/v27.json' with { type: 'json' };
const media = 'application/vnd.hommik.v2+json';
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': media } });
it('sends canonical catalogue pagination and exposes a uniform page', async () => {
  const fetcher = vi.fn(async (_request: Request) => json(fixtures.responses['GET /cities']));
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const result = await getApiV1CitiesV2(client, {
    params: { query: { pageSize: 2, cursor: 'opaque' } },
  });
  const url = new URL(fetcher.mock.calls[0]![0].url);
  expect(url.searchParams.get('pageSize')).toBe('2');
  expect(url.searchParams.get('cursor')).toBe('opaque');
  expect(result.data).toHaveProperty('items');
  expect(result.data.nextCursor).toBeNull();
});
it('pins the selected representation and keeps canonical query cache identity separate', async () => {
  const fetcher = vi.fn(async (_request: Request) => json(fixtures.responses['GET /electricity']));
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: fetcher,
    headers: { Accept: media },
  });
  await getApiV1Electricity(client);
  expect(fetcher.mock.calls[0]![0].headers.get('accept')).toBe('application/json');
  const result = await getApiV1ElectricityV2(client, {
    headers: { Accept: 'application/json' },
    params: { query: { tz: 'Asia/Tokyo' } },
  });
  expect(fetcher.mock.calls[1]![0].headers.get('accept')).toBe(media);
  expect(new URL(fetcher.mock.calls[1]![0].url).searchParams.get('tz')).toBe('Asia/Tokyo');
  expect(result).toEqual(fixtures.responses['GET /electricity']);
  expect(client.queryKey('getApiV1Electricity', {})).not.toEqual(
    client.queryKey('getApiV1ElectricityV2', {}),
  );
});
it('retains the auth scope fence with a canonical user envelope', async () => {
  let userId = 'one';
  const fetcher = vi.fn(async (_request: Request) =>
    json({ data: { user: { id: userId, email: 'demo@example.invalid', displayName: 'Demo' } } }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  await postApiV1AuthLoginV2(client, {
    body: { email: 'demo@example.invalid', password: 'example-password' },
  });
  const afterLogin = client.getSnapshot();
  await getApiV1AuthMeV2(client);
  expect(client.getSnapshot()).toBe(afterLogin);
  userId = 'two';
  await getApiV1AuthMeV2(client);
  expect(client.getSnapshot()).not.toBe(afterLogin);
});
it('exposes safe validation detail fields without retaining arbitrary server fields', async () => {
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid input.',
            details: [{ path: 'days', code: 'too_big', input: 'private' }],
          },
        }),
        { status: 400 },
      ),
  });
  await expect(getApiV1ElectricityV2(client)).rejects.toMatchObject({
    status: 400,
    details: [{ path: 'days', code: 'too_big' }],
  });
});
