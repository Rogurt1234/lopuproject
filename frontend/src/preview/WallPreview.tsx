import type { GetApiV1OnboardingDraftsByIdPreviewResponse } from '@hommik/api-client';
import { GripVertical } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Clock, type ClockSettings } from '../clock/Clock';
import { useMinute } from '../clock/ticker';
import { CrossFade } from '../display/CrossFade';
import { useI18n } from '../i18n/I18nProvider';
import { useMediaQuery } from '../lib/useMediaQuery';
import { weatherInfo } from '../lib/weatherCodes';
import { play } from '../motion/animate';
import { Num } from '../motion/Num';

export type DraftPreview = GetApiV1OnboardingDraftsByIdPreviewResponse;
export type PreviewModule = 'clock' | 'weather' | 'news' | 'electricity' | 'buses' | 'calendar' | 'markets';

/** What registration knows before the draft does: the chosen modules in order, the clock style. */
export type PreviewOptions = {
  modules: PreviewModule[] | null;
  clockStyle: ClockSettings['style'] | null;
  /** The theme chosen a moment ago: shown at once (cross-faded), before the draft has saved it. */
  theme: DraftPreview['theme'] | null;
  /** "Vaata öist vaadet": the screen as it looks at night. */
  night: boolean;
  /** Registration lets the sections be dragged into order right in the preview. */
  onReorder?: (from: number, to: number) => void;
};

const CANVAS = { portrait: { width: 720, height: 1280 }, landscape: { width: 1280, height: 720 } } as const;
/** The modules that are scenes below the clock band, in their default order; the rest live in the band. */
export const SECTION_MODULES: PreviewModule[] = ['buses', 'calendar', 'news', 'markets'];

/**
 * The wall as the answers so far would show it, from the draft's real data (`GET /onboarding/drafts/:id/preview`): the
 * same picture on the screen being set up and, scaled down, on the phone. A source that failed shows its real empty
 * state; without registration's module list, a section the draft has no data for is left out. A section that appears
 * slides in; a new theme cross-fades. `footer` is the wall's own status line (the phone's mirror has none).
 */
export function WallPreview({ preview, footer, options }: { preview: DraftPreview; footer?: ReactNode; options?: PreviewOptions }) {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const theme = options?.theme ?? preview.theme;
  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  const canvas = CANVAS[preview.layout];
  return (
    <div style={{ width: canvas.width, height: canvas.height }}>
      <CrossFade contentKey={dark ? 'dark' : 'light'} durationMs={400} className="h-full">
        <WallCanvas preview={preview} footer={footer} options={options} dark={dark} />
      </CrossFade>
    </div>
  );
}

