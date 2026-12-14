import { afterEach, expect, it, vi } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider, skipToken } from '@tanstack/react-query';
import { createHommikClient, type HommikClient } from '../src/client.js';
import { HommikProvider, useNews, useLogin, useGetApiV1CountriesByIso2 } from '../src/react.js';
const roots: ReactTestRenderer[] = [],
  caches: QueryClient[] = [];
const news = {
  items: [],
  nextCursor: null,
  updatedAt: '2026-12-04T07:30:00+02:00',
  stale: false,
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
function mount(client: HommikClient, children: ReactNode) {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: 3 } },
  });
  caches.push(cache);
  let root!: ReactTestRenderer;
  act(() => {
    root = create(
      createElement(
        QueryClientProvider,
        { client: cache },
        createElement(HommikProvider, { client }, children),
      ),
    );
  });
  roots.push(root);
  return { root, cache };
}
async function until(predicate: () => boolean) {
  for (let n = 0; n < 100; n++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    if (predicate()) return;
  }
  throw Error('Hook did not reach the expected state');
}
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  for (const cache of caches.splice(0)) cache.clear();
});
it('shares an inferred typed query between consumers and permits a typed select', async () => {
  const fetcher = vi.fn(async (_request: Request) => json(news)),
    client = createHommikClient({
      baseUrl: 'https://hommik.example',
      fetch: fetcher,
    });
  let successes = 0,
    length: number | undefined;
  function First() {
    const query = useNews();
    if (query.isSuccess) successes |= 1;
    return null;
  }
  function Second() {
    const query = useNews({}, { select: (data) => data.items.length });
    length = query.data;
    if (query.isSuccess) successes |= 2;
    return null;
  }
  mount(client, [createElement(First, { key: 'first' }), createElement(Second, { key: 'second' })]);
  await until(() => successes === 3);
  expect(length).toBe(0);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('disables required-parameter requests with skipToken', async () => {
  const fetcher = vi.fn(async (_request: Request) => json(news));
  let idle = false;
  function Observer() {
    const query = useGetApiV1CountriesByIso2(skipToken);
    idle = query.fetchStatus === 'idle';
    return null;
  }
  mount(
    createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher }),
    createElement(Observer),
  );
  await until(() => idle);
  expect(fetcher).not.toHaveBeenCalled();
});
it('clears the previous account cache immediately and loads the new scope', async () => {
  let first = true,
    currentCursor: string | null | undefined;
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async () => json({ ...news, nextCursor: first ? 'private-old-cursor' : null }),
  });
  function Observer() {
    currentCursor = useNews().data?.nextCursor;
    return null;
  }
  const { cache } = mount(client, createElement(Observer));
  await until(() => currentCursor === 'private-old-cursor');
  first = false;
  act(() =>
    client.changeAuthentication({
      Authorization: 'Bearer demo-second-account',
    }),
  );
  expect(
    cache
      .getQueryCache()
      .getAll()
      .some((query) => JSON.stringify(query.state.data)?.includes('private-old-cursor')),
  ).toBe(false);
  await until(() => currentCursor === null);
});
it('clears scoped queries on provider unmount', async () => {
  let ready = false;
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async () => json(news),
  });
  function Observer() {
    ready = useNews().isSuccess;
    return null;
  }
  const { root, cache } = mount(client, createElement(Observer));
  await until(() => ready);
  expect(cache.getQueryCache().getAll().length).toBe(1);
  act(() => root.unmount());
  roots.splice(roots.indexOf(root), 1);
  expect(cache.getQueryCache().getAll()).toHaveLength(0);
});
it('never automatically repeats a login mutation even if the host enables mutation retries', async () => {
  const fetcher = vi.fn(async (_request: Request) =>
    json({ error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Unavailable' } }, 503),
  );
  let mutate: ReturnType<typeof useLogin>['mutateAsync'] | undefined;
  function Observer() {
    mutate = useLogin().mutateAsync;
    return null;
  }
  mount(
    createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher }),
    createElement(Observer),
  );
  await act(async () => {
    await expect(
      mutate!({
        body: {
          email: 'demo@hommik.example',
          password: 'Fjord!72?Paper-Cobalt#930',
        },
      }),
    ).rejects.toMatchObject({ status: 503 });
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('drops cached login credentials and resets the observer after a successful authentication boundary', async () => {
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async () => json({ user: { id: 'demo-next-user' } }),
  });
  let state: ReturnType<typeof useLogin> | undefined;
  function Observer() {
    state = useLogin();
    return null;
  }
  const { cache } = mount(client, createElement(Observer));
  await act(async () => {
    const result = await state!.mutateAsync({
      body: {
        email: 'demo@hommik.example',
        password: 'Fjord!72?Paper-Cobalt#930',
      },
    });
    expect(result.user.id).toBe('demo-next-user');
  });
  await until(() => state!.isIdle);
  expect(state!.variables).toBeUndefined();
  expect(state!.data).toBeUndefined();
  expect(cache.getMutationCache().getAll()).toHaveLength(0);
});
