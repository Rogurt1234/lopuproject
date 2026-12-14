import { createApp } from './app.js';
import { db } from './db/client.js';
import { config } from './config.js';
import { logger } from './logger.js';
import { startJobs } from './jobs/index.js';
import { startAdminWorkers } from './jobs/admin.js';
import { startHomeJobs } from './jobs/home.js';
import { startHouseholdJobs } from './jobs/households.js';
import { startForecastJobs } from './jobs/forecast.js';
import { assertDatabaseMode } from './services/runtime.js';
import { seed } from './db/seed.js';
import { backfillGeotags } from './services/geotagging.js';
import { clusterStories } from './services/stories.js';
import { synchronizeEvents } from './services/events.js';
import { liveMarkets } from './services/market-live.js';
import { closeStreams, startStreamBroker } from './services/stream.js';
import { lifecycle } from './services/readiness.js';
import { leaderService } from './services/leader-service.js';
import { ais } from './services/maps/ais.js';
import { drainJobs } from './services/monitoring.js';
import { startMapJobs } from './jobs/maps.js';
import { checkDatabaseReadiness, databaseReadiness } from './services/database-readiness.js';
import { capabilities } from './services/capabilities.js';
import { flushActivity } from './services/activity-sketch.js';

if (config.NODE_ENV === 'test') throw new Error('Use the isolated test runner for test databases.');
const disabled = capabilities().filter((feature) => feature.missing.length);
if (disabled.length)
  logger.warn(
    {
      features: disabled.map((feature) => feature.id),
      missing: [...new Set(disabled.flatMap((feature) => feature.missing))],
    },
    'Optional features disabled; set their credentials to enable them',
  );

lifecycle.ready = false;
let closing = false,
  initialized = false,
  checking = false;
const stops: (() => unknown)[] = [];
const background = (feature: string, work: () => Promise<unknown>) => {
  void Promise.resolve()
    .then(work)
    .catch((error) =>
      logger.warn(
        { feature, err: error },
        'Background feature unavailable; HTTP service remains running',
      ),
    );
};
process.on('unhandledRejection', (error) =>
  logger.error({ err: error, origin: 'unhandledRejection' }, 'Isolated asynchronous failure'),
);
process.on('uncaughtException', (error) =>
  logger.fatal({ err: error, origin: 'uncaughtException' }, 'Unexpected process callback failure'),
);
async function initialize() {
  if (checking || closing) return;
  checking = true;
  try {
    const databaseOk = await checkDatabaseReadiness();
    if (initialized) {
      lifecycle.ready = databaseOk;
      return;
    }
    if (!databaseOk) {
      lifecycle.ready = false;
      return;
    }
    await assertDatabaseMode();
    if (config.JOBS_ENABLED) await seed();

    initialized = true;
    lifecycle.ready = true;
    for (const start of [
      startAdminWorkers,
      startJobs,
      startHomeJobs,
      startHouseholdJobs,
      startForecastJobs,
      startMapJobs,
    ]) {
      try {
        stops.push(start());
      } catch (error) {
        logger.warn({ err: error, feature: start.name }, 'Optional scheduler unavailable');
      }
    }
    background('stream-broker', async () => {
      const stop = await startStreamBroker();
      if (closing) await stop();
      else stops.push(stop);
    });
    background('reference-data', async () => {
      await (await import('./db/chokepoints.js')).seedChokepoints();
      await backfillGeotags();
      await clusterStories();
      await synchronizeEvents({ backfill: true });
    });
    stops.push(
      leaderService(
        'live-connections',
        async () => {
          await Promise.allSettled([ais.start(), liveMarkets.start()]);
        },
        () => {
          ais.stop();
          liveMarkets.stop();
        },
      ),
    );
    logger.info('Database ready; background services scheduled');
  } catch (error) {
    lifecycle.ready = false;
    logger.warn(
      { err: error, reason: databaseReadiness.reason },
      'Database initialization will retry',
    );
  } finally {
    checking = false;
  }
}
const server = createApp().listen({ port: config.PORT, host: config.HOST, backlog: 2048 }, () => {
  logger.info({ host: config.HOST, port: config.PORT }, 'Hommik backend listening');
  void initialize();
});
server.keepAliveTimeout = 60000;
server.headersTimeout = 65000;
server.on('error', (error) => {
  logger.fatal(
    { err: error, port: config.PORT },
    'Cannot listen; check PORT and the owning process',
  );
  process.exitCode = 1;
});
const probe = setInterval(() => void initialize(), 10000);
probe.unref();
async function shutdown() {
  if (closing) return;
  closing = true;
  lifecycle.draining = true;
  clearInterval(probe);
  closeStreams();
  ais.stop();
  liveMarkets.stop();
  server.closeIdleConnections();
  const timer = setTimeout(() => process.exit(1), 60000);
  timer.unref();
  await Promise.allSettled([
    ...stops.map((stop) => Promise.resolve().then(stop)),
    drainJobs(),
    new Promise<void>((resolve) => server.close(() => resolve())),
  ]);
  await flushActivity();
  await db.$disconnect();
  clearTimeout(timer);
  process.exit(0);
}
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.on(signal, () => background('shutdown', shutdown));
