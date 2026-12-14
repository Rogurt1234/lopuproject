import { it, expect, vi, afterEach } from 'vitest';
const work = vi.hoisted(() => ({ jobs: vi.fn(), broadcasts: vi.fn(), diagnostics: vi.fn() }));
vi.mock('../src/services/admin/job-requests.js', () => ({ drainAdminJobRequests: work.jobs }));
vi.mock('../src/services/admin/broadcasts.js', () => ({ deliverBroadcasts: work.broadcasts }));
vi.mock('../src/services/admin/diagnostics.js', () => ({
  expireDiagnosticRecords: work.diagnostics,
}));
import { startAdminWorkers } from '../src/jobs/admin.js';
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});
it('holds one admin tick during a stalled dependency and stops without queuing replacement work', async () => {
  vi.useFakeTimers();
  let release: () => void = () => {};
  work.jobs.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  work.broadcasts.mockResolvedValue(undefined);
  work.diagnostics.mockResolvedValue(undefined);
  const stop = startAdminWorkers();
  await vi.advanceTimersByTimeAsync(60000);
  expect(work.jobs).toHaveBeenCalledTimes(1);
  expect(work.broadcasts).toHaveBeenCalledTimes(1);
  expect(work.diagnostics).toHaveBeenCalledTimes(1);
  release();
  await vi.advanceTimersByTimeAsync(5000);
  expect(work.jobs).toHaveBeenCalledTimes(2);
  stop();
  await vi.advanceTimersByTimeAsync(60000);
  expect(work.jobs).toHaveBeenCalledTimes(2);
});
