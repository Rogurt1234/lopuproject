import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../src/db/client.js';
import { leaderService } from '../src/services/leader-service.js';
import { drainJobs, monitoredJob } from '../src/services/monitoring.js';
const stops: Array<() => Promise<void>> = [];
const until = async (condition: () => boolean | Promise<boolean>) => {
  for (let i = 0; i < 200; i++) {
    if (await condition()) return;
    await delay(5);
  }
  throw new Error('Leader did not reach expected state');
};
beforeAll(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }));
afterEach(async () => {
  for (const stop of stops.splice(0)) await stop();
  vi.restoreAllMocks();
  await db.jobLease.deleteMany({ where: { name: { startsWith: 'leader-test-' } } });
});
afterAll(async () => {
  vi.useRealTimers();
  await db.$disconnect();
});
it('elects one live-connection leader and hands over after its owner stops', async () => {
  const first = vi.fn().mockResolvedValue(undefined),
    second = vi.fn().mockResolvedValue(undefined);
  const a = leaderService('leader-test-pair', first, () => {});
  stops.push(a);
  await until(() => first.mock.calls.length === 1);
  const b = leaderService('leader-test-pair', second, () => {});
  stops.push(b);
  await delay(30);
  expect(second).not.toHaveBeenCalled();
  await a();
  await vi.advanceTimersByTimeAsync(10000);
  await until(() => second.mock.calls.length === 1);
  await b();
});
it('stops work when lease renewal fails and releases a failed startup', async () => {
  const started = vi.fn().mockResolvedValue(undefined),
    stop = vi.fn();
  stops.push(leaderService('leader-test-lost', started, stop));
  await until(() => started.mock.calls.length === 1);
  await db.jobLease.update({
    where: { name: 'leader-test-lost' },
    data: { expiresAt: new Date(0) },
  });
  await vi.advanceTimersByTimeAsync(10000);
  await until(() => stop.mock.calls.length > 0);
  const failed = vi.fn().mockRejectedValue(new Error('startup failed'));
  stops.push(leaderService('leader-test-failed', failed, () => {}));
  await until(
    async () =>
      failed.mock.calls.length === 1 &&
      !(await db.jobLease.findUnique({ where: { name: 'leader-test-failed' } })),
  );
});
it('waits for an in-flight startup and active jobs during graceful shutdown', async () => {
  let finish: () => void = () => {};
  const start = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    ),
    stop = vi.fn(),
    close = leaderService('leader-test-pending', start, stop);
  stops.push(close);
  await until(() => start.mock.calls.length === 1);
  let ended = false;
  const closing = close().then(() => {
    ended = true;
  });
  await delay(10);
  expect(ended).toBe(false);
  finish();
  await closing;
  expect(stop).toHaveBeenCalledTimes(2);
  let complete: () => void = () => {};
  const task = monitoredJob(
    'leader-test-drain',
    () =>
      new Promise<void>((resolve) => {
        complete = resolve;
      }),
  );
  await until(async () =>
    Boolean(await db.jobRun.findFirst({ where: { name: 'leader-test-drain', status: 'running' } })),
  );
  const drain = drainJobs();
  complete();
  await Promise.all([task, drain]);
});
