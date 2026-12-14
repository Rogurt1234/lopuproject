/**
 * Server time for every clock on the page. Each API reply with `X-Server-Time-Ms` (feed, screen, heartbeat; the Pi
 * agent forwards it) and each `GET /time` gives a sample: the server time at the reply, plus half the round trip,
 * minus the local time at arrival. The offset in use is the median of the last five samples; round trips slower
 * than a second are ignored (their midpoint is too uncertain). Without samples, the feed's `clockCorrectionMs` (or
 * nothing) applies.
 */
const KEEP = 5;
export const MAX_ROUND_TRIP_MS = 1000;

export type Sample = { offset: number; roundTrip: number };

export class ClockSync {
  private samples: Sample[] = [];
  private fallback = 0;
  private listeners = new Set<() => void>();

  /** Records one reply; returns false when the round trip was too slow to use. */
  record(serverMs: number, sentAt: number, receivedAt: number): boolean {
    const roundTrip = receivedAt - sentAt;
    if (!Number.isFinite(serverMs) || roundTrip < 0 || roundTrip > MAX_ROUND_TRIP_MS) return false;
    this.samples = [...this.samples, { offset: serverMs + roundTrip / 2 - receivedAt, roundTrip }].slice(-KEEP);
    this.notify();
    return true;
  }

  /** The feed's display correction (milliseconds to add), used until this page has its own samples. */
  setFallback(correctionMs: number | null | undefined): void {
    const next = correctionMs ?? 0;
    if (next === this.fallback) return;
    this.fallback = next;
    if (this.samples.length === 0) this.notify();
  }

  /** Milliseconds to add to `Date.now()` to get server time. */
  get offset(): number {
    if (this.samples.length === 0) return this.fallback;
    const sorted = this.samples.map((sample) => sample.offset).sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  }

  get sampleCount(): number {
    return this.samples.length;
  }

  now(local: number = Date.now()): number {
    return local + this.offset;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }
}

/** The page's one instance. */
export const clockSync = new ClockSync();
export const serverNow = () => clockSync.now();
