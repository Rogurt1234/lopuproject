import { databaseWrite } from '../db/write.js';
import { db } from '../db/client.js';
import { Prisma } from '@prisma/client';
import { AppError } from '../lib/errors.js';

import { acquireJobLease, renewJobLease, releaseJobLease } from './job-leases.js';
import { startTimer } from './metrics.js';
import { runBackgroundJob } from '../lib/job-context.js';
export const DEFAULT_UPSTREAMS = [
  'www.valitsus.ee',
  'www.terviseamet.ee',
  'tartunlp-tts',
  'api.tartunlp.ai',
  'translation.local',
  'calendar.google',
  'calendar.outlook',
  'calendar.ics',
  'api.open-meteo.com',
  'air-quality-api.open-meteo.com',
  'dashboard.elering.ee',
  'api.frankfurter.dev',
  'query1.finance.yahoo.com',
  'api.coingecko.com',
  'nasdaqbaltic.com',
  'transport.tallinn.ee',
  'www.ilmateenistus.ee',
  'news.err.ee',
  'www.err.ee',
  'www.postimees.ee',
  'api.delfi.ee',
  'feeds.bbci.co.uk',
  'www.theguardian.com',
  'www.aljazeera.com',
  'rss.dw.com',
  'www.france24.com',
  'feeds.npr.org',
  'feeds.arstechnica.com',
  'www.theverge.com',
];
export async function recordUpstream(name: string, success: boolean) {
  try {
    await databaseWrite(() =>
      db.upstreamStatus.upsert({
        where: { name },
        create: {
          name,
          status: success ? 'ok' : 'stale',
          checkedAt: new Date(),
          lastSuccessAt: success ? new Date() : null,
        },
        update: {
          status: success ? 'ok' : 'stale',
          checkedAt: new Date(),
          ...(success ? { lastSuccessAt: new Date() } : {}),
        },
      }),
    );
  } catch {
    /* Monitoring must not replace the original data/error. */
  }
}
const activeJobs = new Set<Promise<unknown>>();
export function jobFailureCode(error: unknown) {
  if (error instanceof AppError) return error.code;
  return error instanceof Prisma.PrismaClientKnownRequestError && /^P\d{4}$/.test(error.code)
    ? 'PRISMA_' + error.code
    : 'JOB_FAILED';
}
export async function drainJobs() {
  await Promise.allSettled([...activeJobs]);
}
export function monitoredJob<T>(
  name: string,
  work: () => Promise<T>,
  trigger: 'manual' | 'startup' | 'cron' | 'audit' = 'manual',
  onStart?: (id: string) => Promise<void>,
) {
  const task = runMonitoredJob(name, work, trigger, onStart);
  activeJobs.add(task);
  void task.finally(() => activeJobs.delete(task)).catch(() => undefined);
  return task;
}
async function runMonitoredJob<T>(
  name: string,
  work: () => Promise<T>,
  trigger: 'manual' | 'startup' | 'cron' | 'audit' = 'manual',
  onStart?: (id: string) => Promise<void>,
): Promise<T | undefined> {
  const lease = await acquireJobLease(name);
  if (!lease) {
    const skippedAt = new Date();
    const skipped = await databaseWrite(() =>
      db.jobRun.create({
        data: {
          name,
          trigger,
          status: 'skipped',
          startedAt: skippedAt,
          finishedAt: skippedAt,
          error: 'LEASE_HELD',
        },
      }),
    );
    await onStart?.(skipped.id);
    return undefined;
  }
  const renewal = setInterval(() => {
    void renewJobLease(lease).catch(() => undefined);
  }, 30000);
  renewal.unref();
  const stopTimer = startTimer('hommik_job_duration_seconds', { job: name });
  let row: { id: string } | undefined;
  try {
    row = await databaseWrite(() =>
      db.jobRun.create({ data: { name, trigger, startedAt: new Date() } }),
    );
    await onStart?.(row.id);
    const result = await runBackgroundJob(name, work);
    await databaseWrite(() =>
      db.$transaction(async (tx) => {
        const current = await tx.jobLease.updateMany({
          where: { ...lease, expiresAt: { gt: new Date() } },
          data: { owner: lease.owner },
        });
        if (!current.count) throw new AppError(503, 'JOB_LEASE_LOST', 'The job lease was lost.');
        await tx.jobRun.update({
          where: { id: row!.id },
          data: { status: 'success', finishedAt: new Date() },
        });
      }),
    );
    return result;
  } catch (error) {
    if (row)
      await databaseWrite(() =>
        db.jobRun.update({
          where: { id: row!.id },
          data: {
            status:
              error instanceof AppError && error.code === 'FEATURE_DISABLED' ? 'skipped' : 'failed',
            finishedAt: new Date(),
            error: jobFailureCode(error),
          },
        }),
      );
    throw error;
  } finally {
    clearInterval(renewal);
    stopTimer();
    await releaseJobLease(lease).catch(() => undefined);
  }
}
export { healthStatus } from './health.js';
