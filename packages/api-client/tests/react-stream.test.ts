import { afterEach, expect, it } from 'vitest';
import { createElement, StrictMode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFile } from 'node:fs/promises';
import { createHommikClient } from '../src/client.js';
import { HommikProvider, useStream, useStreamEvent, useNews } from '../src/react.js';
const fixtures = JSON.parse(
  await readFile(new URL('../../../backend/tests/mocks/examples.json', import.meta.url), 'utf8'),
) as { events: Record<string, unknown> };
const roots: ReactTestRenderer[] = [],
  caches: QueryClient[] = [],
  encoder = new TextEncoder();
const frame = (id: string) =>
  `id: ${id}\nevent: price.tick\ndata: ${JSON.stringify(fixtures.events['price.tick'])}\n\n`;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
async function until(predicate: () => boolean) {
  for (let i = 0; i < 100; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    if (predicate()) return;
  }
  throw Error('Stream hook did not settle');
}
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  for (const cache of caches.splice(0)) cache.clear();
});
it('replaces its stream when the subscribed market symbols change', async () => {
  const requests: Request[] = [];
  let cancelled = 0;
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async (req) => {
      requests.push(req);
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(': connected\n\n'));
          },
          cancel() {
            cancelled++;
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      );
    },
  });
  const cache = new QueryClient();
  caches.push(cache);
  function Observer({ symbols }: { symbols: string }) {
    useStream({ query: { symbols }, retryBaseMs: 1, maxRetryMs: 2 });
    return null;
  }
  const tree = (symbols: string) =>
    createElement(
      QueryClientProvider,
      { client: cache },
      createElement(HommikProvider, { client }, createElement(Observer, { symbols })),
    );
  let root!: ReactTestRenderer;
  act(() => {
    root = create(tree('AAPL'));
  });
  roots.push(root);
  await until(() => requests.length === 1);
  act(() => root.update(tree('MSFT')));
  await until(() => requests.length === 2 && cancelled >= 1);
  expect(new URL(requests[1]!.url).searchParams.get('symbols')).toBe('MSFT');
});
it('honours enabled:false, updates handler refs without reconnecting, and releases its reader on unmount', async () => {
  let calls = 0,
    cancelled = 0,
    controller: ReadableStreamDefaultController<Uint8Array> | undefined,
    status = '',
    versionSeen = 0;
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async () => {
      calls++;
      return new Response(
        new ReadableStream<Uint8Array>({
          start(value) {
            controller = value;
          },
          cancel() {
            cancelled++;
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      );
    },
  });
  const cache = new QueryClient();
  caches.push(cache);
  function Observer({ enabled, version }: { enabled: boolean; version: number }) {
    const stream = useStream({ enabled, retryBaseMs: 1, maxRetryMs: 2 });
    status = stream.status;
    useStreamEvent(stream.stream, 'price.tick', () => {
      versionSeen = version;
    });
    return null;
  }
  const tree = (enabled: boolean, version: number) =>
    createElement(
      StrictMode,
      null,
      createElement(
        QueryClientProvider,
        { client: cache },
        createElement(HommikProvider, { client }, createElement(Observer, { enabled, version })),
      ),
    );
  let root!: ReactTestRenderer;
  act(() => {
    root = create(tree(false, 1));
  });
  roots.push(root);
  await until(() => status === 'idle');
  expect(calls).toBe(0);
  act(() => root.update(tree(true, 1)));
  await until(() => status === 'open');
  act(() => root.update(tree(true, 2)));
  controller!.enqueue(encoder.encode(frame('1')));
  await until(() => versionSeen === 2);
  expect(calls).toBe(1);
  act(() => root.unmount());
  roots.splice(roots.indexOf(root), 1);
  await until(() => cancelled === 1);
});
it('refreshes active scoped snapshots after an expired cursor before applying the fresh stream', async () => {
  let first: ReadableStreamDefaultController<Uint8Array> | undefined,
    streamCalls = 0,
    newsCalls = 0,
    latest = '',
    observed = false;
  const old = '2026-12-03T07:30:00+02:00',
    fresh = '2026-12-04T07:30:00+02:00';
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async (request) => {
      if (new URL(request.url).pathname.endsWith('/news')) {
        newsCalls++;
        return json({
          items: [],
          nextCursor: null,
          updatedAt: streamCalls < 3 ? old : fresh,
          stale: false,
        });
      }
      streamCalls++;
      if (streamCalls === 2)
        return json({ error: { code: 'STREAM_CURSOR_EXPIRED', message: 'Refresh' } }, 409);
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            if (streamCalls === 1) first = controller;
            controller.enqueue(encoder.encode(frame(streamCalls === 1 ? '1' : '9')));
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      );
    },
  });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  function Observer() {
    latest = useNews().data?.updatedAt ?? '';
    const stream = useStream({ retryBaseMs: 1, maxRetryMs: 2 });
    useStreamEvent(stream.stream, 'price.tick', (_payload, metadata) => {
      if (metadata.id === '9') observed = latest === fresh;
    });
    return null;
  }
  let root!: ReactTestRenderer;
  act(() => {
    root = create(
      createElement(
        QueryClientProvider,
        { client: cache },
        createElement(HommikProvider, { client }, createElement(Observer)),
      ),
    );
  });
  roots.push(root);
  await until(() => latest === old && Boolean(first));
  first!.close();
  await until(() => observed);
  expect(newsCalls).toBeGreaterThanOrEqual(2);
  expect(streamCalls).toBe(3);
});
it('closes the initial HTTP snapshot/stream handshake gap', async () => {
  let release!: () => void,
    opened = false,
    initial = false,
    observed = false;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const old = '2026-12-03T07:30:00+02:00',
    fresh = '2026-12-04T07:30:00+02:00';
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async (request) => {
      if (new URL(request.url).pathname.endsWith('/news'))
        return json({ items: [], nextCursor: null, updatedAt: opened ? fresh : old, stale: false });
      await gate;
      opened = true;
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(frame('9')));
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      );
    },
  });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  function Observer() {
    const news = useNews();
    initial ||= news.data?.updatedAt === old;
    const stream = useStream();
    useStreamEvent(stream.stream, 'price.tick', () => {
      observed = cache
        .getQueryCache()
        .getAll()
        .some((query) => {
          const data = query.state.data as { updatedAt?: string } | undefined;
          return data?.updatedAt === fresh;
        });
    });
    return null;
  }
  let root!: ReactTestRenderer;
  act(() => {
    root = create(
      createElement(
        QueryClientProvider,
        { client: cache },
        createElement(HommikProvider, { client }, createElement(Observer)),
      ),
    );
  });
  roots.push(root);
  await until(() => initial);
  release();
  await until(() => observed);
});
