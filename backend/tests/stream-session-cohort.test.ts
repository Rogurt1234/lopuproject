import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { startStreamBroker, closeStreams, streamClientCount } from '../src/services/stream.js';

const firstViewer = authenticatedRequests(),
  secondViewer = authenticatedRequests();
let server: ReturnType<ReturnType<typeof createApp>['listen']>, base: string;
beforeAll(async () => {
  await seed();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test port');
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  closeStreams();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
});
it('keeps new sessions outside an in-flight cohort and still closes a revoked session', async () => {
  const controllers: AbortController[] = [];
  let release!: () => void, entered!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queried = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const original = db.session.findMany.bind(db.session);
  const query = vi.spyOn(db.session, 'findMany').mockImplementationOnce((args) => {
    const pending = (async () => {
      const result = await original(args);
      entered();
      await gate;
      return result;
    })();
    // This paused read is awaited directly; preserve Prisma's Promise brand for the spy.
    return Object.defineProperty(pending, Symbol.toStringTag, {
      value: 'PrismaPromise',
    }) as ReturnType<typeof db.session.findMany>;
  });
  const stop = await startStreamBroker();
  const open = async (cookie: string) => {
    const abort = new AbortController();
    controllers.push(abort);
    const response = await fetch(base + '/api/v1/stream?topics=notifications', {
      headers: { Cookie: cookie },
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]),
    });
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const reader = response.body!.getReader();
    await reader.read();
  };
  try {
    await open(firstViewer.cookie());
    await Promise.race([
      queried,
      delay(5000).then(() => {
        throw new Error('Broker did not query sessions');
      }),
    ]);
    await open(secondViewer.cookie());
    expect(streamClientCount()).toBe(2);
    release();
    await delay(config.SSE_BROKER_MS + 50);
    expect(streamClientCount()).toBe(2);
    const token = secondViewer.cookie().split('=')[1]!;
    await db.session.delete({
      where: { id: createHmac('sha256', config.SESSION_SECRET).update(token).digest('hex') },
    });
    for (let attempt = 0; attempt < 100 && streamClientCount() !== 1; attempt++) await delay(50);
    expect(streamClientCount()).toBe(1);
  } finally {
    release();
    controllers.forEach((controller) => controller.abort());
    closeStreams();
    await stop();
    query.mockRestore();
  }
});
