import { randomBytes, createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { config } from '../src/config.js';
import { assertTestDatabase } from './test-environment.mjs';

if (config.NODE_ENV !== 'test' || !process.send)
  throw new Error('Screen load worker requires an isolated, real-mode database clone.');
let blockedUpstreamRequests = 0;
globalThis.fetch = async () => {
  blockedUpstreamRequests++;
  throw new Error('LOAD_TEST_UPSTREAM_DISABLED');
};
assertTestDatabase(process.env);
const { db } = await import('../src/db/client.js');
const { defaultPreferences } = await import('../src/services/preferences.js');
const { createApp } = await import('../src/app.js');
const { refreshScreenSnapshots } = await import('../src/services/screen.js');
const { closeStreams, startStreamBroker, streamClientCount } = await import(
  '../src/services/stream.js'
);
const { checkDatabaseReadiness } = await import('../src/services/database-readiness.js');
const { assertDatabaseMode } = await import('../src/services/runtime.js');
if (!(await checkDatabaseReadiness())) throw new Error('Load clone migrations are not current.');
await assertDatabaseMode();
const preferences = await defaultPreferences();
preferences.readingHistoryEnabled = false;
const count = 500,
  batch = randomUUID(),
  tokens: string[] = [];
for (let offset = 0; offset < count; offset += 50) {
  await db.$transaction(
    async (tx) => {
      for (let index = offset; index < offset + 50; index++) {
        const token = randomBytes(32).toString('hex'),
          id = batch + ':' + index;
        tokens.push(token);
        await tx.user.create({
          data: {
            id,
            email: `screen-load-${id}@hommik.invalid`,
            passwordHash: randomBytes(48).toString('hex'),
            emailVerified: true,
            displayName: `Screen load ${index}`,
            preferences: {
              create: {
                cityId: 'tallinn',
                sources: preferences.sources,
                topics: [],
                watchlist: preferences.watchlist,
                layout: preferences.layout,
                language: 'et',
                readingHistoryEnabled: false,
                document: preferences,
              },
            },
            sessions: {
              create: {
                id: createHmac('sha256', config.SESSION_SECRET).update(token).digest('hex'),
                expiresAt: new Date(Date.now() + 3600000),
              },
            },
          },
        });
      }
    },
    { timeout: 30000 },
  );
}
const server = createApp().listen({ host: '127.0.0.1', port: 0, backlog: 2048 });
server.keepAliveTimeout = 60000;
server.headersTimeout = 65000;
await once(server, 'listening');
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Load server has no port.');
const stopBroker = await startStreamBroker();
let building = false;
const timer = setInterval(() => {
  if (building) return;
  building = true;
  void refreshScreenSnapshots().finally(() => {
    building = false;
  });
}, 15000);
timer.unref();
const lag = monitorEventLoopDelay({ resolution: 20 });
lag.enable();
let cpu = process.cpuUsage(),
  started = performance.now();
process.send?.({ type: 'ready', base: `http://127.0.0.1:${address.port}`, tokens });
process.on('message', (message: { type: string }) => {
  if (message.type === 'reset-metrics') {
    cpu = process.cpuUsage();
    started = performance.now();
    lag.reset();
    process.send?.({ type: 'metrics-reset' });
  }
  if (message.type === 'metrics') {
    const usage = process.cpuUsage(cpu),
      elapsed = performance.now() - started;
    process.send?.({
      type: 'metrics',
      data: {
        elapsedMs: Math.round(elapsed),
        cpuOneCorePct: Math.round((usage.user + usage.system) / (elapsed * 10)),
        rssBytes: process.memoryUsage().rss,
        heapUsedBytes: process.memoryUsage().heapUsed,
        eventLoopP95Ms: Math.round(lag.percentile(95) / 1e6),
        streamClients: streamClientCount(),
        blockedUpstreamRequests,
      },
    });
  }
  if (message.type === 'stop')
    void (async () => {
      clearInterval(timer);
      closeStreams();
      await stopBroker();
      lag.disable();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await db.$disconnect();
      process.exit(0);
    })();
});
process.on('disconnect', () => process.exit(1));
