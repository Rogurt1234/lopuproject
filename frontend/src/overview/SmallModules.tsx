import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { calendarApi, type AgendaItem } from '../api/calendars';
import { useWeather } from '../api/queries';
import type { City } from '../api/types';
import { v10 } from '../api/v10';
import { useAuth } from '../auth/AuthProvider';
import { useMinute } from '../clock/ticker';
import { QueryView } from '../components/QueryView';
import { Skeleton } from '../components/Skeleton';
import { localName } from '../i18n/localise';
import { tallinnDateKey } from '../i18n/format';
import { useI18n } from '../i18n/I18nProvider';
import { weatherInfo, windFrom } from '../lib/weatherCodes';
import { Num } from '../motion/Num';
import { ModuleCard } from './ModuleCard';
import { MODULE_PATH } from './modules';
import { Paged } from './Paged';

const ROW = 44;

/** Rows standing in for a list while it loads (the same height as the loaded rows). */
function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-0">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 border-b border-rule last:border-b-0" style={{ height: ROW }}>
          <Skeleton className="h-5 w-10 rounded" />
          <Skeleton className="h-4 flex-1 rounded" />
          <Skeleton className="h-4 w-10 rounded" />
        </div>
      ))}
    </div>
  );
}

export function WeatherModule({ city }: { city: City }) {
  const { t, fmt } = useI18n();
  const weather = useWeather(city.id);
  return (
    <ModuleCard id="weather" title={t.overview.modules.weather} meta={city.name} to={MODULE_PATH.weather} className="h-[16rem] desk:h-auto desk:flex-1">
      <QueryView
        query={weather}
        skeleton={
          <div className="space-y-3">
            <Skeleton className="h-12 w-28 rounded" />
            <Skeleton className="h-4 w-32 rounded" />
            <Skeleton className="h-12 w-full rounded" />
          </div>
        }
      >
        {(data) => {
          const { label, Icon } = weatherInfo(data.current.code, t);
          return (
            <div className="flex h-full min-h-0 flex-col gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <Icon aria-hidden="true" className="size-8 shrink-0 text-muted" strokeWidth={1.5} />
                <p className="shrink-0 text-5xl font-normal leading-none tracking-tight">
                  <Num value={Math.round(data.current.tempC)} suffix="°" />
                </p>
              </div>
              <div className="min-w-0 text-sm leading-snug">
                <p className="truncate font-medium">{label}</p>
                <p className="truncate text-muted">
                  {t.weather.feelsLike(fmt.temp(data.current.feelsLikeC))} · {t.weather.wind(fmt.number(data.current.windMs, 0, 1), windFrom(data.current.windDir, t))}
                </p>
              </div>
              <ol className="mt-auto grid grid-cols-5 gap-1 border-t border-rule pt-2 text-center" aria-label={t.weather.next24}>
                {data.hourly.slice(1, 16).filter((_, index) => index % 3 === 0).map((hour) => {
                  const info = weatherInfo(hour.code, t);
                  return (
                    <li key={hour.time} className="flex min-w-0 flex-col items-center gap-0.5 text-xs">
                      <time dateTime={hour.time} className="text-muted">
                        {fmt.time(hour.time).slice(0, 2)}
                      </time>
                      <info.Icon aria-hidden="true" className="size-4 text-muted" />
                      <span className="sr-only">{info.label}</span>
                      <span className="text-sm">{fmt.temp(hour.tempC)}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        }}
      </QueryView>
    </ModuleCard>
  );
}

export function StopsModule() {
  const { t, fmt } = useI18n();
  const { user } = useAuth();
  const stops = useQuery({ queryKey: ['my-stops'], queryFn: v10.myStops, enabled: Boolean(user) });
  const ids = (stops.data?.stops ?? []).map((stop) => stop.id);
  const departures = useQuery({
    queryKey: ['departures-for', ids],
    queryFn: () => v10.departuresFor(ids),
    enabled: ids.length > 0,
    refetchInterval: 30_000,
  });
  const rows = (departures.data ?? []).flatMap((group) => group.departures.slice(0, 6).map((departure) => ({ stop: group.stop.name, departure })));
  return (
    <ModuleCard id="stops" title={t.overview.modules.stops} to={MODULE_PATH.stops} className="h-[16rem] desk:h-auto desk:flex-1">
      {stops.data && ids.length === 0 ? (
        <div className="space-y-2 text-sm">
          <p className="text-muted">{t.overview.noStops}</p>
          <Link to={MODULE_PATH.stops} className="button-quiet">
            {t.overview.addStops}
          </Link>
        </div>
      ) : (
        <QueryView query={departures} skeleton={<RowsSkeleton />}>
          {() =>
            rows.length === 0 ? (
              <p className="text-sm text-muted">{t.display.scenes.noDepartures}</p>
            ) : (
              <Paged
                items={rows}
                keyOf={(row) => `${row.stop}-${row.departure.route}-${row.departure.scheduledAt}`}
                rowHeight={ROW}
                label={t.overview.modules.stops}
                render={({ stop, departure }) => (
                  <div className="grid h-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-2 text-sm">
                    <span className="rounded bg-sunken py-0.5 text-center font-semibold tabular-nums">{departure.route}</span>
                    <span className="min-w-0">
                      <span className="block truncate leading-tight">{departure.headsign}</span>
                      <span className="block truncate text-xs leading-tight text-muted">{stop}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      {fmt.time(departure.realtimeAt ?? departure.scheduledAt)}
                      {departure.isRealtime && <span className="sr-only">, {t.display.scenes.live}</span>}
                    </span>
                  </div>
                )}
              />
            )
          }
        </QueryView>
      )}
    </ModuleCard>
  );
}

export function CalendarModule() {
  const { t, fmt } = useI18n();
  const now = useMinute();
  const today = tallinnDateKey(new Date(now));
  const agenda = useQuery({ queryKey: ['calendar-agenda', 2], queryFn: () => calendarApi.agenda(2) });
  const day = (item: AgendaItem) => (tallinnDateKey(new Date(item.from)) <= today ? t.agenda.today : t.agenda.tomorrow);
  const colour = (item: AgendaItem) => agenda.data?.calendars.find((calendar) => item.calendarIds.includes(calendar.id))?.color ?? 'currentColor';
  return (
    <ModuleCard id="calendar" title={t.overview.modules.calendar} to={MODULE_PATH.calendar} className="h-[16rem] desk:h-auto desk:flex-1">
      <QueryView query={agenda} skeleton={<RowsSkeleton />}>
        {(data) => {
          const items = data.items.filter((item) => item.allDay || Date.parse(item.to) > now);
          if (data.calendars.length === 0) {
            return (
              <div className="space-y-2 text-sm">
                <p className="text-muted">{t.agenda.unavailable}</p>
                <Link to="/seaded/kalender" className="button-quiet">
                  {t.overview.connectCalendar}
                </Link>
              </div>
            );
          }
          if (items.length === 0) return <p className="text-sm text-muted">{t.agenda.emptyToday}</p>;
          return (
            <Paged
              items={items}
              keyOf={(item) => item.id}
              rowHeight={ROW}
              label={t.overview.modules.calendar}
              render={(item) => {
                const running = !item.allDay && Date.parse(item.from) <= now;
                return (
                  <div className="grid h-full grid-cols-[0.5rem_minmax(0,1fr)] items-center gap-2.5 text-sm">
                    <span aria-hidden="true" className="size-2 rounded-full" style={{ background: colour(item) }} />
                    <span className="min-w-0">
                      <span className={`block truncate leading-tight ${running ? 'font-semibold' : ''}`}>{item.title}</span>
                      <span className="block truncate text-xs leading-tight text-muted">
                        {day(item)} · {item.allDay ? t.agenda.allDay : fmt.time(item.from)}
                        {running && ` · ${t.agenda.now}`}
                      </span>
                    </span>
                  </div>
                );
              }}
            />
          );
        }}
      </QueryView>
    </ModuleCard>
  );
}

type SignalRow = { id: string; name: string; value: number | null; decimals: number; unit: string; change: number | null; note?: string };

export function SignalsModule() {
  const { t, fmt, lang } = useI18n();
  const banks = useQuery({ queryKey: ['central-banks', lang], queryFn: () => v10.centralBanks(lang), staleTime: 60 * 60_000 });
  const commodities = useQuery({ queryKey: ['commodities'], queryFn: v10.commodities, staleTime: 15 * 60_000 });
  const rows: SignalRow[] = [
    ...(banks.data?.banks ?? []).slice(0, 2).map((bank) => ({
      id: bank.name,
      name: bank.name,
      value: bank.rates[0]?.ratePct ?? null,
      decimals: 2,
      unit: '%',
      change: null,
      note: bank.rates[0]?.name,
    })),
    ...(commodities.data?.items ?? []).map((item) => ({
      id: item.id,
      name: localName(item, lang),
      value: item.price,
      decimals: 2,
      unit: item.currency,
      change: item.changePct,
    })),
  ];
  const loading = banks.isPending || commodities.isPending;
  return (
    <ModuleCard id="signals" title={t.overview.modules.signals} to={MODULE_PATH.signals} className="h-[16rem] desk:h-auto desk:flex-1">
      {loading ? (
        <RowsSkeleton />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{t.state.unavailable}</p>
      ) : (
        <div className="content-in h-full">
          <Paged
            items={rows}
            keyOf={(row) => row.id}
            rowHeight={ROW}
            label={t.overview.modules.signals}
            render={(row) => (
              <div className="flex h-full items-center justify-between gap-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate leading-tight">{row.name}</span>
                  {row.note && <span className="block truncate text-xs leading-tight text-muted">{row.note}</span>}
                </span>
                <span className="shrink-0 text-right leading-tight">
                  <span className="block tabular-nums">
                    {row.value === null ? '–' : <Num value={row.value} decimals={row.decimals} suffix={row.unit === '%' ? '%' : ''} />}
                    {row.unit !== '%' && <span className="ml-1 text-xs text-muted">{row.unit}</span>}
                  </span>
                  {row.change !== null && (
                    <span className={`block text-xs tabular-nums ${row.change >= 0 ? 'text-cheap' : 'text-dear'}`}>
                      <span aria-hidden="true">{row.change >= 0 ? '▲' : '▼'}</span> {fmt.signed(row.change, 1)}%
                    </span>
                  )}
                </span>
              </div>
            )}
          />
        </div>
      )}
    </ModuleCard>
  );
}
