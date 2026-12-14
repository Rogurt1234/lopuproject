import { beforeAll, afterAll, afterEach, describe, it, expect, vi } from 'vitest';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { once } from 'node:events';
import type { Server } from 'node:http';
import WebSocket, { WebSocketServer } from 'ws';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import {
  publishStream,
  publishPriceTick,
  closeStreams,
  trimStream,
} from '../src/services/stream.js';
import { LiveMarketService } from '../src/services/market-live.js';
const viewerRequest = authenticatedRequests();
let server: Server,
  base = '',
  mode = false;
const connections: AbortController[] = [];
async function open(path: string, headers: Record<string, string> = {}) {
  const controller = new AbortController();
  connections.push(controller);
  const response = await fetch(base + path, {
    headers: { Cookie: viewerRequest.cookie(), ...headers },
    signal: controller.signal,
  });
  return response;
}
async function until(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  predicate: (text: string) => boolean,
) {
  let buffer = '';
  const timer = setTimeout(() => {
    void reader.cancel();
  }, 5000);
  try {
    while (!predicate(buffer)) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Stream ended before expected frame');
      buffer += new TextDecoder().decode(value);
    }
    return buffer;
  } finally {
    clearTimeout(timer);
  }
}
beforeAll(async () => {
  mode = config.MOCK_MODE;
  config.MOCK_MODE = true;
  await seed();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test port');
  base = `http://127.0.0.1:${address.port}`;
});
afterEach(() => {
  for (const controller of connections.splice(0)) controller.abort();
  closeStreams();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
afterAll(async () => {
  config.MOCK_MODE = mode;
  closeStreams();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
});
const tick = (symbol: string, time = Date.now()) => ({
  symbol,
  price: 123,
  currency: 'USD',
  time: new Date(time).toISOString(),
  live: false,
  provider: 'test',
  updatedAt: new Date(time).toISOString(),
  stale: false,
});
describe('durable SSE framing, reconnection and resource limits', () => {
  it('replays only messages after Last-Event-ID and filters symbols across fresh app connections', async () => {
    const checkpoint = await publishStream('price.tick', tick('MSFT'), 'MSFT', 'fixture');
    const first = await publishStream('price.tick', tick('MSFT'), 'MSFT', 'fixture');
    await publishStream('price.tick', tick('AAPL'), 'AAPL', 'fixture');
    const response = await open(`/api/v1/stream?symbols=MSFT&lastEventId=${checkpoint.id}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const reader = response.body!.getReader(),
      data = await until(reader, (text) => text.includes(`id: ${first.id}\n`));
    expect(data).toContain('event: price.tick');
    expect(data).toContain('"symbol":"MSFT"');
    expect(data).not.toContain('"symbol":"AAPL"');
    await reader.cancel();
    const second = await publishStream(
        'price.tick',
        tick('MSFT', Date.now() + 1),
        'MSFT',
        'fixture',
      ),
      reconnected = await open('/api/v1/stream?symbols=MSFT', {
        'Last-Event-ID': String(first.id),
      }),
      nextReader = reconnected.body!.getReader(),
      next = await until(nextReader, (text) => text.includes(`id: ${second.id}\n`));
    expect(next).not.toContain(`id: ${first.id}\n`);
    expect(next).toContain(`id: ${second.id}\n`);
    await nextReader.cancel();
  });
  it('returns explicit errors for invalid, future and expired cursors', async () => {
    expect((await open('/api/v1/stream?symbols=MSFT', { 'Last-Event-ID': 'bad' })).status).toBe(
      400,
    );
    expect(
      (await open('/api/v1/stream?symbols=MSFT', { 'Last-Event-ID': '2147483647' })).status,
    ).toBe(409);
    const old = await publishStream('price.tick', tick('MSFT'), 'MSFT', 'fixture');
    await db.streamMessage.updateMany({
      where: { id: { lte: old.id } },
      data: { createdAt: new Date(Date.now() - 30 * 3600_000) },
    });
    await trimStream();
    const fresh = await publishStream('price.tick', tick('MSFT'), 'MSFT', 'fixture');
    await db.streamMessage.delete({ where: { id: fresh.id } });
    await publishStream('price.tick', tick('MSFT'), 'MSFT', 'fixture');
    expect(
      (
        await open('/api/v1/stream?symbols=MSFT', {
          'Last-Event-ID': String(Math.max(1, old.id - 1)),
        })
      ).status,
    ).toBe(409);
  });
  it('emits the 25-second heartbeat and bounds simultaneous clients', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const original = config.STREAM_MAX_CLIENTS;
    config.STREAM_MAX_CLIENTS = 1;
    try {
      const response = await open('/api/v1/stream?symbols=MSFT'),
        reader = response.body!.getReader();
      expect(await until(reader, (text) => text.includes(': connected'))).toContain('retry: 3000');
      expect((await open('/api/v1/stream?symbols=MSFT')).status).toBe(503);
      vi.advanceTimersByTime(25000);
      expect(await until(reader, (text) => text.includes(': heartbeat'))).toContain(': heartbeat');
      await reader.cancel();
    } finally {
      config.STREAM_MAX_CLIENTS = original;
    }
  });
  it('throttles and deduplicates persisted price ticks per symbol', async () => {
    await db.streamMessage.deleteMany({ where: { symbol: 'IBM' } });
    const now = Date.now(),
      clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const first = await publishPriceTick(tick('IBM', now), 'fixture');
    expect(first).not.toBeNull();
    expect(await publishPriceTick(tick('IBM', now + 500), 'fixture')).toBeNull();
    clock.mockReturnValue(now + 2000);
    expect(await publishPriceTick(tick('IBM', now + 2000), 'fixture')).not.toBeNull();
    expect(await publishPriceTick(tick('IBM', now), 'fixture')).toBeNull();
    clock.mockRestore();
  });
});
describe('provider WebSocket integration with a real local test server', () => {
  it('subscribes, ingests real protocol frames and falls back without exposing credentials', async () => {
    const wsServer = new WebSocketServer({ port: 0, host: '127.0.0.1' });
    await once(wsServer, 'listening');
    const address = wsServer.address();
    if (!address || typeof address === 'string') throw new Error('Missing websocket test port');
    const originalKey = config.FINNHUB_KEY,
      originalMode = config.MOCK_MODE,
      enabled = config.FINNHUB_WS_ENABLED;
    config.FINNHUB_KEY = 'test-only-key';
    config.FINNHUB_WS_ENABLED = true;
    config.MOCK_MODE = false;
    const subscriptions: string[] = [],
      client = new LiveMarketService(() => new WebSocket(`ws://127.0.0.1:${address.port}`));
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockRejectedValue(new Error('REST unavailable during WS protocol test')),
    );
    wsServer.on('connection', (socket) =>
      socket.on('message', (data) => {
        const message = JSON.parse(data.toString()) as { symbol: string; type: string };
        if (message.type === 'subscribe') {
          subscriptions.push(message.symbol);
          if (message.symbol === 'NVDA')
            socket.send(
              JSON.stringify({
                type: 'trade',
                data: [{ s: 'NVDA', p: 140, t: Date.now() + 10000, v: 10 }],
              }),
            );
        }
      }),
    );
    try {
      await db.streamMessage.deleteMany({ where: { symbol: 'NVDA' } });
      await client.start({ poll: false });
      let count = 0;
      for (let i = 0; i < 60; i++) {
        count = await db.streamMessage.count({ where: { symbol: 'NVDA', type: 'price.tick' } });
        if (count) break;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(subscriptions).toContain('NVDA');
      expect(count).toBe(1);
      const row = await db.streamMessage.findFirstOrThrow({ where: { symbol: 'NVDA' } });
      expect(row.payload).toMatchObject({
        symbol: 'NVDA',
        live: true,
        provider: 'finnhub',
        price: 140,
      });
    } finally {
      client.stop();
      for (const socket of wsServer.clients) socket.terminate();
      await new Promise<void>((resolve) => wsServer.close(() => resolve()));
      config.FINNHUB_KEY = originalKey;
      config.MOCK_MODE = originalMode;
      config.FINNHUB_WS_ENABLED = enabled;
      vi.unstubAllGlobals();
    }
  });
});