function WallCanvas({ preview, footer, options, dark }: { preview: DraftPreview; footer?: ReactNode; options?: PreviewOptions; dark: boolean }) {
  const now = useMinute();
  const { t, fmt } = useI18n();
  const landscape = preview.layout === 'landscape';
  const canvas = CANVAS[preview.layout];
  const entrance = useEntrance();
  const chosen = (module: PreviewModule) => !options?.modules || options.modules.includes(module);

  const weather = chosen('weather') ? preview.weather : null;
  const info = weather ? weatherInfo(weather.current.code, t) : null;
  const stop = preview.departures?.stops[0] ?? null;
  const blocks: Partial<Record<PreviewModule, ReactNode>> = {};
  if (preview.departures || options?.modules?.includes('buses')) {
    blocks.buses = (
      <Section title={stop ? stop.stop.name : t.display.scenes.transport}>
        {!preview.departures?.available || !stop ? (
          <p className="text-muted">{t.display.scenes.noStops}</p>
        ) : stop.departures.length === 0 ? (
          <p className="text-muted">{t.display.scenes.noDepartures}</p>
        ) : (
          <ul className="divide-y divide-rule">
            {stop.departures.slice(0, 3).map((departure) => (
              <li key={`${departure.lineId}-${departure.scheduledAt}`} className="flex items-baseline gap-4 py-2">
                <span className="w-16 shrink-0 font-semibold tabular-nums">{departure.route}</span>
                <span className="min-w-0 flex-1 truncate leading-normal">{departure.headsign}</span>
                <span className="shrink-0 tabular-nums">{t.display.scenes.inMinutes(Math.max(0, departure.minutesUntil))}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    );
  }
  if (preview.agenda.length > 0 || options?.modules?.includes('calendar')) {
    blocks.calendar = (
      <Section title={t.display.scenes.agenda}>
        {preview.agenda.length === 0 ? (
          <p className="text-muted">{t.agenda.emptyToday}</p>
        ) : (
          <ul className="divide-y divide-rule">
            {preview.agenda.slice(0, 4).map((item) => (
              <li key={item.id} className="flex items-baseline gap-4 py-2">
                <span className="w-24 shrink-0 tabular-nums text-muted">{item.allDay ? t.display.scenes.allDay : fmt.time(item.from)}</span>
                <span className="min-w-0 flex-1 truncate">{item.title}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    );
  }
  if (preview.news.length > 0 || options?.modules?.includes('news')) {
    blocks.news = (
      <Section title={t.display.scenes.overview}>
        {preview.news.length === 0 ? (
          <p className="text-muted">{t.register.preview.noNews}</p>
        ) : (
          <ul className="space-y-4">
            {preview.news.slice(0, landscape ? 2 : 3).map((article) => (
              <li key={article.id}>
                <p className="font-serif text-[30px] font-semibold leading-tight [text-wrap:balance]">{article.title}</p>
                <p className="mt-1 text-[20px] text-muted">{article.sourceName}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    );
  }
  if (options?.modules?.includes('markets')) {
    // A new account's watchlist is empty: this is the markets module's real state until symbols are added.
    blocks.markets = (
      <Section title={t.devices.sceneNames.markets}>
        <p className="text-muted">{t.register.preview.marketsEmpty}</p>
      </Section>
    );
  }
  const order = options?.modules?.filter((module) => SECTION_MODULES.includes(module)) ?? SECTION_MODULES;
  const sections: { key: string; node: ReactNode }[] = order.flatMap((module) => (blocks[module] ? [{ key: module, node: blocks[module] }] : []));
  // Room left below the scenes is filled with the weather's next hours (and days, when no scene is chosen yet), so the
  // preview never shows a large empty black area. In portrait the filler takes only the space left and is clipped there.
  const fill = weather && (sections.length === 0 || (!landscape && sections.length <= 2));
  if (fill && weather) {
    const dailyCount = sections.length === 0 ? 4 : sections.length === 1 ? 2 : 0;
    sections.push({
      key: 'forecast',
      node: (
        <div className="space-y-6">
          <Section title={t.weather.next24}>
            <ol className="grid grid-cols-6 gap-2 pt-2 text-center">
              {weather.hourly.slice(1, 19).filter((_, index) => index % 3 === 0).map((hour) => {
                const hourInfo = weatherInfo(hour.code, t);
                return (
                  <li key={hour.time} className="flex flex-col items-center gap-2">
                    <span className="text-[22px] text-muted">{fmt.time(hour.time).slice(0, 2)}</span>
                    <hourInfo.Icon aria-hidden="true" className="size-10 text-muted" strokeWidth={1.25} />
                    <span className="text-[34px] leading-none">{fmt.temp(hour.tempC)}</span>
                  </li>
                );
              })}
            </ol>
          </Section>
          {dailyCount > 0 && !landscape && (
            <Section title={t.weather.week}>
              <ul className="divide-y divide-rule">
                {weather.daily.slice(0, dailyCount).map((day) => {
                  const dayInfo = weatherInfo(day.code, t);
                  return (
                    <li key={day.date} className="flex items-center gap-6 py-3">
                      <span className="w-24 shrink-0 capitalize">{fmt.weekday(day.date)}</span>
                      <dayInfo.Icon aria-hidden="true" className="size-9 shrink-0 text-muted" strokeWidth={1.25} />
                      <span className="min-w-0 flex-1 truncate text-muted">{dayInfo.label}</span>
                      <span className="shrink-0 tabular-nums">
                        {fmt.temp(day.minC)} … {fmt.temp(day.maxC)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
        </div>
      ),
    });
  }
  const clockSettings: ClockSettings | null = options?.clockStyle
    ? { style: options.clockStyle, showSeconds: false, showWeekNumber: false, showDate: false, hourFormat: '24h', secondaryTimezones: [], nightClockOnly: false }
    : null;
  const clock = chosen('clock') && (
    // A new clock style cross-fades in place of the old one.
    <CrossFade contentKey={clockSettings?.style ?? 'default'} durationMs={300}>
      <Clock variant="wall" settings={clockSettings} landscape={landscape} withContext={false} />
    </CrossFade>
  );
  const facts = (
    <dl className={landscape ? 'space-y-2 text-right' : 'flex shrink-0 items-end gap-10 text-right'}>
      {weather && (
        <div ref={entrance('weather')}>
          <dt className="text-[20px] text-muted">{preview.city.name}</dt>
          <dd className="flex items-center justify-end gap-2 text-[48px] leading-none">
            {info && <info.Icon aria-hidden="true" className="size-9 text-muted" strokeWidth={1.25} />}
            <Num value={Math.round(weather.current.tempC)} suffix="°" />
          </dd>
        </div>
      )}
      {preview.electricity && chosen('electricity') && (
        <div ref={entrance('electricity')}>
          <dt className="text-[20px] text-muted">{t.display.priceNow}</dt>
          <dd className="text-[48px] leading-none tabular-nums">
            <Num value={preview.electricity.finalCentsKwh} decimals={1} /> <span className="text-[20px] text-muted">{t.display.finalUnitShort}</span>
          </dd>
        </div>
      )}
    </dl>
  );

  return (
    <section
      className={`${dark ? 'dark' : 'light'} relative flex h-full flex-col overflow-hidden bg-paper text-ink`}
      style={{ width: canvas.width, height: canvas.height }}
      aria-label={t.display.setup.previewLabel}
    >
      {/* As on the wall: in portrait the clock has its own row (its digits are as wide as the screen), with the date,
          weather and price below it; in landscape they sit side by side. */}
      <header className={`${sections.length === 0 ? 'flex flex-1 flex-col justify-center' : 'border-b border-rule'} ${landscape ? 'flex items-end justify-between gap-6 px-12 pb-5 pt-8' : 'space-y-5 px-10 pb-6 pt-10'}`}>
        {!landscape && clock}
        <div className={landscape ? 'min-w-0 space-y-2' : 'flex items-end justify-between gap-6'}>
          <p className="min-w-0 truncate text-[24px]">{fmt.longDate(new Date(now))}</p>
          {landscape ? clock : facts}
        </div>
        {landscape && facts}
      </header>
      <Sections sections={sections} landscape={landscape} entrance={entrance} onReorder={options?.onReorder ? (from, to) => {
        const all = options.modules ?? [];
        const moduleFrom = sections[from]?.key;
        const moduleTo = sections[to]?.key;
        const indexFrom = all.indexOf(moduleFrom as PreviewModule);
        const indexTo = all.indexOf(moduleTo as PreviewModule);
        // The forecast filler is not a module: it cannot be moved.
        if (indexFrom >= 0 && indexTo >= 0) options.onReorder?.(indexFrom, indexTo);
      } : undefined} />
      {footer && <p className="border-t border-rule px-10 py-5 text-[24px] text-muted">{footer}</p>}
      {options?.night && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black text-[#9a958b]">
          <Clock variant="night" settings={clockSettings} landscape={landscape} />
        </div>
      )}
    </section>
  );
}

/**
 * The scene area. In registration a whole section is the drag target (the preview is small on a phone, so a handle
 * would be too): press, move over another section, let go. The question beside the preview offers the same with
 * buttons for keyboards and screen readers.
 */
function Sections({
  sections,
  landscape,
  entrance,
  onReorder,
}: {
  sections: { key: string; node: ReactNode }[];
  landscape: boolean;
  entrance: (key: string) => (element: HTMLElement | null) => void;
  onReorder?: (from: number, to: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  /** The section under the pointer, or the nearest one (the grid in landscape has two columns). */
  const indexAt = (x: number, y: number) => {
    const rects = [...(list.current?.children ?? [])].map((child) => child.getBoundingClientRect());
    let best = 0;
    let bestDistance = Infinity;
    rects.forEach((rect, index) => {
      const dx = Math.max(rect.left - x, 0, x - rect.right);
      const dy = Math.max(rect.top - y, 0, y - rect.bottom);
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    return best;
  };
  return (
    <div ref={list} className={`min-h-0 flex-1 ${landscape ? 'grid grid-cols-2 content-start gap-x-10 gap-y-8 px-12 py-6' : 'flex flex-col gap-8 px-10 py-8'}`}>
      {sections.map((section, index) => (
        <div
          key={section.key}
          ref={entrance(section.key)}
          data-section={section.key}
          className={`relative min-w-0 text-[26px] ${section.key === 'forecast' && !landscape ? 'min-h-0 flex-1 overflow-hidden' : 'shrink-0'} ${onReorder ? 'cursor-grab touch-none select-none' : ''} ${drag?.from === index ? 'opacity-50' : ''} ${
            drag && drag.over === index && drag.from !== index ? 'outline outline-4 outline-offset-8 outline-accent' : ''
          }`}
          onPointerDown={
            onReorder
              ? (event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDrag({ from: index, over: index });
                }
              : undefined
          }
          onPointerMove={onReorder ? (event) => drag && setDrag({ ...drag, over: indexAt(event.clientX, event.clientY) }) : undefined}
          onPointerUp={
            onReorder
              ? () => {
                  if (drag && drag.from !== drag.over) onReorder(drag.from, drag.over);
                  setDrag(null);
                }
              : undefined
          }
          onPointerCancel={onReorder ? () => setDrag(null) : undefined}
        >
          {onReorder && section.key !== 'forecast' && <GripVertical aria-hidden="true" className="absolute -right-2 top-0 size-8 text-muted" />}
          {section.node}
        </div>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 border-b border-rule pb-1 text-[22px] text-muted">{title}</h3>
      {children}
    </section>
  );
}

/** Ref callback per section key: a section that was not there in the previous render slides in (8 px, opacity). */
function useEntrance() {
  const seen = useRef<Set<string> | null>(null);
  const pending = useRef(new Map<string, HTMLElement>());
  useLayoutEffect(() => {
    const first = seen.current === null;
    const keys = new Set(pending.current.keys());
    if (!first) {
      for (const [key, element] of pending.current) {
        if (!seen.current?.has(key)) play(element, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 'scene' });
      }
    }
    seen.current = keys;
  });
  return (key: string) => (element: HTMLElement | null) => {
    if (element) pending.current.set(key, element);
    else pending.current.delete(key);
  };
}
