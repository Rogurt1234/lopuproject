import { db } from '../db/client.js';
import { config } from '../config.js';
import { within } from '../lib/deadline.js';
import { sourceHealth, definitions, sourceConfigured } from './maps/sources.js';
import { homeHealth } from './home-health.js';
import { calendarHealth } from './calendars/health.js';
import { forecastHealth } from './forecast/manage.js';
import { DEFAULT_UPSTREAMS } from './monitoring.js';
import { lifecycle } from './readiness.js';
import { databaseReadiness } from './database-readiness.js';
import { capabilities } from './capabilities.js';
import { singleFlight } from './cache.js';

export async function healthStatus() {
  return singleFlight('health-snapshot', calculateHealth);
}
async function calculateHealth() {
  const connected = await within(
    singleFlight('health-database-probe', () => db.$queryRaw`SELECT 1`),
    1200,
  ).then(
    () => true,
    () => false,
  );
  const [
    upstreamResult,
    jobResult,
    sourceResult,
    homeResult,
    calendarResult,
    forecastResult,
    serviceResult,
  ] = await Promise.allSettled([
    connected ? within(db.upstreamStatus.findMany(), 1000) : Promise.resolve([]),
    connected
      ? within(db.jobRun.groupBy({ by: ['name', 'status'], _max: { finishedAt: true } }), 1000)
      : Promise.resolve([]),
    connected
      ? within(sourceHealth(), 1000)
      : Promise.resolve(
          definitions.map(([id, name, attribution, licenseUrl]) => ({
            id,
            name,
            attribution,
            licenseUrl,
            configured: sourceConfigured(id),
            available: false,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastError: 'DATABASE_UNAVAILABLE',
          })),
        ),
    connected ? within(homeHealth(), 1000) : Promise.resolve([]),
    connected ? within(calendarHealth(), 1000) : Promise.resolve([]),
    connected ? within(forecastHealth(), 1000) : Promise.resolve([]),
    config.FORECAST_ENABLED && config.FORECAST_SERVICE_TOKEN.length >= 32
      ? fetch(new URL('/health', config.FORECAST_SERVICE_URL), { signal: AbortSignal.timeout(700) })
          .then(async (response) => {
            await response.body?.cancel();
            return response.ok;
          })
          .catch(() => false)
      : Promise.resolve(false),
  ]);
  const rows = upstreamResult.status === 'fulfilled' ? upstreamResult.value : [];
  const jobRows = jobResult.status === 'fulfilled' ? jobResult.value : [];
  const upstreams = [...new Set([...DEFAULT_UPSTREAMS, ...rows.map((row) => row.name)])].map(
    (name) => {
      const row = rows.find((row) => row.name === name);
      const status: 'ok' | 'stale' | 'unknown' = !row
        ? 'unknown'
        : row.status !== 'ok' || !row.lastSuccessAt || +row.lastSuccessAt < Date.now() - 86400000
          ? 'stale'
          : 'ok';
      return { name, status, lastSuccessAt: row?.lastSuccessAt?.toISOString() ?? null };
    },
  );
  const jobs = [
    ...new Set([
      'news',
      'electricity',
      'currency',
      'markets',
      'cleanup',
      'national-transit',
      'alert-rules',
      'notification-email',
      'digests',
      'map-layers',
      'home-automations',
      'household-reminders',
      ...jobRows.map((row) => row.name),
    ]),
  ]
    .sort()
    .map((name) => ({
      name,
      lastSuccessfulAt:
        jobRows
          .find((row) => row.name === name && row.status === 'success')
          ?._max.finishedAt?.toISOString() ?? null,
    }));
  const lastSuccessfulJobAt =
    jobs
      .flatMap((job) => (job.lastSuccessfulAt ? [job.lastSuccessfulAt] : []))
      .sort()
      .at(-1) ?? null;
  const forecast = {
    configured: config.FORECAST_ENABLED && config.FORECAST_SERVICE_TOKEN.length >= 32,
    available: serviceResult.status === 'fulfilled' && serviceResult.value,
    lastError:
      serviceResult.status === 'fulfilled' && serviceResult.value
        ? null
        : 'FORECAST_SERVICE_UNAVAILABLE',
    checkedAt: new Date().toISOString(),
  };
  return {
    dataSources: [sourceResult, homeResult, calendarResult, forecastResult].flatMap((result) =>
      result.status === 'fulfilled' ? result.value : [],
    ),
    mode: 'real' as const,
    jobsEnabled: config.JOBS_ENABLED,
    status:
      connected && upstreams.every((row) => row.status === 'ok')
        ? ('ok' as const)
        : ('degraded' as const),
    database: connected ? ('ok' as const) : ('error' as const),
    upstreams,
    lastSuccessfulJobAt,
    jobs,
    forecast,
    integrations: capabilities(),
    readiness: {
      ready: connected && lifecycle.ready && !lifecycle.draining,
      draining: lifecycle.draining,
      reason: !connected
        ? 'DATABASE_UNAVAILABLE'
        : lifecycle.ready
          ? 'ok'
          : databaseReadiness.reason,
      checkedAt: databaseReadiness.checkedAt,
    },
  };
}
