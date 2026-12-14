import { afterEach, afterAll, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { acquireJobLease, releaseJobLease, renewJobLease } from '../src/services/job-leases.js';
import { monitoredJob } from '../src/services/monitoring.js';
import { jobRunSchema } from '../src/api/v8-operations.js';
import fixture from './fixtures/job-recovery.json' with { type: 'json' };
const prefix = 'job-recovery-' + randomUUID() + '-';
const name = (suffix: string) => prefix + suffix;
const oldRun = (jobName: string) =>
  db.jobRun.create({
    data: {
      name: jobName,
      trigger: 'cron',
      status: 'running',
      startedAt: new Date(Date.now() - 10000),
    },
  });
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await db.jobLease.deleteMany({ where: { name: { startsWith: prefix } } });
  await db.jobRun.deleteMany({ where: { name: { startsWith: prefix } } });
});
afterAll(() => db.$disconnect());
it('keeps the existing DTO and reconciles only orphaned same-name running records on a new lease', async () => {
  jobRunSchema.parse(fixture);
  const jobName = name('fresh'),
    old = await oldRun(jobName),
    unrelated = await oldRun(name('unrelated'));
  const success = await db.jobRun.create({
    data: { name: jobName, status: 'success', finishedAt: new Date(), trigger: 'manual' },
  });
  const lease = await acquireJobLease(jobName);
  expect(lease).not.toBeNull();
  const recovered = await db.jobRun.findUniqueOrThrow({ where: { id: old.id } });
  expect(recovered).toMatchObject({ status: 'failed', error: 'JOB_INTERRUPTED', trigger: 'cron' });
  expect(recovered.finishedAt).not.toBeNull();
  jobRunSchema.parse(JSON.parse(JSON.stringify(recovered)));
  expect((await db.jobRun.findUniqueOrThrow({ where: { id: unrelated.id } })).status).toBe(
    'running',
  );
  expect((await db.jobRun.findUniqueOrThrow({ where: { id: success.id } })).status).toBe('success');
  await releaseJobLease(lease!);
});
it('leaves a valid lease/run alone, recovers expiry atomically and excludes a second contender', async () => {
  const jobName = name('takeover'),
    old = await oldRun(jobName),
    first = { name: jobName, owner: randomUUID() };
  await db.jobLease.create({ data: { ...first, expiresAt: new Date(Date.now() + 60000) } });
  expect(await acquireJobLease(jobName)).toBeNull();
  expect((await db.jobRun.findUniqueOrThrow({ where: { id: old.id } })).status).toBe('running');
  await db.jobLease.update({ where: { name: jobName }, data: { expiresAt: new Date(0) } });
  const choices = await Promise.all([acquireJobLease(jobName), acquireJobLease(jobName)]);
  expect(choices.filter(Boolean)).toHaveLength(1);
  const next = choices.find(Boolean)!;
  expect((await db.jobRun.findUniqueOrThrow({ where: { id: old.id } })).error).toBe(
    'JOB_INTERRUPTED',
  );
  expect(await renewJobLease(first)).toBe(false);
  await releaseJobLease(first);
  expect(await renewJobLease(next)).toBe(true);
  await releaseJobLease(next);
});
it('cannot report late success after takeover or release its successor lease before a heartbeat tick', async () => {
  const jobName = name('late');
  let finish: ((value: number) => void) | undefined;
  const task = monitoredJob(
    jobName,
    () =>
      new Promise<number>((resolve) => {
        finish = resolve;
      }),
  );
  const outcome = task.then(
    (value) => ({ value, error: null }),
    (error) => ({ value: null, error: error as { code: string } }),
  );
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'), { timeout: 5000, interval: 10 });
  const row = await db.jobRun.findFirstOrThrow({ where: { name: jobName, status: 'running' } });
  await db.jobLease.update({ where: { name: jobName }, data: { expiresAt: new Date(0) } });
  const successor = await acquireJobLease(jobName);
  expect(successor).not.toBeNull();
  expect((await db.jobRun.findUniqueOrThrow({ where: { id: row.id } })).error).toBe(
    'JOB_INTERRUPTED',
  );
  finish!(42);
  expect((await outcome).error).toMatchObject({ code: 'JOB_LEASE_LOST' });
  expect((await db.jobRun.findUniqueOrThrow({ where: { id: row.id } })).status).toBe('failed');
  expect(await renewJobLease(successor!)).toBe(true);
  await releaseJobLease(successor!);
});
it('requires a still-owned lease at completion even if it disappears before the renewal interval', async () => {
  const jobName = name('missing');
  await expect(
    monitoredJob(jobName, async () => {
      await db.jobLease.delete({ where: { name: jobName } });
      return 42;
    }),
  ).rejects.toMatchObject({ code: 'JOB_LEASE_LOST' });
  expect((await db.jobRun.findFirstOrThrow({ where: { name: jobName } })).status).toBe('failed');
});
it('keeps skipped start/finish times equal without executing work', async () => {
  const jobName = name('skipped'),
    lease = await acquireJobLease(jobName),
    work = vi.fn();
  expect(await monitoredJob(jobName, work)).toBeUndefined();
  expect(work).not.toHaveBeenCalled();
  const row = await db.jobRun.findFirstOrThrow({ where: { name: jobName } });
  expect(row.status).toBe('skipped');
  expect(+row.finishedAt!).toBe(+row.startedAt);
  await releaseJobLease(lease!);
});
it('uses fresh transactional ownership after a transient heartbeat error', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const jobName = name('transient');
  let finish: ((value: number) => void) | undefined;
  const task = monitoredJob(
    jobName,
    () =>
      new Promise<number>((resolve) => {
        finish = resolve;
      }),
  );
  const outcome = task.then(
    (value) => ({ value, error: null }),
    (error) => ({ value: null, error: error as Error }),
  );
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'), { timeout: 5000, interval: 10 });
  const renewal = vi
    .spyOn(db.jobLease, 'updateMany')
    .mockRejectedValueOnce(new Error('Transient lease heartbeat failure'));
  await vi.advanceTimersByTimeAsync(30000);
  expect(renewal).toHaveBeenCalled();
  finish!(42);
  expect(await outcome).toEqual({ value: 42, error: null });
  expect((await db.jobRun.findFirstOrThrow({ where: { name: jobName } })).status).toBe('success');
});
