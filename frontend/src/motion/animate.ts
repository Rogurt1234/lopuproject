import { prefersReducedMotion } from '../lib/motion';
import { duration, easing, type DurationToken, type EasingToken } from './tokens';

type Options = {
  duration: DurationToken | number;
  easing?: EasingToken;
  delay?: number;
  fill?: FillMode;
};

const ms = (value: DurationToken | number) => (typeof value === 'number' ? value : duration[value]);

/**
 * Web Animations wrapper: only transform and opacity, `will-change` set for the run and removed
 * afterwards. With reduced motion the movement is dropped; at most a 100 ms opacity change remains.
 */
export function play(element: Element, keyframes: Keyframe[], options: Options): Animation | null {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return null;
  if (typeof element.animate !== 'function') return null;
  const reduced = prefersReducedMotion();
  const frames = reduced ? opacityOnly(keyframes) : keyframes;
  if (!frames) return null;
  const props = new Set(frames.flatMap((frame) => Object.keys(frame).filter((key) => key !== 'offset' && key !== 'easing')));
  element.style.willChange = [...props].join(', ');
  const animation = element.animate(frames, {
    duration: reduced ? duration.instant : ms(options.duration),
    easing: easing[options.easing ?? 'standard'],
    delay: reduced ? 0 : (options.delay ?? 0),
    fill: options.fill ?? 'backwards',
  });
  const clear = () => {
    element.style.willChange = '';
  };
  animation.addEventListener('finish', clear);
  animation.addEventListener('cancel', clear);
  return animation;
}

/** Keeps only the opacity of the keyframes; null when nothing would fade. */
function opacityOnly(keyframes: Keyframe[]): Keyframe[] | null {
  const frames = keyframes.map((frame) => (frame.opacity === undefined ? {} : { opacity: frame.opacity }));
  return frames.some((frame) => 'opacity' in frame) ? frames : null;
}
