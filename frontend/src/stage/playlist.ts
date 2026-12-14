/** What the stage needs of any item it shows: its identity, how long it stays, and its layout group. */
export type StageItem = { id: string; dwellMs: number; group: string };

/**
 * The stage's order of items. New data (a fresh feed, a profile change from the remote, breaking news) waits in the
 * queue until the next boundary; the item on screen is never replaced while it is visible. After a boundary the
 * order continues from the item on screen (by id), or, when that item is gone, from where it stood.
 */
export class Playlist<T extends StageItem> {
  private items: T[];
  private pending: T[] | null = null;
  private at = 0;
  private onScreen: T | null = null;
  /** Something was shown or passed over: the order runs from `at`. */
  private started = false;

  constructor(items: T[]) {
    this.items = items;
  }

  get size(): number {
    return this.items.length;
  }

  /** The item on screen (it may already have left the list, until the next switch). */
  get shown(): T | null {
    return this.onScreen;
  }

  /** Where the item on screen stands in the order (0 before anything is shown). */
  get position(): number {
    return this.started ? this.at : 0;
  }

  /** The item `step` places from the one on screen, wrapping around; the first one before anything is shown. */
  peek(step: 1 | -1 = 1): T | undefined {
    const count = this.items.length;
    if (count === 0) return undefined;
    if (!this.started) return this.items[0];
    return this.items[(((this.at + step) % count) + count) % count];
  }

  /** The next `count` items after the one on screen (images to preload). */
  upcoming(count: number): T[] {
    const out: T[] = [];
    for (let step = 1; step <= Math.min(count, this.items.length); step++) {
      const item = this.items[(this.at + step) % this.items.length];
      if (item && !out.includes(item)) out.push(item);
    }
    return out;
  }

  /** `item` is on screen now (it came from `peek`). */
  show(item: T): void {
    this.pass(item);
    this.onScreen = item;
  }

  /** Moves past `item` without showing it (a scene that never got ready). */
  pass(item: T): void {
    const at = this.items.indexOf(item);
    if (at >= 0) this.at = at;
    this.started = true;
  }

  /** New items wait for the next boundary; before anything is shown they apply at once. */
  offer(items: T[]): void {
    this.pending = items;
    if (!this.started) this.boundary();
  }

  /** True when an offer is waiting for the boundary. */
  get queued(): boolean {
    return this.pending !== null;
  }

  /** At a boundary the queued items replace the list. */
  boundary(): void {
    const next = this.pending;
    if (next === null) return;
    this.pending = null;
    const previous = this.at;
    this.items = next;
    if (next.length === 0) {
      this.at = 0;
      return;
    }
    const at = this.onScreen ? next.findIndex((item) => item.id === this.onScreen?.id) : -1;
    // Gone from the new list: continue with whatever now stands where it stood.
    this.at = at >= 0 ? at : (Math.min(previous, next.length) - 1 + next.length) % next.length;
  }
}
