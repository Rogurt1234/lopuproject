import { memo, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type MutableRefObject, type ReactNode, type RefObject } from 'react';
import { scheduler } from '../motion/scheduler';
import { easing } from '../motion/tokens';
import { choreograph, type SwitchStyle } from './choreography';
import { frameMeter } from './frames';
import { nextFrame, whenIdle } from './idle';
import { Playlist, type StageItem } from './playlist';
import { PrepareScope, Readiness } from './prepare';

type LayerName = 'a' | 'b';
type Slot<T> = { item: T; readiness: Readiness; key: number };
type Prepared<T> = { layer: LayerName; item: T; ready: Promise<boolean> };

/** Steps the stage by hand (a swipe on the wall, the website's buttons). */
export type StageControls = { step: (direction: 1 | -1) => void };

/** A scene still not ready this long after its turn is passed over (an image that never arrives). */
const GIVE_UP_MS = 15_000;
/** Work after a switch waits this long for its last frame to pass. */
const SETTLE_MS = 400;
/** Decoded images kept for the coming scenes; older ones are let go. */
const PRELOAD_MAX = 6;

const preloaded = new Map<string, HTMLImageElement>();
function preload(urls: string[]): void {
  for (const url of urls) {
    if (preloaded.has(url) || typeof Image === 'undefined') continue;
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    preloaded.set(url, image);
    image.decode?.().catch(() => undefined);
  }
  for (const url of preloaded.keys()) {
    if (preloaded.size <= PRELOAD_MAX) break;
    preloaded.delete(url);
  }
}

const after = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const fontsReady = () => (typeof document !== 'undefined' && document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve());

/** A scene's time on screen, paused while the stage is held or the page hidden. */
class Dwell {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private remaining = 0;
  private since = 0;
  private running = false;

  constructor(private readonly done: () => void) {}

  get left(): number {
    return this.running ? this.remaining - (performance.now() - this.since) : this.remaining;
  }

  start(ms: number): void {
    this.stop();
    this.remaining = ms;
    this.resume();
  }

  pause(): void {
    if (!this.running) return;
    clearTimeout(this.timer);
    this.remaining = this.left;
    this.running = false;
  }

  resume(): void {
    if (this.running || this.remaining <= 0) return;
    this.running = true;
    this.since = performance.now();
    this.timer = setTimeout(() => {
      this.running = false;
      this.remaining = 0;
      this.done();
    }, this.remaining);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.running = false;
    this.remaining = 0;
  }
}

type Host<T> = {
  load: (layer: LayerName, item: T) => Readiness;
  revealed: (item: T) => void;
  layer: (name: LayerName) => HTMLDivElement | null;
  line: () => HTMLDivElement | null;
  style: () => SwitchStyle;
  animateFirst: () => boolean;
  /** The slow photo zoom (1.00 → 1.03 over a scene's time); off unless asked for. */
  zoom: () => boolean;
  imagesOf: (item: T) => string[];
  shown: (item: T, index: number, count: number) => void;
  firstFrame: () => void;
};

function conceal(layer: HTMLDivElement): void {
  layer.style.visibility = 'hidden';
  layer.style.zIndex = '0';
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
}

function reveal(layer: HTMLDivElement): void {
  layer.style.visibility = 'visible';
  layer.style.zIndex = '2';
  layer.removeAttribute('aria-hidden');
  layer.inert = false;
}

/**
 * The stage's timing and switching, outside React: the scene on screen is never re-rendered by it. The next scene is
 * prepared in the hidden layer in idle time (fitted text, decoded images, fonts); at the end of a scene's time the
 * switch runs as one move of the motion scheduler, only when the next scene is ready (until then the current one stays).
 */
class StageEngine<T extends StageItem> {
  readonly playlist: Playlist<T>;
  private front: LayerName | null = null;
  private prepared: Prepared<T> | null = null;
  private switching = false;
  /** A step asked for while a switch ran (a quick second swipe or press): taken right after it. */
  private queuedStep: 1 | -1 | null = null;
  private held = false;
  private hiddenAt: number | null = null;
  /** What moves while a scene is read: the progress line, and the photo zoom when it is on. */
  private dwelling: Animation[] = [];
  private cancelIdle: (() => void) | null = null;
  private disposed = false;
  private readonly dwell = new Dwell(() => void this.advance(1));

