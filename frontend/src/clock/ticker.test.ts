import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clockSync } from './sync';
import { Ticker } from './ticker';

describe('minute ticker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 12:59:20.000 UTC
    vi.setSystemTime(new Date('2026-12-08T12:59:20.000Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('fires at the next minute boundary, not a minute after subscribing', () => {
    const ticker = new Ticker();
    const seen: string[] = [];
    ticker.subscribe('minute', () => seen.push(new Date(ticker.snapshot('minute')).toISOString()));
    vi.advanceTimersByTime(39_000);
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1_100);
    expect(seen).toEqual(['2026-12-08T13:00:00.000Z']);
    vi.advanceTimersByTime(60_000);
    expect(seen).toEqual(['2026-12-08T13:00:00.000Z', '2026-12-08T13:01:00.000Z']);
  });

  it('re-aims at server time when a sync moves the clock', () => {
    const ticker = new Ticker();
    const seen: number[] = [];
    ticker.subscribe('minute', () => seen.push(ticker.snapshot('minute')));
    // The server is 45 s ahead of this device: its minute ends in 0 s + (60 - 5) … (12:59:20 + 45 s = 13:00:05).
    clockSync.record(Date.now() + 45_000, Date.now(), Date.now());
    ticker.realign();
    expect(new Date(ticker.snapshot('minute')).toISOString()).toBe('2026-12-08T13:00:00.000Z');
    vi.advanceTimersByTime(55_100);
    expect(new Date(seen.at(-1) ?? 0).toISOString()).toBe('2026-12-08T13:01:00.000Z');
  });
});
