import { useSyncExternalStore } from 'react';
import { clockSync, serverNow } from './sync';

type Unit = 'minute' | 'second';
const SIZE: Record<Unit, number> = { minute: 60_000, second: 1000 };
/** A timer this late means the page slept (screen off, suspended tab): the clock re-syncs. */
const WAKE_LATE_MS = 5000;

/**
 * Minute and second boundaries in server time. Each fires from a fresh `setTimeout` aimed just past the next
 * boundary (re-aligned every time, never `setInterval`), so a clock updates exactly at :00 and drift cannot build up.
 * Only subscribers re-render: the clock digits, and whatever selects a value that changes with time.
 */
export class Ticker {
  private listeners: Record<Unit, Set<() => void>> = { minute: new Set(), second: new Set() };
  private timers: Partial<Record<Unit, ReturnType<typeof setTimeout>>> = {};
  private stamps: Record<Unit, number> = { minute: 0, second: 0 };
  onWake: (() => void) | null = null;
  /**
   * The wall sets this to the motion scheduler's quiet moment: subscribers re-render after a running scene switch,
   * never during it (the stored value is already the new one).
   */
  gate: (() => Promise<void>) | null = null;

  constructor() {
    this.stamps = { minute: this.floor('minute'), second: this.floor('second') };
  }

  subscribe(unit: Unit, listener: () => void): () => void {
    this.listeners[unit].add(listener);
    if (this.listeners[unit].size === 1) this.schedule(unit);
    return () => {
      this.listeners[unit].delete(listener);
      if (this.listeners[unit].size === 0) {
        clearTimeout(this.timers[unit]);
        delete this.timers[unit];
      }
    };
  }

  snapshot(unit: Unit): number {
    return this.stamps[unit];
  }

  /** After the offset changed (a sync), the boundaries move: re-aim the timers and tell subscribers. */
  realign(): void {
    (['minute', 'second'] as const).forEach((unit) => {
      const stamp = this.floor(unit);
      const changed = stamp !== this.stamps[unit];
      this.stamps[unit] = stamp;
      if (this.listeners[unit].size === 0) return;
      clearTimeout(this.timers[unit]);
      this.schedule(unit);
      if (changed) this.listeners[unit].forEach((listener) => listener());
    });
  }

  private floor(unit: Unit): number {
    return Math.floor(serverNow() / SIZE[unit]) * SIZE[unit];
  }

  private schedule(unit: Unit): void {
    const size = SIZE[unit];
    const wait = size - (serverNow() % size) + 3;
    const expected = Date.now() + wait;
    this.timers[unit] = setTimeout(() => {
      if (Date.now() - expected > WAKE_LATE_MS) this.onWake?.();
      this.stamps[unit] = this.floor(unit);
      const notify = () => this.listeners[unit].forEach((listener) => listener());
      if (this.gate) void this.gate().then(notify);
      else notify();
      if (this.listeners[unit].size > 0) this.schedule(unit);
    }, wait);
  }
}

export const ticker = new Ticker();
clockSync.subscribe(() => ticker.realign());

/** The current minute in server time (ms at :00), re-rendering once a minute. */
export function useMinute(): number {
  return useSyncExternalStore(
    (listener) => ticker.subscribe('minute', listener),
    () => ticker.snapshot('minute'),
  );
}

/** The current second, only while `enabled` (a clock with seconds shown); otherwise the minute. */
export function useSecond(enabled: boolean): number {
  return useSyncExternalStore(
    (listener) => ticker.subscribe(enabled ? 'second' : 'minute', listener),
    () => ticker.snapshot(enabled ? 'second' : 'minute'),
  );
}

/**
 * A value derived from the time, re-rendering only when it changes (night mode on/off, the current price slot), so
 * the minute tick does not re-render the whole wall. `select` must return a primitive.
 */
export function useTimeValue<T extends string | number | boolean | null>(select: (now: number) => T): T {
  return useSyncExternalStore(
    (listener) => ticker.subscribe('minute', listener),
    () => select(ticker.snapshot('minute')),
  );
}
