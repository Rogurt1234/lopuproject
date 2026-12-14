import { useLayoutEffect, useRef, useState } from 'react';
import { useElectricity, useEvents } from '../api/queries';
import { MARKET_INDICES, type Article, type Day } from '../api/types';
import { QueryView } from '../components/QueryView';
import { Skeleton } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { levelClass, levelsOf, slotCents, usePriceMode } from '../lib/electricity';
import { HeatLegend, IndexHeatmap } from '../markets/IndexHeatmap';
import { Num } from '../motion/Num';
import { coversStory } from '../news/feed';
import { PriceModeToggle } from '../panels/electricity/CurrentPrice';
import { DayToggle } from '../panels/electricity/DayToggle';
import { ElectricityChart } from '../panels/electricity/LazyElectricityChart';
import { categoryLabel } from '../world/category';
import { EVENT_PARAM, WORLD_PATH } from '../world/JustIn';
import { ModuleCard, useOpenDetail } from './ModuleCard';
import { MODULE_PATH } from './modules';
import { Paged } from './Paged';
import { OverviewMap } from './OverviewMap';

const eventPath = (id: string) => `${WORLD_PATH}?${EVENT_PARAM}=${encodeURIComponent(id)}`;

export function WorldModule({ lead }: { lead: Article | null }) {
  const { t, fmt } = useI18n();
  const events = useEvents();
  const open = useOpenDetail();
  return (
    <ModuleCard id="world" title={t.overview.modules.world} to={MODULE_PATH.world} className="h-[22rem] desk:h-auto">
      <QueryView query={events} skeleton={<ListSkeleton />}>
        {(data) => {
          const items = lead ? data.events.filter((event) => !coversStory(event, lead)) : data.events;
          return items.length === 0 ? (
            <p className="text-sm text-muted">{t.world.empty}</p>
          ) : (
            <Paged
              items={items}
              keyOf={(event) => event.id}
              rowHeight={60}
              label={t.overview.modules.world}
              intervalMs={12_000}
              render={(event) => (
                <button type="button" onClick={() => open('world', eventPath(event.id))} className="flex h-full w-full flex-col justify-center text-left">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                    {event.isBreaking && <span className="rounded-sm bg-breaking px-1 text-[10px] font-semibold leading-4 text-on-breaking">{t.world.breaking}</span>}
                    <span className="truncate">
                      {categoryLabel(event.category, t)} · {event.location.name} · {fmt.stamp(event.updatedAt)}
                    </span>
                  </span>
                  <span className="line-clamp-2 font-serif text-[15px] font-medium leading-snug hover:underline">{event.title}</span>
                </button>
              )}
            />
          );
        }}
      </QueryView>
    </ModuleCard>
  );
}

export function MapModule() {
  const { t } = useI18n();
  const events = useEvents();
  return (
    <ModuleCard id="map" title={t.overview.modules.map} to={MODULE_PATH.map} className="h-[15rem] sm:h-[20rem] desk:h-auto" bodyClassName="!p-0">
      <OverviewMap events={events.data?.events ?? []} />
    </ModuleCard>
  );
}

export function MarketsModule() {
  const { t } = useI18n();
  return (
    <ModuleCard id="markets" title={t.overview.modules.markets} to={MODULE_PATH.markets} className="h-full" actions={<HeatLegend />}>
      <div className="grid h-full min-h-0 grid-cols-1 gap-3 sm:grid-cols-3">
        {MARKET_INDICES.map((index) => (
          <IndexHeatmap key={index} index={index} className="h-32 sm:h-full" />
        ))}
      </div>
    </ModuleCard>
  );
}

export function ElectricityModule() {
  const { t, fmt } = useI18n();
  const [day, setDay] = useState<Day>('today');
  const [mode, setMode] = usePriceMode();
  const electricity = useElectricity(day);
  const plot = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const chartHeight = Math.max(72, height);
  useLayoutEffect(() => {
    const element = plot.current;
    if (!element) return undefined;
    const measure = () => setHeight(element.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [electricity.data !== undefined]);

  return (
    <ModuleCard id="electricity" title={t.overview.modules.electricity} to={MODULE_PATH.electricity} className="h-[19rem] md:col-span-2 desk:h-auto desk:flex-[1.7]" actions={<DayToggle day={day} onChange={setDay} compact />}>
      <QueryView query={electricity} skeleton={<ChartSkeleton />}>
        {(data) => {
          if (data.prices.length === 0) return <p className="text-sm text-muted">{t.electricity.noPrices}</p>;
          const values = data.prices.map((slot) => slotCents(slot, mode));
          const level = levelsOf(values);
          const current = day === 'today' ? data.current : null;
          return (
            <div className="flex h-full min-h-0 flex-col gap-2">
              <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                <p className="leading-none">
                  {current ? (
                    <>
                      <span className={`text-3xl tracking-tight [@media(min-height:900px)]:text-4xl ${levelClass[level(slotCents(current, mode))]}`}>
                        <Num value={slotCents(current, mode)} decimals={1} />
                      </span>
                      <span className="ml-1 text-sm text-muted">{t.electricity.unit}</span>
                      <span className="sr-only">
                        {' '}
                        · {fmt.time(current.from)}–{fmt.time(current.to)}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm text-muted">{t.electricity.rangeSummary(fmt.number(Math.min(...values), 1), fmt.number(Math.max(...values), 1))}</span>
                  )}
                </p>
                <PriceModeToggle mode={mode} onChange={setMode} compact />
              </div>
              <div ref={plot} className="min-h-[7rem] flex-1 overflow-hidden">
                {height > 0 && (
                  <ElectricityChart
                    prices={data.prices}
                    currentFrom={current?.from ?? null}
                    highlight={data.cheapestWindow}
                    mode={mode}
                    morph
                    stacked={false}
                    legend={false}
                    height={chartHeight}
                    label={t.electricity.chartLabel(day === 'today' ? t.electricity.today : t.electricity.tomorrow)}
                  />
                )}
              </div>
            </div>
          );
        }}
      </QueryView>
    </ModuleCard>
  );
}

function ChartSkeleton() {
  return (
    <div className="flex h-full flex-col gap-3">
      <Skeleton className="h-9 w-32 rounded" />
      <div className="flex min-h-[7rem] flex-1 items-end gap-px">
        {Array.from({ length: 24 }, (_, index) => (
          <Skeleton key={index} className="flex-1 rounded-sm" style={{ height: `${30 + 50 * Math.sin((index / 24) * Math.PI)}%` }} />
        ))}
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="space-y-1.5">
          <Skeleton className="h-3 w-40 rounded" />
          <Skeleton className="h-4 w-full rounded" />
        </div>
      ))}
    </div>
  );
}
