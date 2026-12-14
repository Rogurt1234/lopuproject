import { describe, expect, it, vi } from 'vitest';
import { createHommikClient, HommikApiError } from '../src/client.js';
import {
  getApiV1News,
  getApiV1Weather,
  getApiV1MarketsBySymbolProfile,
  postApiV1AuthLogin,
  postApiV1AuthLogout,
  getApiV1AuthMe,
  getApiV1MapWorldPmtiles,
  getMetrics,
} from '../src/operations.generated.js';
import { queryPolicy, queryRetry, queryRetryDelay } from '../src/policies.js';
const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...Object.fromEntries(new Headers(headers)),
    },
  });
const news = {
  items: [],
  nextCursor: null,
  updatedAt: '2026-12-04T07:30:00+02:00',
  stale: false,
};
const unavailable = () =>
  json(
    {
      error: {
        code: 'UPSTREAM_UNAVAILABLE',
        message: 'Andmeallikas pole saadaval.',
      },
    },
    503,
    { 'Retry-After': '12', 'X-Request-ID': 'demo-request' },
  );
function client(fetcher: (request: Request) => Promise<Response>, timeoutMs?: number) {
  return createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: fetcher,
    timeoutMs,
  });
}
describe('generated typed fetch functions', () => {
  it('encodes query/path parameters, includes cookies and returns the DTO directly', async () => {
    const fetcher = vi.fn(async (_request: Request) => json(news));
    const api = client(fetcher);
    expect(
      await getApiV1News(api, {
        params: { query: { topic: 'culture', limit: 7 } },
      }),
    ).toEqual(news);
    const request = fetcher.mock.calls[0]![0];
    expect(request.credentials).toBe('include');
    expect(new URL(request.url).searchParams.get('limit')).toBe('7');
    await getApiV1MarketsBySymbolProfile(api, {
      params: { path: { symbol: 'BRK.B' } },
    });
    expect(fetcher.mock.calls[1]![0].url).toBe(
      'https://hommik.example/api/v1/markets/BRK.B/profile',
    );
  });
  it('preserves localised provider codes and Retry-After without retrying a request itself', async () => {
    const fetcher = vi.fn(async (_request: Request) => unavailable());
    await expect(getApiV1Weather(client(fetcher))).rejects.toMatchObject({
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'Andmeallikas pole saadaval.',
      status: 503,
      retryAfter: 12,
      requestId: 'demo-request',
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('does not expose malformed HTML error bodies', async () => {
    await expect(
      getApiV1News(
        client(async () => new Response('<pre>private provider stack</pre>', { status: 502 })),
      ),
    ).rejects.toMatchObject({
      code: 'HTTP_ERROR',
      message: 'Request failed (502).',
      status: 502,
    });
  });
  it('rejects a late response from the previous authenticated context even if fetch ignores abort', async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const api = client(async (request) => {
      if (new URL(request.url).pathname.endsWith('/news')) {
        await pending;
        return json(news);
      }
      return json({ user: { id: 'next-user' } });
    });
    const old = getApiV1News(api),
      rejection = expect(old).rejects.toMatchObject({
        code: 'CONTEXT_CHANGED',
      }),
      before = api.getSnapshot();
    await postApiV1AuthLogin(api, {
      body: {
        email: 'demo@hommik.example',
        password: 'Fjord!72?Paper-Cobalt#930',
      },
    });
    expect(api.getSnapshot()).not.toBe(before);
    release();
    await rejection;
  });
  it('handles a204 logout as undefined and rotates authentication scope', async () => {
    const fetcher = vi.fn(async (_request: Request) => new Response(null, { status: 204 }));
    const api = client(fetcher),
      before = api.getSnapshot();
    expect(await postApiV1AuthLogout(api)).toBeUndefined();
    expect(api.getSnapshot()).not.toBe(before);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('invalidates an expired session once rather than creating a401 refetch loop', async () => {
    const api = client(async () =>
      json({ error: { code: 'UNAUTHORIZED', message: 'Please sign in.' } }, 401),
    );
    const before = api.getSnapshot();
    await expect(getApiV1AuthMe(api)).rejects.toMatchObject({ status: 401 });
    const expired = api.getSnapshot();
    expect(expired).not.toBe(before);
    await expect(getApiV1AuthMe(api)).rejects.toMatchObject({ status: 401 });
    expect(api.getSnapshot()).toBe(expired);
  });
  it('reads binary and text media using their published representations', async () => {
    const api = client(async (request) =>
      new URL(request.url).pathname === '/metrics'
        ? new Response('# TYPE hommik_sse_clients gauge\n')
        : new Response(new Uint8Array([80, 77, 84, 105, 108, 101, 115, 3])),
    );
    expect(new Uint8Array(await getApiV1MapWorldPmtiles(api))).toEqual(
      new Uint8Array([80, 77, 84, 105, 108, 101, 115, 3]),
    );
    expect(await getMetrics(api)).toContain('# TYPE hommik_sse_clients gauge');
  });
  it('rejects caller cancellation and discards results arriving after its deadline', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      getApiV1News(
        client(async () => json(news)),
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ code: 'REQUEST_ABORTED' });
    await expect(
      getApiV1News(
        client(async () => {
          await new Promise((resolve) => setTimeout(resolve, 30));
          return json(news);
        }, 5),
      ),
    ).rejects.toMatchObject({ code: 'REQUEST_ABORTED' });
  });
  it('keeps stable opaque request identities without placing private parameters/tokens in query keys', () => {
    const api = client(async () => json(news));
    const one = api.queryKey('news', {
      params: { query: { keyword: 'private-search' } },
      headers: { Authorization: 'Bearer private-token' },
    });
    expect(one).toEqual(
      api.queryKey('news', {
        headers: { Authorization: 'Bearer private-token' },
        params: { query: { keyword: 'private-search' } },
      }),
    );
    expect(JSON.stringify(one)).not.toMatch(/private-search|private-token/);
    expect(api.queryKey('news', { params: { query: { keyword: 'other' } } })).not.toEqual(one);
    api.changeAuthentication({ Authorization: 'Bearer new-demo-token' });
    expect(api.queryKey('news', {}).slice(0, 2)).not.toEqual(one.slice(0, 2));
  });
});
it('uses bounded provider-aware retries and documented polling defaults', () => {
  const error = new HommikApiError('UPSTREAM_UNAVAILABLE', 'Unavailable', 503, 12);
  expect(queryRetry(0, error)).toBe(true);
  expect(queryRetry(2, error)).toBe(false);
  expect(queryRetryDelay(0, error)).toBe(12000);
  expect(queryRetry(0, new HommikApiError('NOT_CONFIGURED', 'Off', 503))).toBe(false);
  expect(queryRetry(0, new HommikApiError('UPSTREAM_UNAVAILABLE', 'Later', 503, 120))).toBe(false);
  expect(queryRetry(0, new HommikApiError('UNAUTHORIZED', 'Sign in', 401))).toBe(false);
  expect(queryPolicy('/api/v1/weather').staleTime).toBe(900000);
  expect(queryPolicy('/api/v1/news').refetchInterval).toBe(60000);
  expect(queryPolicy('/api/v1/cities').refetchInterval).toBe(false);
});
it('does not merge requests that use different custom serializers', () => {
  const api = client(async () => json(news));
  const first = () => 'source=one',
    second = () => 'source=two';
  expect(api.queryKey('news', { querySerializer: first })).toEqual(
    api.queryKey('news', { querySerializer: first }),
  );
  expect(api.queryKey('news', { querySerializer: first })).not.toEqual(
    api.queryKey('news', { querySerializer: second }),
  );
});
it('detects an identity change observed through auth/me and rejects pending previous-user data', async () => {
  let user = 'first-user',
    release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const api = client(async (request) => {
    if (new URL(request.url).pathname.endsWith('/news')) {
      await gate;
      return json(news);
    }
    return json({ user: { id: user } });
  });
  await getApiV1AuthMe(api);
  const before = api.getSnapshot(),
    previous = getApiV1News(api),
    rejection = expect(previous).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' });
  user = 'second-user';
  await getApiV1AuthMe(api);
  expect(api.getSnapshot()).not.toBe(before);
  release();
  await rejection;
});
