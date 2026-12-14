import { duration, easing, type DurationToken, type EasingToken } from './tokens';

/** Evaluates a CSS cubic-bezier(x1, y1, x2, y2) at progress x (Newton steps, then bisection). */
function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
  const slope = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * (1 - t) * t + 3 * (1 - b) * t ** 2;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i += 1) {
      const d = slope(x1, x2, t);
      if (Math.abs(d) < 1e-6) break;
      t -= (at(x1, x2, t) - x) / d;
    }
    t = Math.min(1, Math.max(0, t));
    return at(y1, y2, t);
  };
}

const curves = Object.fromEntries(
  Object.entries(easing).map(([name, css]) => {
    const numbers = css.match(/-?\d*\.?\d+/g)?.map(Number);
    const [a = 0, b = 0, c = 1, d = 1] = numbers ?? [];
    return [name, numbers?.length === 4 ? bezier(a, b, c, d) : (x: number) => x];
  }),
) as Record<EasingToken, (x: number) => number>;

/**
 * Runs a JS-driven animation (for canvas/WebGL paint such as MapLibre) on the same tokens as CSS.
 * Calls `step` with the eased progress each frame; returns a cancel function.
 */
export function runFrames(
  length: DurationToken | number,
  ease: EasingToken,
  step: (progress: number, raw: number) => void,
  done?: () => void,
): () => void {
  const total = typeof length === 'number' ? length : duration[length];
  const curve = curves[ease];
  let frame = 0;
  let start: number | null = null;
  const tick = (now: number) => {
    start ??= now;
    const raw = Math.min(1, (now - start) / total);
    step(curve(raw), raw);
    if (raw < 1) frame = requestAnimationFrame(tick);
    else done?.();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
