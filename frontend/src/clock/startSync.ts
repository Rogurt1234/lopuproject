import { getApiV1Time } from '@hommik/api-client';
import { hommik } from '../api/client';
import { clockSync } from './sync';
import { ticker } from './ticker';

const RESYNC_MS = 10 * 60_000;

/**
 * Keeps the offset fresh: `GET /time` at start, every ten minutes, when the page becomes visible again and after
 * the device wakes. Replies to other calls (feed, heartbeat) add samples on their own (api/client.ts).
 */
export function startClockSync(): () => void {
  let stopped = false;
  const sync = () => {
    if (stopped) return;
    const sentAt = Date.now();
    getApiV1Time(hommik, { params: { query: { timezone: 'Europe/Tallinn' } } })
      .then((time) => clockSync.record(time.unixMs, sentAt, Date.now()))
      .catch(() => undefined);
  };
  const visible = () => {
    if (document.visibilityState === 'visible') sync();
  };
  sync();
  const timer = setInterval(sync, RESYNC_MS);
  document.addEventListener('visibilitychange', visible);
  ticker.onWake = sync;
  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', visible);
    ticker.onWake = null;
  };
}
