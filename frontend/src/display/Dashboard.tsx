import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Clock, ContextLine, type ClockContext } from '../clock/Clock';
import { clockSync } from '../clock/sync';
import { setImageCacheBudget } from './imageCache';
import { useTimeValue } from '../clock/ticker';
import type { ForecastSummary } from '../api/deviceTypes';
import type { DeviceDisplaySettings, NewsSceneData } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { localise } from '../i18n/localise';
import { inertRef } from '../lib/inert';
import { weatherInfo } from '../lib/weatherCodes';
import { Num } from '../motion/Num';
import { scheduler } from '../motion/scheduler';
import type { Pace, SwitchStyle } from '../stage/choreography';
import type { Orientation } from './layout';
import { currentSlot, finalCents, knownScene, type KnownScene, type SceneContext, type SceneImage } from './scenes';
import { useDeviceEvents, useNowShowing, type DashboardData } from './source';
import { WallStage, type WallScene } from './WallStage';
import { CornerQr } from './corner/CornerQr';

/** Burn-in protection: the whole picture moves by a pixel or two every few minutes (no animation). */
const SHIFT_EVERY_MS = 5 * 60_000;
const SHIFTS = [
  [0, 0],
  [2, 0],
  [2, 2],
  [0, 2],
  [-2, 2],
  [-2, 0],
  [-2, -2],
  [0, -2],
  [2, -2],
] as const;

/**
 * Kiosk launch options for performance, scene speed and photo zoom.
 */
export type WallOptions = { perf: string | null; pace: Pace; photoZoom: boolean };

export function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center px-12 text-center text-2xl text-muted" role="status">
      <p>{children}</p>
    </div>
  );
}

/**
 * The paired wall: the top band (clock, date, name day, weather, price now), the scenes, the optional ticker, night
 * mode and burn-in shift. Laid out on the design canvas (720×1280 or 1280×720) and scaled by the display root.
 */
