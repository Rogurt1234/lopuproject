import type { ReactNode } from 'react';
import type {
  Agenda,
  BalticSceneData,
  CalendarToday,
  DigestResponse,
  ForecastSummary,
  SignalsSceneData,
  TransportSceneData,
} from '../api/deviceTypes';
import type {
  ElectricityResponse,
  FinalSlot,
  MarketsResponse,
  NewsSceneData,
  PriceSlot,
  WeatherResponse,
  WorldEvent,
} from '../api/types';
import type { DeviceFeed } from '../api/types';
import { apiUrl } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import { toCents } from '../lib/electricity';
import { weatherInfo } from '../lib/weatherCodes';
import { Num } from '../motion/Num';
import { priceDigits } from '../markets/LivePrice';
import { ElectricityChart } from '../panels/electricity/LazyElectricityChart';
import { Sparkline } from '../panels/markets/Sparkline';
import { categoryLabel } from '../world/category';
import { storyImage } from '../stage/images';
import { FitLines, StageImage } from '../stage/prepare';
import { AgendaList } from '../calendar/AgendaList';
import { useMinute } from '../clock/ticker';

/** The prepared image variants a feed scene carries (contract v46); empty when the story has no usable image. */
export type SceneImage = NonNullable<DeviceFeed['scenes'][number]['images']>[number];