  constructor(
    private readonly host: Host<T>,
    items: T[],
  ) {
    this.playlist = new Playlist(items);
  }

  start(): void {
    if (this.front === null && this.playlist.size > 0) void this.advance(1);
  }

  dispose(): void {
    this.disposed = true;
    this.dwell.stop();
    this.dwelling.forEach((animation) => animation.cancel());
    this.cancelIdle?.();
  }

  /** New items: the scene on screen stays; the hidden one is prepared again from the new order. */
  offer(items: T[]): void {
    this.playlist.offer(items);
    if (this.switching) return;
    this.playlist.boundary();
    if (this.front === null) {
      this.start();
      return;
    }
    if (this.prepared && this.prepared.item !== this.playlist.peek(1)) {
      this.prepared = null;
      this.idle(() => this.prepare(1));
    }
  }

  hold(on: boolean): void {
    this.held = on;
    if (on) this.pauseDwell();
    else if (this.hiddenAt === null) this.resumeDwell();
  }

  /** The page was hidden (screen off, suspended): nothing runs; back after longer than the scene's time, the next scene comes at once. */
  visibility(hidden: boolean): void {
    if (hidden) {
      this.hiddenAt = performance.now();
      this.pauseDwell();
      return;
    }
    const away = this.hiddenAt === null ? 0 : performance.now() - this.hiddenAt;
    this.hiddenAt = null;
    if (this.held) return;
    if (this.front !== null && away >= this.dwell.left) void this.advance(1);
    else this.resumeDwell();
  }

  async advance(step: 1 | -1): Promise<void> {
    if (this.disposed) return;
    if (this.switching) {
      this.queuedStep = step;
      return;
    }
    this.dwell.stop();
    const first = this.prepare(step);
    if (!first) return;
    // From here until the switch is over, new items wait (offer) and nothing else is prepared.
    this.switching = true;
    let target: Prepared<T> = first;
    for (;;) {
      const ok = await target.ready;
      if (this.disposed) return;
      const current: Prepared<T> | null = this.prepared;
      if (current === target) {
        if (ok) break;
        // It never got ready: pass over it, unseen, to the one after.
        this.switching = false;
        this.prepared = null;
        this.playlist.pass(target.item);
        void this.advance(1);
        return;
      }
      const replaced: Prepared<T> | null = current ?? this.prepare(step);
      if (!replaced) {
        this.switching = false;
        return;
      }
      target = replaced;
    }
    await this.switchTo(target);
  }

  private prepare(step: 1 | -1): Prepared<T> | null {
    const item = this.playlist.peek(step);
    if (!item) return null;
    const layer: LayerName = this.front === 'a' ? 'b' : 'a';
    if (this.prepared && this.prepared.item === item && this.prepared.layer === layer) return this.prepared;
    const readiness = this.host.load(layer, item);
    const ready = Promise.race([
      readiness.ready.then(fontsReady).then(() => true),
      after(GIVE_UP_MS).then(() => false),
    ]);
    this.prepared = { layer, item, ready };
    return this.prepared;
  }