export function Dashboard({
  data,
  orientation,
  devicePerCanvas,
  reduced,
  options,
  reconnecting,
}: {
  data: DashboardData;
  orientation: Orientation;
  /** Device pixels per design-canvas pixel (zoom × devicePixelRatio): the corner QR is sized on the real glass. */
  devicePerCanvas: number;
  reduced: boolean;
  options: WallOptions;
  /** The paired screen lost its network and is trying the saved one; the last data stays on screen meanwhile. */
  reconnecting: boolean;
}) {
  const { t, lang } = useI18n();
  const source = data;
  // New data and profile changes (from the remote too) reach the wall at a scene boundary, never mid-scene.
  const feed = useAtBoundary(source.feed);
  const settings = feed?.displaySettings;
  const landscape = orientation === 'landscape';
  // The owner's explicit choice wins; on "auto" the backend says when the frame times call for lite.
  const { perf, pace, photoZoom } = options;
  const choice = perf === 'lite' || perf === 'full' ? perf : settings?.performance;
  const lite = choice === 'lite' || (choice !== 'full' && feed?.performanceMode === 'lite');
  const style: SwitchStyle = reduced ? 'reduced' : lite ? 'lite' : pace;
  const report = useDeviceEvents(source.deviceId, source.onDevice);
  const nowShowing = useNowShowing(source.deviceId, source.onDevice);

  const scenes = useMemo<WallScene[]>(() => buildPlaylist(feed?.scenes ?? []), [feed]);
  const find = <T extends KnownScene['type']>(type: T) =>
    scenes.find((item) => item.scene.type === type)?.scene as Extract<KnownScene, { type: T }> | undefined;
  const week = (find('electricity-week')?.data ?? null) as ForecastSummary | null;
  const ctx: SceneContext = useMemo(
    () => ({
      landscape,
      week,
      agenda: source.agenda,
    }),
    [landscape, week, source.agenda],
  );

  // Re-renders only when night starts or ends, not every minute.
  const night = useTimeValue((now) => (settings ? nightState(settings, now) : 'day'));
  useEffect(() => clockSync.setFallback(feed?.clockCorrectionMs), [feed?.clockCorrectionMs]);
  useEffect(() => setImageCacheBudget(feed?.cacheBudgetMb), [feed?.cacheBudgetMb]);
  // On a Pi the digits wait for the agent's time check; an agent without the flag, and a browser, count as synced.
  const synced = !source.onDevice || source.status?.timeSynced !== false;
  const shift = useBurnInShift(Boolean(settings?.burnInProtection));
  const status = source.status;
  const offline = reconnecting
    ? t.display.setup.wifiLost
    : status?.offline
      ? t.display.offlineBanner(localise(status, 'statusText', lang) || status.statusText_en)
      : feed?.stale
        ? t.display.offlineBanner(t.display.stale)
        : null;

  if (!feed) return <Centered>{source.feedError ? t.display.unavailable : t.display.loading}</Centered>;
  if (scenes.length === 0) {
    // Just paired: the owner is still choosing scenes on the phone.
    return <Centered>{source.onDevice ? t.display.setup.phoneTitle : t.display.empty}</Centered>;
  }

  const band = (
    <InfoBand
      landscape={landscape}
      clock={feed.clock ?? null}
      synced={synced}
      weather={find('weather')?.data ?? null}
      electricity={find('electricity')?.data ?? null}
    />
  );
  const articleOf = (scene: WallScene) => (scene.scene.type === 'news' ? scene.scene.data.articleId : undefined);
  const stage = (
    <WallStage
      scenes={scenes}
      style={style}
      photoZoom={photoZoom}
      idleReturnSec={settings?.idleReturnSec ?? 30}
      ctx={ctx}
      onShown={(scene) => {
        report('scene.shown', scene.id, { articleId: articleOf(scene) });
        // Synthetic scenes (the front page) are not in the plan the remote knows.
        if (!scene.id.startsWith(OVERVIEW_PREFIX)) nowShowing(scene.id);
      }}
      onEvent={(type, scene, extra) => report(type, scene.id, { articleId: articleOf(scene), ...extra })}
    />
  );
  const headlines = scenes.flatMap((item) => (item.scene.type === 'news' ? [item.scene.data.headline] : []));
  // The corner QR has its own slot that no scene runs under: the bottom row in portrait (the ticker ends before it),
  // the foot of the side band in landscape. Either way it is the bottom-right corner, clear of the clock.
  const ticker = settings?.fixedZones.bottom !== 'none' && headlines.length > 0 ? <Ticker items={headlines.slice(0, 8)} label={t.display.tickerLabel} /> : null;
  const corner = <CornerQr deviceId={source.onDevice ? source.deviceId : null} screen={settings?.screenSize ?? null} devicePerCanvas={devicePerCanvas} attention={null} />;

  return (
    <div className="relative flex h-full flex-col" style={{ transform: `translate(${shift[0]}px, ${shift[1]}px)` }}>
      {offline && (
        <p role="status" className="truncate bg-ink px-6 py-2 text-lg text-paper">
          {offline}
        </p>
      )}
      {landscape ? (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_420px]">
          <div className="flex min-h-0 flex-col">
            {stage}
            {ticker && <div className="border-t border-rule px-8">{ticker}</div>}
          </div>
          <div className="flex min-h-0 flex-col border-l border-rule">
            {band}
            <div className="mt-auto flex justify-end px-8 pb-5">{corner}</div>
          </div>
        </div>
      ) : (
        <>
          {band}
          {stage}
          <div className="flex items-end gap-6 border-t border-rule px-8 pb-5 pt-3">
            <div className="min-w-0 flex-1">{ticker}</div>
            {corner}
          </div>
        </>
      )}
      {night !== 'day' && <Night mode={night} brightness={settings?.nightMode.brightness ?? 10} clock={feed.clock ?? null} synced={synced} />}
    </div>
  );
}

const OVERVIEW_PREFIX = 'overview:';
type FeedScene = { id: string; type: string; durationSec: number; data: unknown; dwellMs?: number; transitionGroup?: string; images?: SceneImage[] };

