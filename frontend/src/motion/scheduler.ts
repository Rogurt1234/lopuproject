/**
 * The scheduler for wall display scene switches, the clock and other timed changes,
 * the corner QR swap. At most one of them animates at any moment; the others wait their turn in arrival order (the
 * ticker pauses while any of them runs). Work that belongs at a scene boundary (the QR swap, queued data) waits for
 * the stage to report the end of a switch.
 */
export type Move = 'scene' | 'minute' | 'flap' | 'qr';

type Waiting = { move: Move; run: () => Promise<void> | void; done: () => void };

export class MotionScheduler {
  private current: Move | null = null;
  private waiting: Waiting[] = [];
  private atBoundary: (() => void)[] = [];
  private watchers = new Set<(active: Move | null) => void>();
  private quiet: (() => void)[] = [];

  /** Which move is animating now, if any. */
  get active(): Move | null {
    return this.current;
  }

  /** Runs `run` when nothing else moves; resolves when it has finished (or failed). */
  run(move: Move, run: () => Promise<void> | void): Promise<void> {
    return new Promise((done) => {
      this.waiting.push({ move, run, done });
      this.next();
    });
  }

  /** Resolves once nothing moves (at once when nothing does): re-renders wait for this, never landing mid-switch. */
  whenQuiet(): Promise<void> {
    if (this.current === null) return Promise.resolve();
    return new Promise((resolve) => this.quiet.push(resolve));
  }

  /** Follows the active move (the ticker pauses while one runs); returns a function that stops following. */
  watch(watcher: (active: Move | null) => void): () => void {
    this.watchers.add(watcher);
    return () => {
      this.watchers.delete(watcher);
    };
  }

  /** Queues `job` for the next scene boundary; returns a function that cancels it. */
  onBoundary(job: () => void): () => void {
    this.atBoundary.push(job);
    return () => {
      this.atBoundary = this.atBoundary.filter((item) => item !== job);
    };
  }

  /** The stage calls this when a scene switch has finished: boundary work runs now, one move at a time. */
  boundary(): void {
    const jobs = this.atBoundary;
    this.atBoundary = [];
    jobs.forEach((job) => job());
  }

  private set(active: Move | null): void {
    this.current = active;
    this.watchers.forEach((watcher) => watcher(active));
  }

  private next(): void {
    if (this.current !== null) return;
    const item = this.waiting.shift();
    if (!item) {
      const quiet = this.quiet;
      this.quiet = [];
      quiet.forEach((resolve) => resolve());
      return;
    }
    this.set(item.move);
    const finish = () => {
      this.set(null);
      item.done();
      this.next();
    };
    try {
      Promise.resolve(item.run()).then(finish, finish);
    } catch {
      finish();
    }
  }
}

/** The wall's single instance. */
export const scheduler = new MotionScheduler();
