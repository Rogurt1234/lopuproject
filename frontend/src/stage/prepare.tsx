import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ElementType } from 'react';

/**
 * Readiness of one scene being prepared in the hidden layer: parts that need time (a headline being fitted, an image
 * being decoded) hold it, and it is ready once the layer has rendered and nothing holds it any more.
 */
export class Readiness {
  private count = 0;
  private rendered = false;
  private settled = false;
  private resolve: () => void = () => undefined;
  readonly ready: Promise<void>;

  constructor() {
    this.ready = new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  hold(): () => void {
    this.count += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      // Settled after the current commit: a part handing over to its replacement (a placeholder to its loading
      // fallback) releases and holds in the same commit, and must not look ready in between.
      queueMicrotask(() => {
        this.count -= 1;
        this.check();
      });
    };
  }

  /** The layer has rendered (its parts' holds are registered by then). */
  committed(): void {
    queueMicrotask(() => {
      this.rendered = true;
      this.check();
    });
  }

  private check(): void {
    if (this.rendered && this.count === 0 && !this.settled) {
      this.settled = true;
      this.resolve();
    }
  }
}

const PrepareContext = createContext<Readiness | null>(null);
export const PrepareScope = PrepareContext.Provider;

const NO_HOLD = () => () => undefined;

/** Outside a stage nothing waits: parts render as they are. */
function useHold(): () => () => void {
  const readiness = useContext(PrepareContext);
  return readiness ? () => readiness.hold() : NO_HOLD;
}

/**
 * An image that counts as ready only once it is downloaded and decoded (`img.decode()`), so it never pops in. One that
 * cannot be loaded is left out, and the scene shows without it.
 */
export function StageImage({
  src,
  width,
  height,
  className = '',
  style,
  decodeTimeoutMs,
  onFailed,
}: {
  src: string;
  width?: number;
  height?: number;
  className?: string;
  style?: CSSProperties;
  decodeTimeoutMs?: number;
  /** Called (in the same update) when the image cannot load, so the scene can switch to a layout without it. */
  onFailed?: () => void;
}) {
  const failed = useRef(onFailed);
  failed.current = onFailed;
  const hold = useHold();
  const image = useRef<HTMLImageElement>(null);
  const release = useRef<(() => void) | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useLayoutEffect(() => {
    release.current = hold();
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const element = image.current;
    const finish = (decoded: boolean) => {
      if (!alive) return;
      alive = false;
      clearTimeout(timer);
      if (!decoded) failed.current?.();
      setState(decoded ? 'ready' : 'failed');
    };
    if (!element || typeof element.decode !== 'function') {
      finish(true);
    } else {
      if (decodeTimeoutMs !== undefined) timer = setTimeout(() => finish(false), decodeTimeoutMs);
      void element.decode().then(() => finish(true), () => finish(false));
    }
    return () => {
      alive = false;
      clearTimeout(timer);
      release.current?.();
    };
    // A new address is a new image to wait for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, decodeTimeoutMs]);
  useEffect(() => {
    if (state !== 'loading') release.current?.();
  }, [state]);

  if (state === 'failed') return null;
  return <img ref={image} src={src} width={width} height={height} alt="" decoding="async" data-ch="image" className={className} style={style} />;
}

/** Words grouped into the lines the browser wrapped them into. */
function measureLines(element: HTMLElement): string[] {
  const groups: string[][] = [];
  let top: number | null = null;
  element.querySelectorAll<HTMLElement>('[data-word]').forEach((word) => {
    if (top === null || word.offsetTop > top + 2) {
      groups.push([]);
      top = word.offsetTop;
    }
    groups[groups.length - 1]?.push((word.textContent ?? '').trim());
  });
  return groups.map((group) => group.join(' '));
}

type FitProps = {
  text: string;
  as?: ElementType;
  /** Type sizes in px, largest first (three on the wall). */
  sizes: number[];
  /** The most lines the text may take; at the smallest size anything longer is cut with an ellipsis. */
  lines: number;
  className?: string;
  /** The part it plays in a switch: a headline's lines are revealed one by one. */
  role: 'headline' | 'summary';
};

/**
 * Text fitted before it is seen: rendered word by word (with `text-wrap: balance` or `pretty` from its class),
 * measured at each size until it fits the line limit, then drawn as fixed lines. On a stage this happens in the
 * hidden layer, so nothing reflows once the text is visible; each line sits in its own clipping box for the reveal.
 */
export function FitLines({ text, as: Tag = 'p', sizes, lines: maxLines, className = '', role }: FitProps) {
  const hold = useHold();
  const element = useRef<HTMLElement>(null);
  const [fit, setFit] = useState<{ key: string; size: number; lines: string[] } | null>(null);
  const key = `${text}|${sizes.join(',')}|${maxLines}`;
  const done = fit?.key === key ? fit : null;

  useLayoutEffect(() => {
    if (done) return undefined;
    const release = hold();
    let alive = true;
    const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.ready : Promise.resolve();
    void fonts.then(() => {
      const target = element.current;
      if (!alive || !target) return;
      let chosen = sizes[sizes.length - 1] ?? 16;
      let wrapped: string[] = [];
      for (const size of sizes) {
        target.style.fontSize = `${size}px`;
        wrapped = measureLines(target);
        chosen = size;
        if (wrapped.length <= maxLines) break;
      }
      target.style.fontSize = '';
      const shown = wrapped.slice(0, maxLines);
      if (wrapped.length > maxLines && shown.length > 0) shown[shown.length - 1] = `${shown[shown.length - 1]?.replace(/[\s,.;:–-]+$/, '') ?? ''}…`;
      setFit({ key, size: chosen, lines: shown });
    });
    return () => {
      alive = false;
      release();
    };
    // Measured once per text, size list and line limit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, done]);

  // Re-fit after the width changes (the website's responsive layout; the wall's canvas has a fixed size).
  useEffect(() => {
    const target = element.current?.parentElement;
    if (!target || typeof ResizeObserver === 'undefined') return undefined;
    let width = target.clientWidth;
    const observer = new ResizeObserver(() => {
      if (Math.abs(target.clientWidth - width) < 1) return;
      width = target.clientWidth;
      setFit(null);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  if (!done) {
    return (
      <Tag ref={element} className={`${className} opacity-0`} aria-hidden="true">
        {text.split(/\s+/).map((word, index) => (
          <span key={index} data-word>
            {word}{' '}
          </span>
        ))}
      </Tag>
    );
  }
  return (
    <Tag ref={element} className={className} style={{ fontSize: done.size }} data-ch={role}>
      {done.lines.map((line, index) => (
        <span key={index} className="block overflow-hidden">
          <span data-ch-line className="block">
            {line}{index < done.lines.length - 1 ? ' ' : ''}
          </span>
        </span>
      ))}
    </Tag>
  );
}

/** Rendered while a lazily loaded part (a chart) is still on its way: the scene waits for it. */
export function PendingHold() {
  const hold = useHold();
  // Held from mount to unmount: the real part replaces this once it has loaded.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => hold(), []);
  return null;
}
