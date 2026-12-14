/** Frame timings of scene switches: the 95th-percentile frame time and the share of frames that were dropped. */
export type FrameMetrics = { transitionFrameP95Ms: number | null; droppedFramePercent: number | null };

const FRAME_MS = 1000 / 60;
/** A heartbeat window holds at most this many samples (a switch is about a second: 60 frames). */
const MAX_SAMPLES = 6000;

/**
 * p95 of the frame deltas, and how many display refreshes were missed: a 50 ms frame at 60 Hz stands for three
 * refreshes of which two were dropped.
 */
export function summarize(deltas: number[], frameMs = FRAME_MS): FrameMetrics {
  if (deltas.length === 0) return { transitionFrameP95Ms: null, droppedFramePercent: null };
  const sorted = [...deltas].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
  let expected = 0;
  let dropped = 0;
  for (const delta of deltas) {
    const refreshes = Math.max(1, Math.round(delta / frameMs));
    expected += refreshes;
    dropped += refreshes - 1;
  }
  return {
    transitionFrameP95Ms: Math.min(10_000, Math.round(p95 * 10) / 10),
    droppedFramePercent: Math.min(100, Math.round((dropped / expected) * 1000) / 10),
  };
}

/**
 * Measures frames only while a switch runs (requestAnimationFrame deltas, `performance.now()` clock); the rest of
 * the time no frame callback is registered. `take()` returns the window's summary for the heartbeat and starts a new one.
 */
export class FrameMeter {
  private deltas: number[] = [];
  private last: number | null = null;
  private frame = 0;
  private running = false;

  start(): void {
    if (this.running || typeof requestAnimationFrame !== 'function') return;
    this.running = true;
    this.last = null;
    const tick = (now: number) => {
      if (!this.running) return;
      if (this.last !== null) {
        this.deltas.push(now - this.last);
        if (this.deltas.length > MAX_SAMPLES) this.deltas.splice(0, this.deltas.length - MAX_SAMPLES);
      }
      this.last = now;
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  take(): FrameMetrics {
    const metrics = summarize(this.deltas);
    this.deltas = [];
    return metrics;
  }
}

/** The wall's meter: the stage feeds it, the heartbeat reads it. */
export const frameMeter = new FrameMeter();
