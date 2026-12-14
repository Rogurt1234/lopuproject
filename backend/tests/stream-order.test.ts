import { beforeAll, afterAll, it, expect } from 'vitest';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { seed } from '../src/db/seed.js';
import { setTimeout as delay } from 'node:timers/promises';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import {
  startStreamBroker,
  closeStreams,
  publishStream,
  streamClientCount,
} from '../src/services/stream.js';
import { appendMessage, STREAM_COMMIT_LOCK } from '../src/services/stream-write.js';
const viewerRequest = authenticatedRequests();
const server = createApp().listen(0, '127.0.0.1');
let base = '',
  stop: () => Promise<void>;
const payload = () => ({
  area: 'ee',
  date: new Date().toISOString().slice(0, 10),
  resolutionMinutes: 15,
  slotCount: 96,
  updatedAt: new Date().toISOString(),
  stale: false,
});
const data = () => ({ type: 'electricity.published', payload: payload(), origin: 'real' });
beforeAll(async () => {
  await seed();
  if (!server.listening) await new Promise<void>((resolve) => server.once('listening', resolve));
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  stop = await startStreamBroker();
});
afterAll(async () => {
  closeStreams();
  await stop();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
});
it('delivers an earlier remote row before a newer local publish without losing either cursor', async () => {
  const abort = new AbortController();
  try {
    const response = await fetch(base + '/api/v1/stream', {
        headers: { Cookie: viewerRequest.cookie() },
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(5000)]),
      }),
      reader = response.body!.getReader();
    await reader.read();
    const earlier = await db.streamMessage.create({ data: data() }),
      later = await publishStream('electricity.published', payload());
    let text = '';
    while (!text.includes(`id: ${later.id}\n`)) {
      const chunk = await reader.read();
      if (chunk.done) break;
      text += new TextDecoder().decode(chunk.value);
    }
    expect(text).toContain(`id: ${earlier.id}\n`);
    expect(text.indexOf(`id: ${earlier.id}\n`)).toBeLessThan(text.indexOf(`id: ${later.id}\n`));
  } finally {
    abort.abort();
  }
});
it('does not make the first viewer drain an idle historical backlog before receiving live updates', async () => {
  for (let i = 0; i < 100 && streamClientCount(); i++) await delay(5);
  expect(streamClientCount()).toBe(0);
  await db.streamMessage.createMany({ data: Array.from({ length: 5000 }, data) });
  await delay(config.SSE_BROKER_MS * 2 + 100);
  const abort = new AbortController();
  try {
    const response = await fetch(base + '/api/v1/stream', {
        headers: { Cookie: viewerRequest.cookie() },
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(1500)]),
      }),
      reader = response.body!.getReader();
    await reader.read();
    const message = await publishStream('electricity.published', payload());
    let text = '';
    while (!text.includes(`id: ${message.id}\n`)) {
      const result = await reader.read();
      if (result.done) throw new Error('Stream ended before the new live message');
      text += new TextDecoder().decode(result.value);
    }
    expect(text).toContain(`id: ${message.id}\n`);
    expect(text).not.toContain('id: ' + (message.id - 5000) + '\n');
  } finally {
    abort.abort();
  }
});
it('serializes PostgreSQL appends until the previous publisher commits', async () => {
  let unlock: () => void = () => {},
    held = false,
    completed = false;
  const gate = new Promise<void>((resolve) => {
    unlock = resolve;
  });
  const first = db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${STREAM_COMMIT_LOCK}::integer,1::integer)`;
      held = true;
      await gate;
      return tx.streamMessage.create({ data: data() });
    },
    { timeout: 10000 },
  );
  try {
    for (let i = 0; i < 200 && !held; i++) await delay(5);
    expect(held).toBe(true);
    const second = appendMessage(data()).then((row) => {
      completed = true;
      return row;
    });
    await delay(50);
    expect(completed).toBe(false);
    unlock();
    const [a, b] = await Promise.all([first, second]);
    expect(b.id).toBeGreaterThan(a.id);
  } finally {
    unlock();
    await first;
  }
});