/** What a scene may need beyond its own data. */
export type SceneContext = {
  landscape: boolean;
  /** The week outlook from the same feed, shown with the electricity scene. */
  week: ForecastSummary | null;
  /** Today's agenda for the day scene (device-permitted calendars), when available. */
  agenda: Agenda | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const hasArray = (value: unknown, key: string) => isRecord(value) && Array.isArray(value[key]);

/** Scene data is the earlier response DTO for its type; check the fields each scene relies on. */
export type KnownScene =
  | { type: 'news'; data: NewsSceneData }
  | { type: 'news-overview'; data: { items: NewsSceneData[] } }
  | { type: 'weather'; data: WeatherResponse }
  | { type: 'electricity'; data: ElectricityResponse }
  | { type: 'electricity-week'; data: ForecastSummary }
  | { type: 'markets'; data: MarketsResponse }
  | { type: 'world-event'; data: WorldEvent }
  | { type: 'baltic'; data: BalticSceneData }
  | { type: 'transport'; data: TransportSceneData }
  | { type: 'calendar'; data: CalendarToday }
  | { type: 'digest'; data: DigestResponse }
  | { type: 'signals'; data: SignalsSceneData };

export function knownScene(scene: { type: string; data: unknown }): KnownScene | null {
  const data = scene.data;
  switch (scene.type) {
    case 'news':
      return isRecord(data) && typeof data.headline === 'string' ? { type: 'news', data: data as NewsSceneData } : null;
    case 'weather':
      return isRecord(data) && isRecord(data.current) && hasArray(data, 'hourly') ? { type: 'weather', data: data as WeatherResponse } : null;
    case 'electricity':
      return hasArray(data, 'prices') ? { type: 'electricity', data: data as ElectricityResponse } : null;
    case 'electricity-week':
      return hasArray(data, 'days') ? { type: 'electricity-week', data: data as ForecastSummary } : null;
    case 'markets':
      return hasArray(data, 'quotes') ? { type: 'markets', data: data as MarketsResponse } : null;
    case 'world-event':
      return isRecord(data) && typeof data.title === 'string' && isRecord(data.location) ? { type: 'world-event', data: data as WorldEvent } : null;
    case 'baltic':
      return isRecord(data) && ('grid' in data || 'interconnectors' in data) ? { type: 'baltic', data: data as BalticSceneData } : null;
    case 'transport':
      return hasArray(data, 'stops') ? { type: 'transport', data: data as TransportSceneData } : null;
    case 'calendar':
      return isRecord(data) && typeof data.date === 'string' && Array.isArray(data.names) ? { type: 'calendar', data: data as CalendarToday } : null;
    case 'digest':
      return isRecord(data) && isRecord(data.content) && hasArray(data.content, 'stories') ? { type: 'digest', data: data as DigestResponse } : null;
    case 'signals':
      return isRecord(data) && ('centralBanks' in data || 'commodities' in data) ? { type: 'signals', data: data as SignalsSceneData } : null;
    default:
      return null;
  }
}

/** v5 slots carry the payable final price; older ones only the exchange price. */
export function finalCents(slot: PriceSlot): number {
  const final = (slot as Partial<FinalSlot>).finalCentsKwh;
  return typeof final === 'number' ? final : toCents(slot.price);
}

export function currentSlot<T extends PriceSlot>(prices: T[], now: number): T | null {
  return prices.find((slot) => Date.parse(slot.from) <= now && now < Date.parse(slot.to)) ?? null;
}

/** Localised names in API payloads come as name_et / name_en / name_ru. */
import { localName } from '../i18n/localise';

export { localName };

/**
 * One scene as the wall shows it. Scenes do not animate themselves: the stage prepares them hidden (fitted text,
 * decoded images) and moves their marked parts (`data-ch`) during a switch.
 */
export function SceneView({ scene, images, ctx }: { scene: KnownScene; images: SceneImage[] | null; ctx: SceneContext }) {
  switch (scene.type) {
    case 'news':
      return <NewsScene data={scene.data} images={images} ctx={ctx} />;
    case 'news-overview':
      return <NewsOverviewScene items={scene.data.items} ctx={ctx} />;
    case 'weather':
      return <WeatherScene data={scene.data} ctx={ctx} />;
    case 'electricity':
      return <ElectricityScene data={scene.data} ctx={ctx} />;
    case 'electricity-week':
      return <WeekScene data={scene.data} />;
    case 'markets':
      return <MarketsScene data={scene.data} ctx={ctx} />;
    case 'world-event':
      return <WorldEventScene data={scene.data} ctx={ctx} />;
    case 'baltic':
      return <BalticScene data={scene.data} ctx={ctx} />;
    case 'transport':
      return <TransportScene data={scene.data} ctx={ctx} />;
    case 'calendar':
      return <DayScene data={scene.data} agenda={ctx.agenda} ctx={ctx} />;
    case 'digest':
      return <DigestScene data={scene.data} />;
    case 'signals':
      return <SignalsScene data={scene.data} ctx={ctx} />;
  }
}

/** The scene's label: a bold line over a thin ink rule, like a newspaper section head. */
export function Kicker({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div data-ch="label" className="flex items-baseline justify-between gap-4 border-b border-rule pb-2">
      <p className="truncate text-lg font-semibold">{children}</p>
      {aside && <p className="shrink-0 text-base text-muted">{aside}</p>}
    </div>
  );
}

function Unavailable({ children }: { children: ReactNode }) {
  return <p className="text-xl text-muted">{children}</p>;
}

/* ───────────────────────────── News ───────────────────────────── */

export function sentencesOf(data: NewsSceneData, limit: number): string[] {
  const sentences = data.summarySentences.length > 0 ? data.summarySentences.map((item) => item.text) : [data.summary];
  return sentences.filter(Boolean).slice(0, limit);
}

function NewsScene({ data, images, ctx }: { data: NewsSceneData; images: SceneImage[] | null; ctx: SceneContext }) {
  const { fmt } = useI18n();
  const src = storyImage(images, data.imageUrl);
  // Three sizes each, chosen before the scene is seen; whatever is still too long is cut at the line limit. A story
  // without an image has the image's room for larger type.
  const type = src
    ? { headline: ctx.landscape ? [44, 38, 33] : [52, 45, 39], headlineLines: 4, summary: ctx.landscape ? [22, 20, 18] : [26, 23, 21], summaryLines: ctx.landscape ? 4 : 5 }
    : { headline: ctx.landscape ? [52, 46, 40] : [64, 56, 48], headlineLines: 5, summary: ctx.landscape ? [24, 22, 20] : [30, 27, 24], summaryLines: ctx.landscape ? 5 : 7 };
  const headline = (
    <FitLines
      as="h2"
      role="headline"
      text={data.headline}
      sizes={type.headline}
      lines={type.headlineLines}
      className="font-serif font-semibold leading-[1.08] [text-wrap:balance]"
    />
  );
  const summary = (
    <FitLines
      role="summary"
      text={sentencesOf(data, 3).join(' ')}
      sizes={type.summary}
      lines={type.summaryLines}
      className="leading-snug text-ink/90 [text-wrap:pretty]"
    />
  );
  const image = src ? <StageImage src={src.url} width={src.width} height={src.height} className="aspect-[16/9] max-h-[300px] w-full min-h-0 object-cover" /> : null;
  return (
    <article className="flex h-full min-h-0 flex-col gap-5">
      <Kicker aside={fmt.stamp(data.time)}>{data.sourceName}</Kicker>
      {ctx.landscape ? (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] gap-6">
          <div className="flex min-h-0 flex-col gap-4">
            {headline}
            {summary}
          </div>
          <div className="flex min-h-0 flex-col gap-4">{image}</div>
        </div>
      ) : (
        <>
          {headline}
          {image}
          {summary}
        </>
      )}
    </article>
  );
}