/**
 * Feed scenes in plan order, typed, with their time on screen (`dwellMs`, older plans: `durationSec`), layout group
 * and prepared images. Before the first run of stories, one front page lists the headlines together.
 */
function buildPlaylist(feedScenes: FeedScene[]): WallScene[] {
  const out: WallScene[] = [];
  const news: NewsSceneData[] = feedScenes.flatMap((scene) => {
    const known = knownScene(scene);
    return known?.type === 'news' ? [known.data] : [];
  });
  let overviewAdded = false;
  for (const scene of feedScenes) {
    const known = knownScene(scene);
    if (!known) continue;
    const dwellMs = scene.dwellMs ?? scene.durationSec * 1000;
    if (known.type === 'news' && !overviewAdded && news.length >= 3) {
      overviewAdded = true;
      out.push({
        id: `${OVERVIEW_PREFIX}${news[0]?.articleId ?? ''}`,
        dwellMs: Math.max(15_000, dwellMs),
        group: 'news-overview',
        images: null,
        scene: { type: 'news-overview', data: { items: news } },
      });
    }
    out.push({ id: scene.id, dwellMs, group: scene.transitionGroup ?? known.type, images: scene.images ?? null, scene: known });
  }
  return out;
}

/** Without a boundary (a single scene, or held), a waiting change still comes this long after it arrived. */
const BOUNDARY_FALLBACK_MS = 30_000;

/**
 * A value that changes on the wall only at a scene boundary (or, with no boundary coming, at the next quiet moment
 * after a while). The first value is used at once.
 */
function useAtBoundary<T>(value: T): T {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (Object.is(value, shown)) return undefined;
    if (shown === undefined) {
      setShown(value);
      return undefined;
    }
    const apply = () => setShown(value);
    const cancel = scheduler.onBoundary(apply);
    const late = setTimeout(() => {
      cancel();
      void scheduler.whenQuiet().then(apply);
    }, BOUNDARY_FALLBACK_MS);
    return () => {
      cancel();
      clearTimeout(late);
    };
  }, [value, shown]);
  return shown;
}

/** Clock, date, name day, weather now, final electricity price now: always visible. */
function InfoBand({
  landscape,
  clock,
  synced,
  weather,
  electricity,
}: {
  landscape: boolean;
  clock: ClockContext | null;
  synced: boolean;
  weather: Extract<KnownScene, { type: 'weather' }>['data'] | null;
  electricity: Extract<KnownScene, { type: 'electricity' }>['data'] | null;
}) {
  const { t } = useI18n();
  const prices = electricity?.prices ?? null;
  const slotFrom = useTimeValue((now) => (prices ? (currentSlot(prices, now)?.from ?? null) : null));
  const slot = prices?.find((item) => item.from === slotFrom) ?? null;
  const info = weather ? weatherInfo(weather.current.code, t) : null;
  const face = <Clock variant="wall" settings={clock?.settings ?? null} context={clock} synced={synced} landscape={landscape} withContext={false} />;
  const line = clock ? <ContextLine context={clock} settings={clock.settings} /> : null;
  const facts = (
    <dl className={landscape ? 'space-y-5' : 'flex shrink-0 gap-8 text-right'}>
      {weather && info && (
        <div>
          <dt className="text-lg text-muted">{weather.city.name}</dt>
          <dd className={`flex items-center gap-2 text-5xl font-normal ${landscape ? '' : 'justify-end'}`}>
            <info.Icon aria-hidden="true" className="size-9 text-muted" strokeWidth={1.25} />
            <Num value={Math.round(weather.current.tempC)} suffix="°" />
          </dd>
        </div>
      )}
      {slot && (
        <div>
          <dt className="text-lg text-muted">{t.display.priceNow}</dt>
          <dd className={`flex items-baseline gap-2 text-5xl font-normal ${landscape ? '' : 'justify-end'}`}>
            <Num value={finalCents(slot)} decimals={1} />
            <span className="text-lg text-muted">{t.electricity.unit}</span>
          </dd>
        </div>
      )}
    </dl>
  );
  if (landscape) {
    return (
      <header className="flex shrink-0 flex-col gap-4 px-8 pb-4 pt-7">
        {face}
        {line}
        <div className="border-t border-rule pt-5">{facts}</div>
      </header>
    );
  }
  // Portrait: the time on its own row (digits about 120 px tall), the date line beside the weather and price below it.
  return (
    <header className="space-y-4 border-b border-rule px-10 pb-5 pt-8">
      {face}
      <div className="flex items-end justify-between gap-6">
        <div className="min-w-0 flex-1">{line}</div>
        {facts}
      </div>
    </header>
  );
}

