import { acquireJobLease, renewJobLease, releaseJobLease } from './job-leases.js';
import { logger } from '../logger.js';
export function leaderService(name: string, start: () => Promise<unknown>, stop: () => void) {
  let lease: Awaited<ReturnType<typeof acquireJobLease>> = null,
    busy = false,
    closed = false;
  const tick = async () => {
    if (busy || closed) return;
    busy = true;
    try {
      if (lease) {
        if (!(await renewJobLease(lease, 45000))) {
          stop();
          lease = null;
        }
        return;
      }
      const acquired = await acquireJobLease(name, 45000);
      if (!acquired) return;
      if (closed) {
        await releaseJobLease(acquired);
        return;
      }
      lease = acquired;
      await start();
    } catch (error) {
      stop();
      if (lease) await releaseJobLease(lease).catch(() => undefined);
      lease = null;
      logger.error({ service: name, err: error }, 'Leader service failed');
    } finally {
      busy = false;
    }
  };
  let pending: Promise<void> | undefined;
  const run = () => {
    if (busy) return;
    pending = tick();
  };
  const timer = setInterval(run, 10000);
  timer.unref();
  run();
  return async () => {
    closed = true;
    clearInterval(timer);
    stop();
    await pending;
    stop();
    if (lease) await releaseJobLease(lease);
    lease = null;
  };
}