  private async switchTo(target: Prepared<T>): Promise<void> {
    const incoming = this.host.layer(target.layer);
    const outgoingName = this.front;
    const outgoing = outgoingName ? this.host.layer(outgoingName) : null;
    const sameGroup = this.playlist.shown?.group === target.item.group;
    if (!incoming) {
      this.switching = false;
      return;
    }
    await scheduler.run('scene', async () => {
      await nextFrame();
      if (this.disposed) return;
      frameMeter.start();
      // The line restarts with the new scene; a zooming photo keeps its scale until its layer is hidden.
      const zooms = this.dwelling.slice(1);
      this.dwelling[0]?.cancel();
      if (outgoing) outgoing.style.zIndex = '1';
      reveal(incoming);
      this.host.revealed(target.item);
      if (outgoingName === null) this.host.firstFrame();
      if (outgoing || this.host.animateFirst()) {
        await choreograph(outgoing, incoming, this.host.style(), sameGroup, () => {
          if (outgoing) conceal(outgoing);
          zooms.forEach((animation) => animation.cancel());
        });
      }
      frameMeter.stop();
    });
    if (this.disposed) return;
    this.front = target.layer;
    this.prepared = null;
    this.switching = false;
    this.playlist.show(target.item);
    // Boundary: the corner QR swap and other waiting work, then any new order.
    scheduler.boundary();
    this.playlist.boundary();
    const position = this.playlist.position;
    const count = this.playlist.size;
    this.startDwell(target.item.dwellMs);
    // React work (the counter, the reports) and preparing the next scene wait for the switch's last frame to pass.
    this.idle(() => {
      this.host.shown(target.item, position, count);
      preload(this.playlist.upcoming(3).flatMap((item) => this.host.imagesOf(item)));
      this.prepare(1);
    });
    const queued = this.queuedStep;
    this.queuedStep = null;
    if (queued) void this.advance(queued);
  }

  private startDwell(ms: number): void {
    this.dwell.start(ms);
    this.dwelling = [];
    const line = this.host.line();
    // One compositor animation per scene: the line fills over the scene's time and stops with it.
    if (line && this.host.style() !== 'reduced' && typeof line.animate === 'function') {
      this.dwelling.push(line.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, easing: easing.linear, fill: 'forwards' }));
    }
    const front = this.front ? this.host.layer(this.front) : null;
    if (front && this.host.zoom() && this.host.style() !== 'reduced') {
      front.querySelectorAll<HTMLElement>('[data-ch="image"]').forEach((image) => {
        if (typeof image.animate === 'function') this.dwelling.push(image.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }], { duration: ms, easing: easing.linear, fill: 'forwards' }));
      });
    }
    if (this.held || this.hiddenAt !== null) this.pauseDwell();
  }

  private pauseDwell(): void {
    this.dwell.pause();
    this.dwelling.forEach((animation) => animation.pause());
  }

  private resumeDwell(): void {
    this.dwell.resume();
    this.dwelling.forEach((animation) => animation.play());
  }

  private idle(job: () => void): void {
    this.cancelIdle?.();
    // A moment after the switch's last frame, so preparing the next scene never shares a frame with it.
    this.cancelIdle = whenIdle(
      () => {
        if (!this.disposed && !this.switching) job();
      },
      { delayMs: SETTLE_MS },
    );
  }
}

type Props<T extends StageItem> = {
  items: T[];
  render: (item: T) => ReactNode;
  style: SwitchStyle;
  /** Holding still: a tap on the wall, a pointer or keyboard focus on the website's module. */
  held: boolean;
  label: string;
  animateFirst?: boolean;
  onReveal?: (item: T) => void;
  onShown?: (item: T, index: number, count: number) => void;
  imagesOf?: (item: T) => string[];
  controls?: MutableRefObject<StageControls | null>;
  /** The thin line filling over each scene's time (the wall): the row's class and what stands beside the line. */
  progress?: { className: string; aside?: ReactNode; still?: boolean };
  className?: string;
  fallback?: ReactNode;
  /** For the scene region itself: focus, keys and gestures (the wall). */
  regionProps?: HTMLAttributes<HTMLDivElement>;
  /** The slow photo zoom over each scene's time; off by default. */
  photoZoom?: boolean;
};

/**
 * The scene player for the wall and the website's rotating module: two layers that are never unmounted. The next
 * scene is prepared in the hidden one; a switch only moves those layers (transform and opacity), with no React update
 * until it is over. Items that change wait for the next switch; the scene on screen is never re-rendered with new data.
 */
