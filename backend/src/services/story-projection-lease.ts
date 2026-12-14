import { setTimeout as delay } from 'node:timers/promises';
import { acquireJobLease } from './job-leases.js';

export async function acquireStoryProjectionLease() {
  const deadline = performance.now() + 30000;
  let backoff = 100;
  while (true) {
    // Keep the existing clustering key so older cluster writers also exclude this work.
    const lease = await acquireJobLease('story-clustering', 180000);
    if (lease) return lease;
    const remaining = deadline - performance.now();
    if (remaining <= 0) return null;
    await delay(Math.min(backoff, remaining));
    backoff = Math.min(1000, backoff * 2);
  }
}
