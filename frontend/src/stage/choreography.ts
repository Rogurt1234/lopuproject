import { distance, easing } from '../motion/tokens';

/** Scene speed from the owner's settings (Rahulik / Tavaline / Kiire), plus the lite mode and reduced motion. */
export type Pace = 'calm' | 'normal' | 'fast';
export type SwitchStyle = Pace | 'lite' | 'reduced';

/** Time scale of each pace; calm is the reference (about 900 ms for a story). */
const SCALE: Record<Pace, number> = { calm: 1, normal: 0.75, fast: 0.55 };
const OUT_RISE_PX = 6;

/** Web Animations with `will-change` set only while they run. */
function animate(element: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null {
  if (typeof element.animate !== 'function') return null;
  element.style.willChange = 'opacity, transform';
  const animation = element.animate(keyframes, options);
  const clear = () => {
    element.style.willChange = '';
  };
  animation.addEventListener('finish', clear);
  animation.addEventListener('cancel', clear);
  return animation;
}

const all = (layer: HTMLElement, selector: string) => [...layer.querySelectorAll<HTMLElement>(selector)];

/** The parts of a scene a switch moves separately; a scene without a headline moves as one block. */
function parts(layer: HTMLElement) {
  return {
    root: layer.querySelector<HTMLElement>('[data-ch-root]') ?? (layer.firstElementChild as HTMLElement | null) ?? layer,
    lines: all(layer, '[data-ch="headline"] [data-ch-line]'),
    text: all(layer, '[data-ch="label"], [data-ch="headline"], [data-ch="summary"]'),
    label: all(layer, '[data-ch="label"]'),
    summary: all(layer, '[data-ch="summary"]'),
    images: all(layer, '[data-ch="image"]'),
  };
}

/**
 * One scene switch, all on the compositor (transform and opacity). Same layout group: the outgoing text fades out
 * rising 6 px (300 ms), images cross-fade (700 ms), the incoming headline's lines rise 8 px into their clipping boxes
 * 50 ms apart, the summary follows 150 ms later and the source and time come last. Another layout: the whole outgoing
 * scene fades out rising, then the new one comes in the same way. Lite: the layers cross-fade in 300 ms; reduced
 * motion: 100 ms. `hideOutgoing` runs when the incoming scene has fully arrived.
 */
export async function choreograph(outgoing: HTMLElement | null, incoming: HTMLElement, style: SwitchStyle, sameGroup: boolean, hideOutgoing: () => void): Promise<void> {
  const leaving: (Animation | null)[] = [];
  const arriving: (Animation | null)[] = [];

  if (style === 'lite' || style === 'reduced') {
    const ms = style === 'lite' ? 300 : 100;
    arriving.push(animate(incoming, [{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: easing.standard, fill: 'backwards' }));
    if (outgoing) leaving.push(animate(outgoing, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: easing.standard, fill: 'forwards' }));
  } else {
    const s = SCALE[style];
    const out = outgoing ? parts(outgoing) : null;
    const into = parts(incoming);
    if (out) {
      // A story leaving for another story: text and images part separately; anything else leaves as one block.
      const story = sameGroup && out.lines.length > 0;
      for (const element of story ? out.text : [out.root]) {
        leaving.push(animate(element, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(-${OUT_RISE_PX}px)` }], { duration: 300 * s, easing: easing.exit, fill: 'forwards' }));
      }
      if (story) for (const image of out.images) leaving.push(animate(image, [{ opacity: 1 }, { opacity: 0 }], { duration: 700 * s, easing: easing.standard, fill: 'forwards' }));
    }
    // The incoming scene starts as the outgoing text is nearly gone.
    const start = outgoing ? 250 * s : 0;
    const rise = (element: HTMLElement, by: number, delay: number, ms: number) =>
      arriving.push(animate(element, [{ opacity: 0, transform: `translateY(${by}px)` }, { opacity: 1, transform: 'none' }], { duration: ms, delay, easing: easing.standard, fill: 'backwards' }));
    if (into.lines.length > 0) {
      for (const image of into.images) arriving.push(animate(image, [{ opacity: 0 }, { opacity: 1 }], { duration: 700 * s, delay: sameGroup ? 0 : start, easing: easing.standard, fill: 'backwards' }));
      into.lines.forEach((line, index) => rise(line, distance.line, start + index * 50 * s, 400 * s));
      const after = start + (into.lines.length - 1) * 50 * s + 150 * s;
      into.summary.forEach((element) => rise(element, OUT_RISE_PX, after, 350 * s));
      into.label.forEach((element) => rise(element, 0, after + 150 * s, 300 * s));
    } else {
      rise(into.root, OUT_RISE_PX, start, 450 * s);
    }
  }

  await Promise.all(arriving.map((animation) => animation?.finished.catch(() => undefined)));
  await Promise.all(leaving.map((animation) => animation?.finished.catch(() => undefined)));
  hideOutgoing();
  // The outgoing layer is hidden now: its parts go back to their resting state for the next scene it will hold.
  leaving.forEach((animation) => animation?.cancel());
}
