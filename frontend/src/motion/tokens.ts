/**
 * The one motion system. Every animation in Hommik takes its duration, easing and distance from
 * here; CSS reads the same values as `--m-*` variables, written onto <html> by `applyMotionTokens`.
 *
 * Principle: motion explains change (new data, a new scene, time passing, a touch). While content
 * is being read nothing moves, except the thin scene-progress line on the wall display.
 */
export const duration = {
  instant: 100,
  fast: 180,
  base: 280,
  scene: 500,
  slow: 800,
} as const;
export type DurationToken = keyof typeof duration;

/** The only animation allowed past `slow`: one camera move per event on the map. */
export const MAP_FLY_MAX_MS = 2500;

export const easing = {
  /** Entering: quick start, long soft landing. No overshoot. */
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  /** Leaving: accelerates away. */
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
  /** Progress bars and the ticker only. */
  linear: 'linear',
} as const;
export type EasingToken = keyof typeof easing;

/** Distances in px. UI elements move at most `max`; whole scenes may wipe full width. */
export const distance = {
  nudge: 4,
  line: 8,
  max: 12,
} as const;

/** Charts: the left-to-right bar stagger never exceeds this in total. */
export const BAR_STAGGER_TOTAL_MS = 300;

/** Map: a breaking marker's ring expands and fades this many times, then stops. */
export const RING_REPEATS = 3;

/** Writes the tokens as CSS custom properties so stylesheets and JS share one source. */
export function applyMotionTokens(root: HTMLElement = document.documentElement): void {
  for (const [name, ms] of Object.entries(duration)) root.style.setProperty(`--m-${name}`, `${ms}ms`);
  for (const [name, curve] of Object.entries(easing)) root.style.setProperty(`--ease-${name}`, curve);
  for (const [name, px] of Object.entries(distance)) root.style.setProperty(`--d-${name}`, `${px}px`);
}
