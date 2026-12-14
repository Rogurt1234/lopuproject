import { describe, expect, it } from 'vitest';
import { ClockSync } from './sync';

describe('server clock offset', () => {
  it('takes the server time at the reply plus half the round trip', () => {
    const sync = new ClockSync();
    // Sent at 1000, answered at 1200 (200 ms round trip); the server said 61_100 when it replied.
    sync.record(61_100, 1000, 1200);
    expect(sync.offset).toBe(61_100 + 100 - 1200);
  });

  it('uses the median of the last five samples, so one bad reading does not move the clock', () => {
    const sync = new ClockSync();
    for (const offset of [500, 510, 490, 30_000, 505]) sync.record(1000 + offset, 990, 1010);
    expect(sync.offset).toBe(505);
    sync.record(1505, 990, 1010);
    // The oldest sample (500) has dropped out: 510, 490, 30000, 505, 505.
    expect(sync.sampleCount).toBe(5);
    expect(sync.offset).toBe(505);
  });

  it('ignores slow round trips', () => {
    const sync = new ClockSync();
    expect(sync.record(5000, 0, 1500)).toBe(false);
    expect(sync.sampleCount).toBe(0);
  });

  it("falls back to the feed's correction until it has samples of its own", () => {
    const sync = new ClockSync();
    sync.setFallback(-42_000);
    expect(sync.now(100_000)).toBe(58_000);
    sync.record(100_000, 99_990, 100_010);
    expect(sync.offset).toBe(0);
  });
});