/** Several headlines at once: the front page before the single stories. */
function NewsOverviewScene({ items, ctx }: { items: NewsSceneData[]; ctx: SceneContext }) {
  const { t, fmt } = useI18n();
  // As many as fit the scene area without cutting one (two-line headlines in portrait).
  const shown = items.slice(0, ctx.landscape ? 5 : 4);
  return (
    <section className="flex h-full min-h-0 flex-col gap-4">
      <Kicker>{t.display.scenes.overview}</Kicker>
      <ol className="min-h-0 flex-1 divide-y divide-rule">
        {shown.map((item, index) => (
          <li key={item.articleId} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 py-3">
            <span className="font-serif text-3xl font-semibold leading-none text-muted">{index + 1}</span>
            <span className="min-w-0">
              <span className={`line-clamp-2 font-serif font-semibold leading-tight ${ctx.landscape ? 'text-2xl' : 'text-[28px]'}`}>
                {item.headline}
              </span>
              <span className="mt-1 block truncate text-base text-muted">
                {item.sourceName} · {fmt.stamp(item.time)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ───────────────────────────── Weather ───────────────────────────── */

function WeatherScene({ data, ctx }: { data: WeatherResponse; ctx: SceneContext }) {
  const { t, fmt } = useI18n();
  const { label, Icon } = weatherInfo(data.current.code, t);
  const hours = data.hourly.slice(0, 24);
  return (
    <section className="flex h-full min-h-0 flex-col gap-6">
      <Kicker>{`${t.panels.weather} · ${data.city.name}`}</Kicker>
      <div className="flex items-center gap-6">
        <Icon aria-hidden="true" className="size-20 text-muted" strokeWidth={1.25} />
        <p className={`font-normal leading-none ${ctx.landscape ? 'text-[96px]' : 'text-[120px]'}`}>
          <Num value={Math.round(data.current.tempC)} suffix="°" />
        </p>
        <div className="min-w-0 text-2xl">
          <p className="truncate font-medium">{data.current.description || label}</p>
          <p className="text-muted">{t.weather.feelsLike(fmt.temp(data.current.feelsLikeC))}</p>
          <p className="text-muted">{t.weather.wind(fmt.number(data.current.windMs, 0, 1), '')}</p>
        </div>
      </div>
      {hours.length > 1 && <TemperatureLine hours={hours} label={t.display.next24h} />}
      <ul className="divide-y divide-rule border-y border-rule text-2xl">
        {data.daily.slice(0, ctx.landscape ? 3 : 5).map((day) => {
          const info = weatherInfo(day.code, t);
          return (
            <li key={day.date} className="flex items-center justify-between gap-4 py-2.5">
              <span className="w-24">{fmt.weekday(day.date)}</span>
              <info.Icon aria-label={info.label} role="img" className="size-6 text-muted" />
              <span className="ml-auto tabular-nums">
                {fmt.temp(day.minC)} … {fmt.temp(day.maxC)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const LINE_W = 640;
const LINE_H = 150;

/** Next 24 hours of temperature. */
function TemperatureLine({ hours, label }: { hours: WeatherResponse['hourly']; label: string }) {
  const { fmt } = useI18n();
  const temps = hours.map((hour) => hour.tempC);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const span = max - min || 1;
  const x = (index: number) => (index / (hours.length - 1)) * LINE_W;
  const y = (temp: number) => 14 + (1 - (temp - min) / span) * (LINE_H - 40);
  const points = temps.map((temp, index) => `${x(index).toFixed(1)},${y(temp).toFixed(1)}`).join(' ');
  return (
    <figure className="min-h-0">
      <figcaption className="mb-2 text-lg text-muted">{label}</figcaption>
      <svg viewBox={`0 0 ${LINE_W} ${LINE_H}`} className="max-h-[170px] w-full" role="img" aria-label={label}>
        <polyline
          points={points}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {hours.map((hour, index) =>
          index % 6 === 0 ? (
            <text key={hour.time} x={x(index)} y={LINE_H - 4} className="fill-muted text-[18px]">
              {fmt.time(hour.time).slice(0, 2)}
            </text>
          ) : null,
        )}
      </svg>
    </figure>
  );
}

/* ───────────────────────────── Electricity ───────────────────────────── */

function ElectricityScene({ data, ctx }: { data: ElectricityResponse; ctx: SceneContext }) {
  const now = useMinute();
  const { t, fmt } = useI18n();
  const current = currentSlot(data.prices, now);
  const window = data.cheapestWindow;
  return (
    <section className="flex h-full min-h-0 flex-col gap-5">
      <Kicker>{t.panels.electricity}</Kicker>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        {current && (
          <div>
            <p className="text-xl text-muted">
              {t.electricity.finalLabel} · {fmt.time(current.from)}–{fmt.time(current.to)}
            </p>
            <p className="mt-2 flex items-baseline gap-3">
              <Num value={finalCents(current)} decimals={1} className="text-[88px] font-normal leading-none" />
              <span className="text-2xl text-muted">{t.electricity.unit}</span>
            </p>
          </div>
        )}
        {window && (
          <p className="border-l-2 border-accent pl-3 text-xl leading-snug">
            <span className="block font-medium">{t.electricity.cheapest(window.hours, t.electricity.today, fmt.time(window.from), fmt.time(window.to))}</span>
            <span className="text-muted">{t.electricity.avg(fmt.number(window.avgFinalCentsKwh ?? toCents(window.avgPrice), 1))}</span>
          </p>
        )}
      </div>
      <ElectricityChart
        prices={data.prices}
        currentFrom={current?.from ?? null}
        highlight={window}
        mode="final"
        label={t.electricity.chartLabel(t.electricity.today)}
        height={ctx.landscape ? 220 : 250}
        draw={null}
      />
      {!ctx.landscape && ctx.week && ctx.week.days.length > 0 && <WeekStrip days={ctx.week.days.slice(0, 7)} />}
    </section>
  );
}

/** The week as compact columns: average final price with its min–max range. */
function WeekStrip({ days }: { days: ForecastSummary['days'] }) {
  const { t, fmt } = useI18n();
  const max = Math.max(...days.map((day) => day.maxFinalCentsKwh ?? day.avgFinalCentsKwh ?? 0), 1);
  return (
    <figure className="mt-auto">
      <figcaption className="mb-2 text-lg text-muted">{t.display.scenes.weekAhead}</figcaption>
      <ol className="grid grid-cols-7 gap-2 text-center">
        {days.map((day) => {
          const avg = day.avgFinalCentsKwh;
          return (
            <li key={day.date} className="flex flex-col items-center gap-1">
              <span className="text-base text-muted">{fmt.weekday(day.date)}</span>
              <span className="relative block h-20 w-3 bg-rule/60">
                {day.minFinalCentsKwh !== null && day.maxFinalCentsKwh !== null && (
                  <span
                    className={`absolute inset-x-0 ${day.source === 'official' ? 'bg-ink' : 'bg-ink/40'}`}
                    style={{ bottom: `${(day.minFinalCentsKwh / max) * 100}%`, top: `${100 - (day.maxFinalCentsKwh / max) * 100}%` }}
                  />
                )}
              </span>
              <span className="text-lg tabular-nums">{avg === null ? '–' : fmt.number(avg, 0)}</span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

function WeekScene({ data }: { data: ForecastSummary }) {
  const { t, fmt } = useI18n();
  const days = data.days.slice(0, 7);
  const max = Math.max(...days.map((day) => day.maxFinalCentsKwh ?? 0), 1);
  return (
    <section className="flex h-full min-h-0 flex-col gap-4">
      <Kicker aside={t.electricity.unit}>{t.display.scenes.electricityWeek}</Kicker>
      <ol className="min-h-0 flex-1 divide-y divide-rule">
        {days.map((day) => (
          <li key={day.date} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-4 py-2.5 text-2xl">
            <span>
              {fmt.weekday(day.date)} <span className="text-base text-muted">{fmt.calendarDate(day.date)}</span>
            </span>
            <span className="relative h-3 bg-rule/60" aria-hidden="true">
              {day.minFinalCentsKwh !== null && day.maxFinalCentsKwh !== null && (
                <span
                  className={`absolute inset-y-0 ${day.source === 'official' ? 'bg-ink' : 'bg-ink/40'}`}
                  style={{ left: `${(day.minFinalCentsKwh / max) * 100}%`, right: `${100 - (day.maxFinalCentsKwh / max) * 100}%` }}
                />
              )}
            </span>
            <span className="text-right tabular-nums">{day.avgFinalCentsKwh === null ? '–' : fmt.number(day.avgFinalCentsKwh, 1)}</span>
            <span className="col-span-3 -mt-1 text-base text-muted">
              {day.source === 'official' ? t.display.scenes.official : t.display.scenes.forecast} · {t.display.scenes.outlook(day.outlook)}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-base text-muted">{t.display.scenes.forecastNote}</p>
    </section>
  );
}

/* ───────────────────────────── Markets ───────────────────────────── */

function MarketsScene({ data, ctx }: { data: MarketsResponse; ctx: SceneContext }) {
  const { t, fmt } = useI18n();
  return (
    <section className="flex h-full min-h-0 flex-col gap-4">
      <Kicker>{t.panels.markets}</Kicker>
      <ul className="min-h-0 divide-y divide-rule border-b border-rule">
        {data.quotes.slice(0, ctx.landscape ? 6 : 9).map((quote) => {
          const up = quote.changePct >= 0;
          return (
            <li key={quote.symbol} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-6 py-3 text-2xl">
              <div className="min-w-0">
                <p className="font-semibold">{quote.symbol}</p>
                <p className="truncate text-lg text-muted">{quote.name}</p>
              </div>
              <Sparkline values={quote.sparkline} label={t.markets.trendLabel(quote.symbol)} className="w-32" />
              <div className="text-right tabular-nums">
                <Num value={quote.price} decimals={priceDigits(quote.price)[0]} />
                <p className={`text-lg ${up ? 'text-cheap' : 'text-dear'}`}>
                  <span aria-hidden="true">{up ? '▲' : '▼'}</span> {fmt.signed(quote.changePct, 2)}%
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────────────────────── World event ───────────────────────────── */

/**
 * A world event: the headline, the place on the backend's prepared world map (a still image with the marker, decoded
 * before the scene is seen; no WebGL on the wall), and what two of its outlets say.
 */
function WorldEventScene({ data, ctx }: { data: WorldEvent; ctx: SceneContext }) {
  const { t, fmt } = useI18n();
  return (
    <article className="flex h-full min-h-0 flex-col gap-4">
      <Kicker aside={fmt.stamp(data.startedAt)}>{`${categoryLabel(data.category, t)} · ${data.location.name}`}</Kicker>
      <FitLines as="h2" role="headline" text={data.title} sizes={[44, 38, 33]} lines={3} className="font-serif font-semibold leading-[1.08] [text-wrap:balance]" />
      <div className={`relative min-h-0 flex-1 overflow-hidden border border-rule ${ctx.landscape ? 'max-h-[300px]' : ''}`}>
        <StageImage src={apiUrl(`/display/map/${encodeURIComponent(data.id)}`)} className="h-full w-full object-cover" />
      </div>
      <ul data-ch="summary" className="space-y-2 text-[24px] leading-snug">
        {data.articles.slice(0, 2).map((article) => (
          <li key={article.id} className="line-clamp-2">
            <span className="text-muted">{article.sourceName}: </span>
            {article.title}
          </li>
        ))}
      </ul>
      <p className="text-lg text-muted">{t.display.outlets(data.outletCount)}</p>
    </article>
  );
}

/* ───────────────────────────── Baltic ───────────────────────────── */

const STATUS_TONE: Record<string, string> = { normal: 'text-cheap', reduced: 'text-amber', outage: 'text-dear', unknown: 'text-muted' };

/** A departure-board status list for the links, the grid's production mix and recent incidents. */
function BalticScene({ data, ctx }: { data: BalticSceneData; ctx: SceneContext }) {
  const { t, fmt, lang } = useI18n();
  const links = data.interconnectors?.interconnectors ?? [];
  const grid = data.grid;
  const mixTotal = (grid?.mix ?? []).reduce((sum, part) => sum + Math.max(0, part.mw), 0);
  return (
    <section className="flex h-full min-h-0 flex-col gap-5">
      <Kicker aside={grid ? fmt.time(grid.observedAt ?? grid.updatedAt) : undefined}>{t.display.scenes.baltic}</Kicker>
      {links.length === 0 ? (
        <Unavailable>{t.state.unavailable}</Unavailable>
      ) : (
        <table className="w-full bg-board text-board-ink">
          <thead className="text-left text-base text-board-muted">
            <tr>
              <th scope="col" className="px-3 py-2 font-normal">{t.display.scenes.link}</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">{t.display.scenes.flow}</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">{t.display.scenes.status}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-board-rule text-2xl">
            {links.slice(0, 6).map((link) => {
              const flow = link.flowMw;
              const direction = flow === null ? '' : flow >= 0 ? `${link.from} → ${link.to}` : `${link.to} → ${link.from}`;
              return (
                <tr key={link.id}>
                  <th scope="row" className="px-3 py-2.5 text-left font-medium">
                    {link.name}
                    <span className="block text-base font-normal text-board-muted">{direction}</span>
                  </th>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {flow === null ? '–' : `${fmt.number(Math.abs(flow), 0)} MW`}
                    {link.nominalCapacityMw !== null && (
                      <span className="block text-base text-board-muted">/ {fmt.number(link.nominalCapacityMw, 0)} MW</span>
                    )}
                  </td>
                  <td className={`px-3 py-2.5 text-right text-xl ${STATUS_TONE[link.status ?? 'unknown'] ?? 'text-board-ink'}`}>
                    {t.display.scenes.linkStatus(link.status ?? 'unknown')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {grid?.available && (
        <figure>
          <figcaption className="mb-2 flex justify-between text-lg text-muted">
            <span>{t.display.scenes.gridMix}</span>
            <span>
              {grid.productionMw !== null && t.onboarding.features.gridNow(fmt.number(grid.productionMw, 0), fmt.number(grid.consumptionMw ?? 0, 0))}
            </span>
          </figcaption>
          <div className="flex h-6 w-full gap-[2px]" aria-hidden="true">
            {grid.mix.map((part, index) => (
              <span key={part.id} className={`h-full ${['bg-series-1', 'bg-series-2', 'bg-series-3', 'bg-series-4', 'bg-series-5'][index % 5]}`} style={{ width: `${mixTotal ? (Math.max(0, part.mw) / mixTotal) * 100 : 0}%` }} />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-lg">
            {grid.mix.map((part, index) => (
              <li key={part.id} className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-3 ${['bg-series-1', 'bg-series-2', 'bg-series-3', 'bg-series-4', 'bg-series-5'][index % 5]}`} />
                {localName(part, lang)} {fmt.number(part.mw, 0)} MW
              </li>
            ))}
          </ul>
        </figure>
      )}
      {!ctx.landscape && (data.incidents?.incidents.length ?? 0) > 0 && (
        <ol className="mt-auto space-y-2 border-t border-rule pt-3 text-xl">
          {(data.incidents?.incidents ?? []).slice(0, 3).map((incident) => (
            <li key={incident.id} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
              <span className="text-muted">{fmt.stamp(incident.startedAt)}</span>
              <span className="line-clamp-2">{incident.title}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ───────────────────────────── Transport ───────────────────────────── */

/** Each favourite stop as a departure board; times flip only when a departure changes. */
function TransportScene({ data, ctx }: { data: TransportSceneData; ctx: SceneContext }) {
  const now = useMinute();
  const { t, fmt } = useI18n();
  const stops = data.stops.slice(0, ctx.landscape ? 1 : 2);
  return (
    <section className="flex h-full min-h-0 flex-col gap-5">
      <Kicker>{t.display.scenes.transport}</Kicker>
      {stops.length === 0 && <Unavailable>{t.display.scenes.noStops}</Unavailable>}
      {stops.map((stop) => {
        const departures = stop.departures.departures.filter((departure) => Date.parse(departure.expectedAt ?? departure.scheduledAt) >= now - 60_000);
        return (
          <div key={stop.id} className="bg-board text-board-ink">
            <p className="border-b border-board-rule px-4 py-2 text-xl font-semibold text-amber">{stop.name}</p>
            <ul className="divide-y divide-board-rule">
              {departures.slice(0, ctx.landscape ? 6 : 5).map((departure) => {
                const at = departure.expectedAt ?? departure.scheduledAt;
                const minutes = Math.max(0, Math.round((Date.parse(at) - now) / 60_000));
                return (
                  <li key={`${departure.route}-${departure.scheduledAt}`} className="grid grid-cols-[4rem_minmax(0,1fr)_auto_4.5rem] items-center gap-3 px-4 py-2 text-2xl">
                    <span className="bg-board-raised px-1 text-center font-semibold">{departure.route}</span>
                    <span className="truncate">{departure.destination}</span>
                    <span className="tabular-nums">{fmt.time(at)}</span>
                    <span className="text-right text-lg text-board-muted">
                      {t.display.scenes.inMinutes(minutes)}
                      <span className="block text-sm">{departure.realtime ? t.display.scenes.live : t.display.scenes.timetable}</span>
                    </span>
                  </li>
                );
              })}
              {departures.length === 0 && <li className="px-4 py-3 text-xl text-board-muted">{t.display.scenes.noDepartures}</li>}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

/* ───────────────────────────── Day ───────────────────────────── */

/** The day: date, name days, holidays, and today's and tomorrow's agenda (one colour per calendar, the wall's privacy). */
function DayScene({ data, agenda, ctx }: { data: CalendarToday; agenda: Agenda | null; ctx: SceneContext }) {
  const { t, fmt, lang } = useI18n();
  const date = new Date(`${data.date}T12:00:00Z`);
  const holidayName = (holiday: { name: string; nameEn?: string }) => (lang === 'en' && holiday.nameEn ? holiday.nameEn : holiday.name);
  return (
    <section className="flex h-full min-h-0 flex-col gap-5">
      <Kicker>{t.display.scenes.day}</Kicker>
      <div>
        <p className="font-serif text-[56px] font-semibold leading-none">{fmt.longDate(date)}</p>
        <p className="mt-3 text-2xl">{data.names.length > 0 ? t.header.nameday(data.names.join(', ')) : t.header.noNameday}</p>
        {data.holidays.map((holiday) => (
          <p key={holiday.date + holiday.name} className="mt-1 text-2xl font-semibold text-accent">{holidayName(holiday)}</p>
        ))}
        {data.nextHoliday && data.daysUntilNextHoliday !== null && (
          <p className="mt-2 text-xl text-muted">{t.display.scenes.nextHoliday(holidayName(data.nextHoliday), data.daysUntilNextHoliday)}</p>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden border-t border-rule pt-3">
        <p className="mb-2 text-lg font-semibold">{t.display.scenes.agenda}</p>
        <AgendaList agenda={agenda} variant="wall" limit={ctx.landscape ? 5 : 8} />
      </div>
    </section>
  );
}

/* ───────────────────────────── Digest ───────────────────────────── */

function DigestScene({ data }: { data: DigestResponse }) {
  const { t, fmt } = useI18n();
  const content = data.content;
  const weather = content.weather;
  const window = content.electricity;
  return (
    <section className="flex h-full min-h-0 flex-col gap-4">
      <Kicker aside={fmt.calendarDate(data.date)}>{t.display.scenes.digest}</Kicker>
      <ol className="divide-y divide-rule">
        {content.stories.slice(0, 5).map((story, index) => (
          <li key={story.id} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 py-2">
            <span className="font-serif text-2xl font-semibold text-muted">{index + 1}</span>
            <span className="min-w-0">
              <span className="line-clamp-2 font-serif text-[24px] font-semibold leading-tight">{story.title}</span>
              <span className="text-base text-muted">{t.display.outlets(story.outletCount)}</span>
            </span>
          </li>
        ))}
      </ol>
      <dl className="mt-auto grid grid-cols-1 gap-2 border-t border-rule pt-3 text-xl">
        {weather && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t.panels.weather}</dt>
            <dd className="truncate">
              {weather.city.name} {fmt.temp(weather.current.tempC)}, {weather.current.description}
            </dd>
          </div>
        )}
        {window && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t.display.scenes.cheapestWindow}</dt>
            <dd>
              {fmt.time(window.from)}–{fmt.time(window.to)}
              {window.avgFinalCentsKwh !== undefined && ` · ${fmt.number(window.avgFinalCentsKwh, 1)} ${t.electricity.unit}`}
            </dd>
          </div>
        )}
        {content.portfolioChangeEur !== null && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t.display.scenes.portfolio}</dt>
            <dd className={content.portfolioChangeEur >= 0 ? 'text-cheap' : 'text-dear'}>
              <span aria-hidden="true">{content.portfolioChangeEur >= 0 ? '▲ ' : '▼ '}</span>
              {fmt.signed(content.portfolioChangeEur, 2)} €
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

/* ───────────────────────────── Signals ───────────────────────────── */

function SignalsScene({ data, ctx }: { data: SignalsSceneData; ctx: SceneContext }) {
  const now = useMinute();
  const { t, fmt, lang } = useI18n();
  const banks = data.centralBanks?.banks ?? [];
  const commodities = data.commodities?.items ?? [];
  return (
    <section className="flex h-full min-h-0 flex-col gap-5">
      <Kicker>{t.display.scenes.signals}</Kicker>
      <ul className="divide-y divide-rule border-b border-rule">
        {banks.slice(0, 3).map((bank) => {
          const rate = bank.rates[0];
          const days = bank.nextMeeting ? Math.ceil((Date.parse(`${bank.nextMeeting}T12:00:00Z`) - now) / 86_400_000) : null;
          return (
            <li key={bank.id} className="flex items-baseline justify-between gap-4 py-2.5 text-2xl">
              <span className="min-w-0">
                <span className="block truncate">{bank.name}</span>
                <span className="block truncate text-base text-muted">{rate?.name}</span>
              </span>
              <span className="text-right">
                <span className="tabular-nums">{rate ? `${fmt.number(rate.ratePct, 2)}%` : '–'}</span>
                <span className="block text-base text-muted">{days === null ? t.display.scenes.meetingUnknown : t.display.scenes.meetingIn(days)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-3 text-xl">
        {commodities.slice(0, ctx.landscape ? 4 : 6).map((item) => (
          <li key={item.id} className="min-w-0">
            <span className="block truncate text-muted">{localName(item, lang)}</span>
            <span className="tabular-nums text-2xl">{item.price === null ? '–' : fmt.number(item.price, 2)}</span>{' '}
            <span className="text-base text-muted">{item.currency}</span>
            {item.changePct !== null && (
              <span className={`ml-2 text-lg ${item.changePct >= 0 ? 'text-cheap' : 'text-dear'}`}>
                <span aria-hidden="true">{item.changePct >= 0 ? '▲' : '▼'}</span> {fmt.signed(item.changePct, 1)}%
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-auto text-base text-muted">{t.display.scenes.signalsNote}</p>
    </section>
  );
}
