import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { AppError } from '../src/lib/errors.js';
import * as catalog from '../src/services/admin/job-catalog.js';
import { drainAdminJobRequests } from '../src/services/admin/job-requests.js';

let actorId = '';
const ids: string[] = [],
  runs: string[] = [];
beforeAll(async () => {
  actorId = (
    await db.user.create({
      data: {
        email: 'v11-jobs-' + randomUUID() + '@hommik.test',
        displayName: 'Job queue test',
        passwordHash: 'no-login-test-account',
        role: 'admin',
        emailVerified: true,
      },
    })
  ).id;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await drainAdminJobRequests();
});
afterAll(async () => {
  await db.adminJobRequest.deleteMany({ where: { id: { in: ids } } });
  await db.jobRun.deleteMany({
    where: { OR: [{ id: { in: runs } }, { adminRequest: { requestedById: actorId } }] },
  });
  await db.user.deleteMany({ where: { id: actorId } });
  await db.$disconnect();
});
async function enqueue(
  extra: { status?: string; attempts?: number; leaseUntil?: Date; jobRunId?: string } = {},
) {
  const row = await db.adminJobRequest.create({
    data: { name: 'currency', requestedById: actorId, ...extra },
  });
  ids.push(row.id);
  return row;
}
it('persists actual provider failure against both the request and its linked job run', async () => {
  vi.spyOn(catalog, 'executeManualJob').mockRejectedValue(
    new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Unavailable'),
  );
  const row = await enqueue();
  await drainAdminJobRequests();
  const result = await db.adminJobRequest.findUniqueOrThrow({
    where: { id: row.id },
    include: { jobRun: true },
  });
  expect(result.status).toBe('failed');
  expect(result.errorCode).toBe('UPSTREAM_UNAVAILABLE');
  expect(result.jobRun?.status).toBe('failed');
  runs.push(result.jobRunId!);
});
it('recovers a queued request and an expired worker lease, while coalescing local drains', async () => {
  const execute = vi.spyOn(catalog, 'executeManualJob').mockResolvedValue(undefined);
  const row = await enqueue({ status: 'running', attempts: 1, leaseUntil: new Date(0) });
  await Promise.all([drainAdminJobRequests(), drainAdminJobRequests()]);
  const result = await db.adminJobRequest.findUniqueOrThrow({ where: { id: row.id } });
  expect(result.status).toBe('success');
  expect(result.attempts).toBe(2);
  expect(execute).toHaveBeenCalledTimes(1);
  runs.push(result.jobRunId!);
});
it('recovers a committed terminal job result without executing ingestion again', async () => {
  const execute = vi.spyOn(catalog, 'executeManualJob').mockResolvedValue(undefined);
  const run = await db.jobRun.create({
    data: { name: 'currency', trigger: 'manual', status: 'success', finishedAt: new Date() },
  });
  runs.push(run.id);
  const row = await enqueue({ status: 'running', leaseUntil: new Date(0), jobRunId: run.id });
  await drainAdminJobRequests();
  expect(execute).not.toHaveBeenCalled();
  expect((await db.adminJobRequest.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
    'success',
  );
});
it('refuses queued work after the requesting account is disabled', async () => {
  const execute = vi.spyOn(catalog, 'executeManualJob').mockResolvedValue(undefined);
  const row = await enqueue();
  await db.user.update({ where: { id: actorId }, data: { disabledAt: new Date() } });
  try {
    await drainAdminJobRequests();
    expect(execute).not.toHaveBeenCalled();
    expect((await db.adminJobRequest.findUniqueOrThrow({ where: { id: row.id } })).errorCode).toBe(
      'FORBIDDEN',
    );
  } finally {
    await db.user.update({ where: { id: actorId }, data: { disabledAt: null } });
  }
});