export function SceneStage<T extends StageItem>({ items, render, style, held, label, animateFirst = true, onReveal, onShown, imagesOf, controls, progress, className = '', fallback, regionProps, photoZoom = false }: Props<T>) {
  const [slots, setSlots] = useState<Record<LayerName, Slot<T> | null>>({ a: null, b: null });
  const [started, setStarted] = useState(false);
  const layerA = useRef<HTMLDivElement>(null);
  const layerB = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const latest = useRef({ style, animateFirst, onReveal, onShown, imagesOf, photoZoom });
  latest.current = { style, animateFirst, onReveal, onShown, imagesOf, photoZoom };
  const engine = useRef<StageEngine<T> | null>(null);

  useLayoutEffect(() => {
    let key = 0;
    const instance = new StageEngine<T>(
      {
        load: (layer, item) => {
          const readiness = new Readiness();
          key += 1;
          const slot = { item, readiness, key };
          setSlots((before) => ({ ...before, [layer]: slot }));
          return readiness;
        },
        layer: (name) => (name === 'a' ? layerA.current : layerB.current),
        revealed: (item) => latest.current.onReveal?.(item),
        line: () => line.current,
        style: () => latest.current.style,
        animateFirst: () => latest.current.animateFirst,
        zoom: () => latest.current.photoZoom,
        imagesOf: (item) => latest.current.imagesOf?.(item) ?? [],
        shown: (item, index, count) => latest.current.onShown?.(item, index, count),
        firstFrame: () => setStarted(true),
      },
      [],
    );
    engine.current = instance;
    const onVisibility = () => instance.visibility(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      instance.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => engine.current?.offer(items), [items]);
  useEffect(() => engine.current?.hold(held), [held]);
  useEffect(() => {
    if (!controls) return undefined;
    controls.current = { step: (direction) => void engine.current?.advance(direction) };
    return () => {
      controls.current = null;
    };
  }, [controls]);

  // One render function for the stage's life: a layer re-renders only when it is given a new scene (while hidden).
  const renderRef = useRef(render);
  renderRef.current = render;
  const [stableRender] = useState(() => (item: T) => renderRef.current(item));

  return (
    <div className={`relative flex min-h-0 flex-col ${className}`}>
      <div {...regionProps} role="region" aria-label={label} className={`relative min-h-0 flex-1 overflow-hidden ${regionProps?.className ?? ''}`}>
        {fallback && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex flex-col transition-opacity duration-fast ${started ? 'opacity-0' : ''}`}
          >
            {fallback}
          </div>
        )}
        <Layer layerRef={layerA} slot={slots.a} render={stableRender} />
        <Layer layerRef={layerB} slot={slots.b} render={stableRender} />
      </div>
      {progress && (
        <div className={progress.className}>
          <div className="relative h-[2px] flex-1 bg-rule">
            <div ref={line} className={`absolute inset-0 origin-left bg-ink ${progress.still ? 'opacity-0' : ''}`} style={{ transform: 'scaleX(0)' }} />
          </div>
          {progress.aside}
        </div>
      )}
    </div>
  );
}

type LayerProps<T> = { slot: Slot<T> | null; render: (item: T) => ReactNode; layerRef: RefObject<HTMLDivElement> };

/**
 * One of the two layers: hidden until the engine reveals it (it sets visibility, stacking, aria-hidden and inert
 * directly), and given new content only while hidden.
 */
function LayerView<T>({ slot, render, layerRef }: LayerProps<T>) {
  return (
    <div ref={layerRef} aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ visibility: 'hidden', zIndex: 0 }}>
      {slot && (
        <PrepareScope value={slot.readiness}>
          <Content key={slot.key} readiness={slot.readiness}>
            {render(slot.item)}
          </Content>
        </PrepareScope>
      )}
    </div>
  );
}
const Layer = memo(LayerView) as typeof LayerView;

/** Tells the readiness the scene has rendered (after its parts registered what they wait for). */
function Content({ readiness, children }: { readiness: Readiness; children: ReactNode }) {
  useLayoutEffect(() => readiness.committed(), [readiness]);
  return (
    <div data-ch-root className="absolute inset-0">
      {children}
    </div>
  );
}