/** The ticker's speed on the canvas. */
const TICKER_PX_PER_SECOND = 50;

/**
 * Headlines along the bottom at a constant speed (about 50 px/s), moved by one CSS transform in whole-pixel steps,
 * two copies for the loop (the second hidden from screen readers). It stands still while anything else moves (a scene
 * switch, a flip, the corner QR swap), and it ends before the corner QR's slot.
 */
function Ticker({ items, label }: { items: string[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLUListElement>(null);
  const [motion, setMotion] = useState<{ seconds: number; steps: number } | null>(null);
  useLayoutEffect(() => {
    let alive = true;
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    void fonts.then(() => {
      const width = first.current?.getBoundingClientRect().width ?? 0;
      if (alive && width > 0) setMotion({ seconds: width / TICKER_PX_PER_SECOND, steps: Math.max(1, Math.round(width)) });
    });
    return () => {
      alive = false;
    };
  }, [items]);
  useEffect(() => scheduler.watch((active) => box.current?.setAttribute('data-paused', active ? 'true' : 'false')), []);
  return (
    <div ref={box} className="ticker overflow-hidden py-3 text-xl" aria-label={label} role="marquee">
      <div
        className="ticker-track"
        style={motion ? { animationDuration: `${motion.seconds}s`, animationTimingFunction: `steps(${motion.steps})` } : { animationName: 'none' }}
      >
        {[0, 1].map((copy) => (
          <ul key={copy} ref={copy === 0 ? first : inertRef} aria-hidden={copy === 1 || undefined} className="flex shrink-0">
            {items.map((item, index) => (
              <li key={index} className="whitespace-nowrap px-8 font-serif">
                {item}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

type NightMode = 'day' | 'dim' | 'clock-only' | 'off';

/** Night hours in the owner's settings (crossing midnight is allowed), compared in Tallinn time. */
function nightState(settings: DeviceDisplaySettings, now: number): NightMode {
  const night = settings.nightMode;
  if (!night.enabled) return 'day';
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tallinn', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(now));
  const inside = night.from <= night.to ? time >= night.from && time < night.to : time >= night.from || time < night.to;
  return inside ? night.behaviour : 'day';
}

/** Night: dim (a dark veil; the agent also lowers the backlight), clock only, or off. */
function Night({ mode, brightness, clock, synced }: { mode: NightMode; brightness: number; clock: ClockContext | null; synced: boolean }) {
  const { t } = useI18n();
  if (mode === 'dim') {
    return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 bg-black" style={{ opacity: Math.min(0.85, 1 - brightness / 100) }} />;
  }
  return (
    <div role="img" aria-label={t.display.nightClock} className="dark absolute inset-0 z-30 flex flex-col items-center justify-center bg-black text-[#9a958b]">
      {mode === 'clock-only' && <Clock variant="night" settings={clock?.settings ?? null} synced={synced} />}
    </div>
  );
}

function useBurnInShift(enabled: boolean): readonly [number, number] {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(() => setStep((value) => (value + 1) % SHIFTS.length), SHIFT_EVERY_MS);
    return () => clearInterval(timer);
  }, [enabled]);
  return enabled ? (SHIFTS[step] ?? SHIFTS[0]) : SHIFTS[0];
}
