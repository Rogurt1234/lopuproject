import type { AdminJobRequest } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../logger.js';
import { adminJobRequestSchema } from '../../api/admin-types.js';
import { monitoredJob } from '../monitoring.js';
import { runBackgroundJob } from '../../lib/job-context.js';
import { adminPage, dateCursor, metadata, pageRows, requireCurrentAdmin } from './common.js';
import { finishAdminAudit } from './audit.js';
import { manualJobAllowed, executeManualJob } from './job-catalog.js';

export const jobRequestDto = (row: AdminJobRequest) =>
  adminJobRequestSchema.parse({
    id: row.id,
    name: row.name,
    status: row.status,
    jobRunId: row.jobRunId,
    errorCode: row.errorCode,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt?.toISOString() ?? null,
    finishedAt: row.finishedAt?.toISOString() ?? null,
  });
export async function createJobRequest(actorId: string, name: string, auditId?: string) {
  if (!manualJobAllowed(name))
    throw new AppError(403, 'JOB_MANUAL_FORBIDDEN', 'This job cannot be run manually.');
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const request = await tx.adminJobRequest.create({ data: { name, requestedById: actorId } });
      await finishAdminAudit(tx, auditId, 202);
      return request;
    }),
  );
  setImmediate(
    () =>
      void drainAdminJobRequests().catch((error: unknown) =>
        logger.error({ err: error }, 'Administrator job queue will retry'),
      ),
  );
  return { request: jobRequestDto(row), ...metadata() };
}
export async function listJobRequests(value: unknown) {
  const query = adminPage.parse(value),
    cursor = query.cursor
      ? await db.adminJobRequest.findUnique({ where: { id: query.cursor } })
      : null;
  if (query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown job request cursor.');
  const rows = await db.adminJobRequest.findMany({
      where: dateCursor(cursor),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    }),
    page = pageRows(rows, query.limit, (row) => row.id);
  return { requests: page.rows.map(jobRequestDto), nextCursor: page.nextCursor, ...metadata() };
}
async function claimRequest() {
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      const now = new Date(),
        eligible = { OR: [{ status: 'queued' }, { status: 'running', leaseUntil: { lte: now } }] };
      const row = await tx.adminJobRequest.findFirst({
        where: eligible,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: {
          jobRun: true,
          requestedBy: { select: { role: true, emailVerified: true, disabledAt: true } },
        },
      });
      if (!row) return null;
      const claimed = await tx.adminJobRequest.updateMany({
        where: { id: row.id, attempts: row.attempts, ...eligible },
        data: {
          status: 'running',
          attempts: { increment: 1 },
          leaseUntil: new Date(+now + 120000),
          startedAt: row.startedAt ?? now,
        },
      });
      if (!claimed.count) return null;
      return { ...row, attempts: row.attempts + 1 };
    }),
  );
}
let pending: Promise<void> | undefined;
export function drainAdminJobRequests() {
  if (pending) return pending;
  pending = runBackgroundJob('admin-job-queue', async () => {
    for (let processed = 0; processed < 10; processed++) {
      const row = await claimRequest();
      if (!row) return;
      const guard = { id: row.id, attempts: row.attempts, status: 'running' };
      const finish = (status: 'success' | 'failed' | 'skipped', errorCode: string | null) =>
        databaseWrite(() =>
          db.adminJobRequest.updateMany({
            where: guard,
            data: { status, errorCode, leaseUntil: null, finishedAt: new Date() },
          }),
        );
      if (row.jobRun && row.jobRun.status !== 'running') {
        await finish(
          row.jobRun.status === 'success'
            ? 'success'
            : row.jobRun.status === 'skipped'
              ? 'skipped'
              : 'failed',
          row.jobRun.error,
        );
        continue;
      }
      if (
        !row.requestedBy ||
        row.requestedBy.disabledAt ||
        !row.requestedBy.emailVerified ||
        row.requestedBy.role !== 'admin'
      ) {
        await finish('failed', 'FORBIDDEN');
        continue;
      }
      if (row.attempts > 3) {
        await finish('failed', 'JOB_FAILED');
        continue;
      }
      const renewal = setInterval(() => {
        void databaseWrite(() =>
          db.adminJobRequest.updateMany({
            where: guard,
            data: { leaseUntil: new Date(Date.now() + 120000) },
          }),
        ).catch((error: unknown) =>
          logger.warn({ err: error, requestId: row.id }, 'Administrator job lease renewal failed'),
        );
      }, 30000);
      renewal.unref();
      try {
        const ran = await monitoredJob(
          row.name,
          async () => {
            await executeManualJob(row.name);
            return true;
          },
          'manual',
          async (jobRunId) => {
            await databaseWrite(() =>
              db.adminJobRequest.updateMany({ where: guard, data: { jobRunId } }),
            );
          },
        );
        await finish(ran ? 'success' : 'skipped', ran ? null : 'LEASE_HELD');
      } catch (error) {
        await finish(
          error instanceof AppError && error.code === 'FEATURE_DISABLED' ? 'skipped' : 'failed',
          error instanceof AppError ? error.code : 'JOB_FAILED',
        );
        logger.error(
          { err: error, requestId: row.id, job: row.name },
          'Manually requested ingestion failed',
        );
      } finally {
        clearInterval(renewal);
      }
    }
  }).finally(() => {
    pending = undefined;
  });
  return pending;
}
