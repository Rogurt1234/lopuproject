import { describe, expect, it } from 'vitest';
import { summarize } from './frames';
import { Playlist, type StageItem } from './playlist';

const item = (id: string): StageItem => ({ id, dwellMs: 10_000, group: 'news' });

describe('playlist', () => {
  it('starts at the first item and wraps both ways', () => {
    const list = new Playlist([item('a'), item('b'), item('c')]);
    expect(list.peek()?.id).toBe('a');
    list.show(list.peek()!);
    expect(list.peek(1)?.id).toBe('b');
    expect(list.peek(-1)?.id).toBe('c');
    expect(list.upcoming(3).map((entry) => entry.id)).toEqual(['b', 'c', 'a']);
  });

  it('keeps new items queued until the boundary and continues from the item on screen', () => {
    const list = new Playlist([item('a'), item('b'), item('c')]);
    list.show(list.peek()!);
    list.show(list.peek(1)!); // b is on screen
    list.offer([item('x'), item('b'), item('y')]);
    expect(list.queued).toBe(true);
    expect(list.peek(1)?.id).toBe('c');
    list.boundary();
    expect(list.shown?.id).toBe('b');
    expect(list.peek(1)?.id).toBe('y');
  });

  it('continues from the same place when the item on screen is gone', () => {
    const list = new Playlist([item('a'), item('b'), item('c'), item('d')]);
    list.show(list.peek()!);
    list.show(list.peek(1)!); // b
    list.offer([item('a'), item('c'), item('d')]);
    list.boundary();
    expect(list.shown?.id).toBe('b');
    expect(list.peek(1)?.id).toBe('c');
  });

  it('applies an offer at once before anything is shown', () => {
    const list = new Playlist<StageItem>([]);
    list.offer([item('a')]);
    expect(list.queued).toBe(false);
    expect(list.peek()?.id).toBe('a');
  });
});

describe('frame metrics', () => {
  it('reports p95 and the share of missed refreshes', () => {
    expect(summarize([])).toEqual({ transitionFrameP95Ms: null, droppedFramePercent: null });
    const smooth = Array.from({ length: 60 }, () => 16.7);
    expect(summarize(smooth)).toEqual({ transitionFrameP95Ms: 16.7, droppedFramePercent: 0 });
    // 56 good frames and four 50 ms frames: 68 refreshes expected, 8 missed; the slow frames reach the 95th percentile.
    const janky = [...Array.from({ length: 56 }, () => 16.7), 50, 50, 50, 50];
    expect(summarize(janky)).toEqual({ transitionFrameP95Ms: 50, droppedFramePercent: 11.8 });
  });
});

describe('readiness', () => {
  it('is ready once rendered and nothing holds it, and a hand-over in one commit does not count as ready', async () => {
    const { Readiness } = await import('./prepare');
    const readiness = new Readiness();
    let ready = false;
    void readiness.ready.then(() => {
      ready = true;
    });
    const placeholder = readiness.hold();
    readiness.committed();
    await Promise.resolve();
    // The placeholder hands over to the loading fallback in the same commit.
    placeholder();
    const fallback = readiness.hold();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ready).toBe(false);
    fallback();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ready).toBe(true);
  });
});
