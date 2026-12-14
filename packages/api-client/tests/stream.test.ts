import { afterEach, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { createHommikClient } from '../src/client.js';
import { createHommikStream, type HommikStream } from '../src/stream.js';
import { SseParser } from '../src/sse-parser.js';
const fixtures = JSON.parse(
  await readFile(new URL('../../../backend/tests/mocks/examples.json', import.meta.url), 'utf8'),
) as { events: Record<string, unknown> };
const streams: HommikStream[] = [],
  encoder = new TextEncoder();
const frame = (id: string | undefined, type = 'price.tick') =>
  `${id === undefined ? '' : `id: ${id}\n`}event: ${type}\ndata: ${JSON.stringify(fixtures.events[type])}\n\n`;
function response(text: string, end = false, onCancel?: () => void) {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        if (text) controller.enqueue(encoder.encode(text));
        if (end) controller.close();
      },
      cancel() {
        onCancel?.();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
}
function setup(
  fetcher: (request: Request) => Promise<Response>,
  options: Parameters<typeof createHommikStream>[1] = {},
) {
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const stream = createHommikStream(client, { retryBaseMs: 1, maxRetryMs: 2, ...options });
  streams.push(stream);
  return { client, stream };
}
async function until(predicate: () => boolean) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw Error('Stream did not reach expected state');
}
afterEach(() => {
  for (const stream of streams.splice(0)) stream.close();
  vi.useRealTimers();
});
it('parses split CRLF, multiline data, comment heartbeats, retry and empty cursor controls', () => {
  const parser = new SseParser();
  expect(parser.feed(': connected\r')).toEqual([]);
  expect(parser.feed('\nretry: 3000\r\n\r')).toEqual([]);
  expect(
    parser.feed('\nevent: price.tick\r\nid: 7\r\ndata: {\r\ndata: "price": 1}\r\n\r\n'),
  ).toEqual([
    { event: 'message', retry: 3000 },
    { event: 'price.tick', id: '7', data: '{\n"price": 1}' },
  ]);
  expect(parser.feed('id: \n\n')).toEqual([{ event: 'message', id: '' }]);
  expect(parser.feed('id: bad\0cursor\nevent: price.tick\ndata: {}\n\n')).toEqual([
    { event: 'price.tick', data: '{}' },
  ]);
});
it('bounds an unfinished frame while allowing many small frames in one chunk', () => {
  expect(() => new SseParser(20).feed('data: ' + 'x'.repeat(30))).toThrow('STREAM_FRAME_TOO_LARGE');
  expect(new SseParser(20).feed('data: {}\n\n'.repeat(100))).toHaveLength(100);
});
it('resumes with Last-Event-ID and ignores duplicate durable frames', async () => {
  const requests: Request[] = [],
    received: string[] = [];
  const { stream } = setup(async (request) => {
    requests.push(request);
    return requests.length === 1 ? response(frame('1'), true) : response(frame('1') + frame('2'));
  });
  stream.subscribe('price.tick', (_payload, metadata) => {
    received.push(metadata.id!);
  });
  await until(() => received.length === 2);
  stream.close();
  expect(received).toEqual(['1', '2']);
  expect(requests[0]!.headers.get('last-event-id')).toBeNull();
  expect(requests[1]!.headers.get('last-event-id')).toBe('1');
  expect(stream.getCheckpoint()?.eventId).toBe('2');
});
it('decodes UTF8 across chunks and delivers successive id-less position updates', async () => {
  const text = frame(undefined, 'positions.updated').replace('example', 'Õhtu');
  expect(text).toContain('Õhtu');
  const encoded = encoder.encode(text);
  let positions = 0;
  const { stream } = setup(
    async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            for (const byte of encoded) controller.enqueue(new Uint8Array([byte]));
            controller.enqueue(encoded);
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      ),
  );
  stream.subscribe('positions.updated', (_payload, metadata) => {
    expect(metadata.id).toBeNull();
    positions++;
  });
  await until(() => positions === 2);
  expect(stream.getCheckpoint()).toBeUndefined();
});
it('reconnects after an idle heartbeat timeout and bounds a connection that ignores abort', async () => {
  vi.useFakeTimers();
  let calls = 0,
    cancels = 0;
  const idle = setup(
    async () => {
      calls++;
      return response('', false, () => {
        cancels++;
      });
    },
    { idleTimeoutMs: 20 },
  );
  idle.stream.start();
  await vi.advanceTimersByTimeAsync(22);
  expect(calls).toBeGreaterThanOrEqual(2);
  expect(cancels).toBeGreaterThanOrEqual(1);
  idle.stream.close();
  let stalled = 0;
  const connecting = setup(
    async () => {
      stalled++;
      return new Promise<Response>(() => {});
    },
    { connectTimeoutMs: 20 },
  );
  connecting.stream.start();
  await vi.advanceTimersByTimeAsync(22);
  expect(stalled).toBeGreaterThanOrEqual(2);
  connecting.stream.close();
});
it('opens a fresh connection before resync and buffers events until snapshots finish', async () => {
  const requests: Request[] = [],
    received: string[] = [];
  let release!: () => void,
    resyncs = 0;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { stream } = setup(
    async (request) => {
      requests.push(request);
      if (requests.length === 1) return response(frame('1'), true);
      if (requests.length === 2)
        return new Response(
          JSON.stringify({ error: { code: 'STREAM_CURSOR_EXPIRED', message: 'Refresh' } }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        );
      return response(frame('9'));
    },
    {
      onResync: async () => {
        resyncs++;
        expect(requests).toHaveLength(3);
        await gate;
      },
    },
  );
  stream.subscribe('price.tick', (_payload, metadata) => {
    received.push(metadata.id!);
  });
  await until(() => resyncs === 1);
  expect(received).toEqual(['1']);
  expect(requests[2]!.headers.get('last-event-id')).toBeNull();
  release();
  await until(() => received.length === 2);
  expect(received).toEqual(['1', '9']);
});
it('stops at an expired cursor when the core consumer has no snapshot recovery callback', async () => {
  let requests = 0;
  const { stream } = setup(async () => {
    requests++;
    return new Response(
      JSON.stringify({ error: { code: 'STREAM_CURSOR_EXPIRED', message: 'Refresh' } }),
      { status: 409, headers: { 'Content-Type': 'application/json' } },
    );
  });
  stream.start();
  await until(() => stream.getSnapshot().status === 'error');
  expect(stream.getSnapshot().error?.code).toBe('STREAM_CURSOR_EXPIRED');
  expect(requests).toBe(1);
});
it('rejects checkpoint reuse across viewports and authentication changes', async () => {
  const { client, stream } = setup(async () => response(frame('3')), {
    query: { bbox: '20,53,32,66' },
  });
  stream.subscribe('price.tick', () => {});
  await until(() => Boolean(stream.getCheckpoint()));
  const checkpoint = stream.getCheckpoint()!;
  expect(() =>
    createHommikStream(client, { query: { bbox: '-80,-50,-30,10' }, resume: checkpoint }),
  ).toThrow('different authentication or subscription');
  client.rotateScope();
  expect(stream.getSnapshot().status).toBe('closed');
  expect(stream.getCheckpoint()).toBeUndefined();
  expect(() =>
    createHommikStream(client, { query: { bbox: '20,53,32,66' }, resume: checkpoint }),
  ).toThrow('different authentication or subscription');
});
it('cancels the reader on unsubscribe even when the transport ignores AbortSignal', async () => {
  let cancelled = 0,
    received = 0;
  const { stream } = setup(async () =>
    response(frame('1'), false, () => {
      cancelled++;
    }),
  );
  const unsubscribe = stream.subscribe('price.tick', () => {
    received++;
  });
  await until(() => received === 1);
  unsubscribe();
  await until(() => cancelled === 1);
  expect(stream.getSnapshot().status).toBe('closed');
});
it('stops auth failures without a reconnect loop and rejects malformed200 responses', async () => {
  const fetcher = vi.fn(
    async (_request: Request) =>
      new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Sign in' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  const first = setup(fetcher);
  first.stream.start();
  await until(() => first.stream.getSnapshot().status === 'closed');
  expect(fetcher).toHaveBeenCalledTimes(1);
  const second = setup(
    async () => new Response('{}', { headers: { 'Content-Type': 'application/json' } }),
  );
  second.stream.start();
  await until(() => second.stream.getSnapshot().status === 'error');
  expect(second.stream.getSnapshot().error?.code).toBe('INVALID_RESPONSE');
});
it('honours HTTP Retry-After before reconnecting', async () => {
  vi.useFakeTimers();
  let calls = 0;
  const { stream } = setup(async () =>
    ++calls === 1
      ? new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Later' } }), {
          status: 429,
          headers: { 'Content-Type': 'application/json', 'Retry-After': '2' },
        })
      : response(''),
  );
  stream.start();
  await vi.advanceTimersByTimeAsync(1999);
  expect(calls).toBe(1);
  await vi.advanceTimersByTimeAsync(2);
  expect(calls).toBe(2);
  stream.close();
});
it('stops malformed/oversized frames and handler errors instead of replaying them forever', async () => {
  const malformed = setup(async () => response('id: 1\nevent: price.tick\ndata: {bad}\n\n'));
  malformed.stream.start();
  await until(() => malformed.stream.getSnapshot().status === 'error');
  expect(malformed.stream.getSnapshot().error?.code).toBe('INVALID_STREAM_FRAME');
  const oversized = setup(async () => response('data: ' + 'x'.repeat(100)), {
    maxFrameCharacters: 20,
  });
  oversized.stream.start();
  await until(() => oversized.stream.getSnapshot().status === 'error');
  expect(oversized.stream.getSnapshot().error?.code).toBe('INVALID_STREAM_FRAME');
  const broken = setup(async () => response(frame('1')));
  broken.stream.subscribe('price.tick', () => {
    throw Error('private callback diagnostic');
  });
  await until(() => broken.stream.getSnapshot().status === 'error');
  expect(broken.stream.getSnapshot().error?.message).not.toContain('private');
});
it('closes the old epoch and never delivers a late old-scope response', async () => {
  let release!: () => void,
    received = 0,
    cancelled = 0;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { client, stream } = setup(async () => {
    await gate;
    return response(frame('1'), false, () => {
      cancelled++;
    });
  });
  stream.subscribe('price.tick', () => {
    received++;
  });
  client.rotateScope();
  release();
  await until(() => cancelled === 1);
  expect(received).toBe(0);
  expect(stream.getCheckpoint()).toBeUndefined();
});
it('can close and reopen in the same scope without an old epoch cancelling its replacement', async () => {
  let release!: () => void,
    calls = 0,
    cancelled = 0;
  const received: string[] = [];
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { stream } = setup(async () => {
    calls++;
    if (calls === 1) {
      await gate;
      return response(frame('1'), false, () => {
        cancelled++;
      });
    }
    return response(frame('2'));
  });
  stream.subscribe('price.tick', (_payload, metadata) => {
    received.push(metadata.id!);
  });
  stream.close();
  stream.start();
  await until(() => received.length === 1);
  release();
  await until(() => cancelled === 1);
  expect(received).toEqual(['2']);
  expect(stream.getSnapshot().status).toBe('open');
});
it('honours the SSE retry directive and keeps heartbeat-only connections alive', async () => {
  vi.useFakeTimers();
  let calls = 0;
  const retry = setup(async () =>
    ++calls === 1 ? response('retry: 3000\n\n' + frame('1'), true) : response(''),
  );
  retry.stream.start();
  await vi.advanceTimersByTimeAsync(2999);
  expect(calls).toBe(1);
  await vi.advanceTimersByTimeAsync(2);
  expect(calls).toBe(2);
  retry.stream.close();
  let heartbeats = 0,
    controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  const alive = setup(
    async () => {
      heartbeats++;
      return new Response(
        new ReadableStream<Uint8Array>({
          start(value) {
            controller = value;
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      );
    },
    { idleTimeoutMs: 20 },
  );
  alive.stream.start();
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 5; i++) {
    await vi.advanceTimersByTimeAsync(10);
    controller!.enqueue(encoder.encode(': heartbeat\n\n'));
    await vi.advanceTimersByTimeAsync(0);
  }
  expect(heartbeats).toBe(1);
  await vi.advanceTimersByTimeAsync(22);
  expect(heartbeats).toBeGreaterThanOrEqual(2);
  alive.stream.close();
});
it('acknowledges unknown future event ids without exposing untyped payloads', async () => {
  const requests: Request[] = [],
    received: string[] = [];
  const { stream } = setup(async (request) => {
    requests.push(request);
    return requests.length === 1
      ? response('id: 3\nevent: future.event\ndata: new-format\n\n', true)
      : response(frame('4'));
  });
  stream.subscribe('price.tick', (_payload, metadata) => {
    received.push(metadata.id!);
  });
  await until(() => received.length === 1);
  expect(received).toEqual(['4']);
  expect(requests[1]!.headers.get('last-event-id')).toBe('3');
});
it('refuses checkpoints from a different subscription', async () => {
  const requests: Request[] = [];
  const { client, stream } = setup(
    async (req) => {
      requests.push(req);
      return response(frame('8'));
    },
    { query: { symbols: 'AAPL' } },
  );
  stream.subscribe('price.tick', () => {});
  await until(() => Boolean(stream.getCheckpoint()));
  expect(new URL(requests[0]!.url).searchParams.get('symbols')).toBe('AAPL');
  const resume = stream.getCheckpoint()!;
  expect(() =>
    createHommikStream(client, { query: { symbols: 'MSFT' }, resume }),
  ).toThrow('different authentication or subscription');
  const resumed = createHommikStream(client, {
    query: { symbols: 'AAPL' },
    resume,
  });
  expect(resumed.getCheckpoint()).toEqual(resume);
  resumed.close();
});
it('clears private replay state and stops dispatch immediately after device unpairing', async () => {
  let unpaired = 0,
    prices = 0;
  const { stream } = setup(async () => response(frame('5', 'device.unpaired') + frame('6')));
  stream.subscribe('device.unpaired', () => {
    unpaired++;
  });
  stream.subscribe('price.tick', () => {
    prices++;
  });
  await until(() => unpaired === 1);
  expect(prices).toBe(0);
  expect(stream.getSnapshot().status).toBe('closed');
  expect(stream.getCheckpoint()).toBeUndefined();
});
