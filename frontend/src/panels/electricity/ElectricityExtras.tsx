import { useQuery } from '@tanstack/react-query';
import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/client';
import type { PriceBreakdown } from '../../api/types';
import { v10, type ForecastSlot } from '../../api/v10';
import { api } from '../../api/endpoints';
import { QueryView } from '../../components/QueryView';
import { SkeletonLines } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { axisTicks, isNightTariff } from './axis';

const W = 900;
const H = 220;
const PAD = { left: 34, right: 8, top: 12, bottom: 24 };

/**
 * Seven days ahead: official prices as a line, then the forecast median with its P10–P90 band in a
 * pale tone. A vertical rule marks where official prices end. The model forecasts the exchange price, so the chart
 * shows exchange cents per kWh without VAT (EUR/MWh ÷ 10), in the page's unit; the final-price median is used for
 * cost decisions below.
 */
export function ForecastChart() {
  const { t, fmt } = useI18n();
  const forecast = useQuery({
    queryKey: ['electricity-forecast'], queryFn: v10.forecast, staleTime: 30 * 60_000,
    refetchInterval: (query) => query.state.data?.forecastAvailable ? false : 30_000,
  });
  return (
    <section aria-labelledby="forecast-heading" className="space-y-3 border-t border-rule pt-5">
      <h2 id="forecast-heading" className="font-serif text-xl font-semibold">
        {t.forecast.title}
      </h2>
      <QueryView query={forecast} skeleton={<SkeletonLines count={6} />}>
        {(data) => {
          const slots = data.slots.filter((slot) => slot.p50 !== null);
          if (!data.forecastAvailable || !data.modelVersion || slots.length === 0)
            return <p className="text-sm text-muted">{t.forecast.preparing}</p>;
          return (
            <>
              <BandChart slots={slots} />
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="inline-block h-0.5 w-4 bg-ink" />
                  {t.forecast.official}
                </li>
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="inline-block h-0.5 w-4 bg-accent" />
                  {t.forecast.median}
                </li>
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="inline-block h-2.5 w-4 bg-accent/20" />
                  {t.forecast.band}
                </li>
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="inline-block h-2.5 w-4 bg-band" />
                  {t.electricity.legendNight}
                </li>
              </ul>
              {data.warnings.includes('P10_P90_UNDERCOVERAGE') && <p className="text-sm text-dear">{t.forecast.undercoverage}</p>}
              <p className="text-xs text-muted">
                {t.forecast.model(data.modelVersion)} · {fmt.stamp(data.updatedAt)}
              </p>
              <Accuracy />
            </>
          );
        }}
      </QueryView>
    </section>
  );
}

/** EUR/MWh → cents/kWh. */
const toCents = (eurMwh: number | null) => (eurMwh === null ? null : eurMwh / 10);

function BandChart({ slots: raw }: { slots: ForecastSlot[] }) {
  const { t, fmt } = useI18n();
  const slots = raw.map((slot) => ({ ...slot, p10: toCents(slot.p10), p50: toCents(slot.p50), p90: toCents(slot.p90) }));
  const times = slots.map((slot) => Date.parse(slot.from));
  const start = Math.min(...times);
  const end = Math.max(...slots.map((slot) => Date.parse(slot.to)));
  const values = slots.flatMap((slot) => [slot.p10, slot.p50, slot.p90]).filter((value): value is number => value !== null);
  const ticks = axisTicks(Math.min(0, ...values), Math.max(...values, 1));
  const min = ticks[0] ?? 0;
  const max = ticks[ticks.length - 1] ?? 1;
  const x = (time: number) => PAD.left + ((time - start) / (end - start)) * (W - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + (1 - (value - min) / (max - min)) * (H - PAD.top - PAD.bottom);
  const official = slots.filter((slot) => slot.source === 'official');
  const predicted = slots.filter((slot) => slot.source !== 'official');
  const line = (items: typeof slots) =>
    items.map((slot, index) => `${index === 0 ? 'M' : 'L'}${x(Date.parse(slot.from)).toFixed(1)} ${y(slot.p50 ?? 0).toFixed(1)}`).join('');
  const band =
    predicted.length > 1
      ? `M${predicted.map((slot) => `${x(Date.parse(slot.from)).toFixed(1)} ${y(slot.p90 ?? slot.p50 ?? 0).toFixed(1)}`).join('L')}L${[...predicted]
          .reverse()
          .map((slot) => `${x(Date.parse(slot.from)).toFixed(1)} ${y(slot.p10 ?? slot.p50 ?? 0).toFixed(1)}`)
          .join('L')}Z`
      : '';
  const boundary = predicted[0] ? x(Date.parse(predicted[0].from)) : null;
  const days = useMemo(() => {
    const result: number[] = [];
    const first = new Date(start);
    first.setHours(24, 0, 0, 0);
    for (let day = first.getTime(); day < end; day += 86_400_000) result.push(day);
    return result;
  }, [start, end]);
  // Night-tariff hours as shaded bands behind the lines (hour by hour, joined into runs).
  const nights: [number, number][] = [];
  for (let hour = Math.floor(start / 3_600_000) * 3_600_000; hour < end; hour += 3_600_000) {
    if (!isNightTariff(hour)) continue;
    const last = nights[nights.length - 1];
    if (last && last[1] === hour) last[1] = hour + 3_600_000;
    else nights.push([hour, hour + 3_600_000]);
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-muted" role="img" aria-label={t.forecast.chartLabel}>
      {nights.map(([from, to]) => (
        <rect key={from} x={x(Math.max(from, start))} y={PAD.top} width={Math.max(0, x(Math.min(to, end)) - x(Math.max(from, start)))} height={H - PAD.top - PAD.bottom} className="fill-band" />
      ))}
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="currentColor" strokeOpacity={tick === 0 ? 0.4 : 0.18} />
          <text x={PAD.left - 4} y={y(tick) + 4} textAnchor="end" className="fill-current text-[11px]">
            {fmt.number(tick, Number.isInteger(tick) ? 0 : 1)}
          </text>
        </g>
      ))}
      {days.map((day) => (
        <text key={day} x={x(day) + 3} y={H - 6} className="fill-current text-[11px]">
          {fmt.weekday(new Date(day).toISOString().slice(0, 10))}
        </text>
      ))}
      {band && <path d={band} className="fill-accent/20" />}
      {official.length > 1 && <path d={line(official)} fill="none" className="stroke-ink" strokeWidth={1.5} />}
      {predicted.length > 1 && <path d={line(predicted)} fill="none" className="stroke-accent" strokeWidth={1.5} />}
      {boundary !== null && (
        <g>
          <line x1={boundary} x2={boundary} y1={PAD.top} y2={H - PAD.bottom} className="stroke-ink" strokeDasharray="3 3" />
          <text x={boundary + 4} y={PAD.top + 10} className="fill-ink text-[11px]">
            {t.forecast.boundary}
          </text>
        </g>
      )}
      <text x={PAD.left} y={PAD.top - 2} className="fill-current text-[10px]">
        {t.forecast.chartUnit}
      </text>
    </svg>
  );
}

/** How good the model has been: errors (sent in EUR/MWh, shown in cents/kWh), band coverage and the cheapest-window hit rate. */
function Accuracy() {
  const { t, fmt } = useI18n();
  const id = useId();
  const accuracy = useQuery({ queryKey: ['forecast-accuracy'], queryFn: v10.accuracy, staleTime: 6 * 60 * 60_000 });
  const metrics = accuracy.data?.metrics ?? [];
  if (!accuracy.data?.available || metrics.length === 0) return null;
  const pct = (value: number | null) => (value === null ? '–' : `${fmt.number(value * 100, 0)}%`);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-accent underline">{t.forecast.accuracyTitle}</summary>
      <p id={id} className="mt-2 text-muted">
        {accuracy.data.period && t.forecast.accuracyLead(accuracy.data.period.from, accuracy.data.period.to)}
      </p>
      <table className="mt-2 w-full text-sm" aria-describedby={id}>
        <thead className="text-xs text-muted">
          <tr>
            <th scope="col" className="py-1 text-left font-normal">{t.forecast.horizon}</th>
            <th scope="col" className="py-1 text-right font-normal">MAE</th>
            <th scope="col" className="py-1 text-right font-normal">RMSE</th>
            <th scope="col" className="py-1 text-right font-normal">{t.forecast.coverage}</th>
            <th scope="col" className="py-1 text-right font-normal">{t.forecast.hitRate}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule tabular-nums">
          {metrics.map((metric) => (
            <tr key={metric.horizon}>
              <th scope="row" className="py-1 text-left font-normal">{t.forecast.days(metric.horizon)}</th>
              <td className="py-1 text-right">{metric.mae === null ? '–' : fmt.number(metric.mae / 10, 2)}</td>
              <td className="py-1 text-right">{metric.rmse === null ? '–' : fmt.number(metric.rmse / 10, 2)}</td>
              <td className="py-1 text-right">{pct(metric.coverageP10P90)}</td>
              <td className="py-1 text-right">{pct(metric.cheapest3hHitRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-muted">{t.forecast.accuracyNote}</p>
    </details>
  );
}

/**
 * "Nädala parimad päevad" and an appliance calculator: how long the job runs and how much it uses,
 * then the cheapest window each day with its cost range (scenarios, not a guarantee).
 */
export function BestDays() {
  const { t, fmt } = useI18n();
  const id = useId();
  const [hours, setHours] = useState(3);
  const [kwh, setKwh] = useState(6);
  const best = useQuery({ queryKey: ['best-days', hours, kwh], queryFn: () => v10.bestDays(hours, kwh), staleTime: 30 * 60_000, placeholderData: (previous) => previous });
  const presets = [
    { label: t.forecast.presets.washer, hours: 2, kwh: 1.5 },
    { label: t.forecast.presets.dishwasher, hours: 3, kwh: 1.2 },
    { label: t.forecast.presets.car, hours: 6, kwh: 40 },
    { label: t.forecast.presets.sauna, hours: 2, kwh: 9 },
  ];
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3 border-t border-rule pt-5">
      <h2 id={`${id}-title`} className="font-serif text-xl font-semibold">
        {t.forecast.bestDays}
      </h2>
      <p className="text-sm text-muted">{t.forecast.bestDaysLead}</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.forecast.appliance}>
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="chip"
            aria-pressed={hours === preset.hours && kwh === preset.kwh}
            onClick={() => {
              setHours(preset.hours);
              setKwh(preset.kwh);
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-4 text-sm">
        <label className="flex flex-col gap-1">
          {t.forecast.hours}
          <input type="number" min={1} max={12} className="field h-9 w-20" value={hours} onChange={(event) => setHours(Math.max(1, Math.min(12, Math.round(Number(event.target.value)) || 1)))} />
        </label>
        <label className="flex flex-col gap-1">
          {t.forecast.kwh}
          <input type="number" min={0.1} max={200} step={0.1} className="field h-9 w-24" value={kwh} onChange={(event) => setKwh(Math.max(0.1, Math.min(200, Number(event.target.value) || 0.1)))} />
        </label>
      </div>
      <QueryView query={best} skeleton={<SkeletonLines count={5} />}>
        {(data) => {
          if (!data.available || data.windows.length === 0) return <p className="text-sm text-muted">{t.state.unavailable}</p>;
          // Days read in calendar order; the cheapest one is marked instead of sorted to the top.
          const days = [...data.windows].sort((a, b) => a.date.localeCompare(b.date));
          const costs = days.map((window) => window.costEurP50).filter((cost): cost is number => cost !== null);
          const cheapest = costs.length > 1 ? Math.min(...costs) : null;
          return (
            <table className="w-full text-sm" aria-live="polite">
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className="py-1 text-left font-normal">{t.forecast.day}</th>
                  <th scope="col" className="py-1 text-left font-normal">{t.forecast.window}</th>
                  <th scope="col" className="py-1 text-right font-normal">{t.forecast.cost}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {days.map((window) => (
                  <tr key={window.date} className={window.costEurP50 !== null && window.costEurP50 === cheapest ? 'bg-cheap/10' : undefined}>
                    <th scope="row" className="py-1.5 pl-1 text-left font-normal">
                      {fmt.weekday(window.date)} {fmt.calendarDate(window.date)}
                      {window.costEurP50 !== null && window.costEurP50 === cheapest && (
                        <span className="ml-2 text-xs font-medium text-cheap">{t.forecast.cheapestDay}</span>
                      )}
                      <span className="block text-xs text-muted">{window.source === 'official' ? t.display.scenes.official : t.display.scenes.forecast}</span>
                    </th>
                    <td className="py-1.5 tabular-nums">
                      {fmt.time(window.from)}–{fmt.time(window.to)}
                      {window.avgFinalCentsKwhP50 !== null && <span className="block text-xs text-muted">{t.electricity.avg(fmt.number(window.avgFinalCentsKwhP50, 1))}</span>}
                    </td>
                    <td className="py-1.5 pr-1 text-right tabular-nums">
                      {window.costEurP50 === null ? '–' : `${fmt.number(window.costEurP50, 2)} €`}
                      {window.costEurP10 !== null && window.costEurP90 !== null && window.source !== 'official' && (
                        <span className="block text-xs text-muted">
                          {fmt.number(window.costEurP10, 2)}–{fmt.number(window.costEurP90, 2)} €
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }}
      </QueryView>
      <p className="text-xs text-muted">{t.forecast.scenarioNote}</p>
    </section>
  );
}

/** The month's bill estimate, with the assumptions behind it one click away. */
export function MonthlyBill({ consumptionKwh }: { consumptionKwh: number | null }) {
  const { t, fmt } = useI18n();
  const month = new Date().toISOString().slice(0, 7);
  // Without a monthly consumption the backend cannot estimate; ask for it instead of a failing request.
  const estimate = useQuery({
    queryKey: ['monthly-estimate', month, consumptionKwh],
    queryFn: () => api.monthlyEstimate(month),
    enabled: consumptionKwh !== null,
    retry: false,
    staleTime: 30 * 60_000,
  });
  const needsConsumption = consumptionKwh === null || (estimate.error instanceof ApiError && estimate.error.code === 'CONSUMPTION_REQUIRED');
  return (
    <section aria-labelledby="bill-heading" className="space-y-2 border-t border-rule pt-5">
      <h2 id="bill-heading" className="font-serif text-xl font-semibold">
        {t.forecast.bill}
      </h2>
      {needsConsumption ? (
        <p className="text-sm text-muted">
          {t.forecast.billNeedsConsumption}{' '}
          <Link to="/seaded#energy" className="text-accent underline">
            {t.electricity.change}
          </Link>
        </p>
      ) : estimate.data ? (
        <>
          <p className="text-3xl font-normal tabular-nums">
            ≈ {fmt.number(estimate.data.totalEur, 2)} €<span className="ml-2 text-sm text-muted">{t.forecast.billFor(estimate.data.consumptionKwh)}</span>
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer text-accent underline">{t.forecast.howCalculated}</summary>
            <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1">
              {(Object.entries(estimate.data.breakdownEur) as [keyof PriceBreakdown, number][]).map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-muted">{t.onboarding.receipt[key]}</dt>
                  <dd className="text-right tabular-nums">{fmt.number(value, 2)} €</dd>
                </div>
              ))}
              <dt className="text-muted">{t.forecast.fixedNetwork}</dt>
              <dd className="text-right tabular-nums">{fmt.number(estimate.data.networkFixedExVatEur + estimate.data.networkFixedVatEur, 2)} €</dd>
            </dl>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted">
              {estimate.data.assumptions.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </details>
        </>
      ) : estimate.isError ? (
        <p className="text-sm text-muted">{t.state.unavailable}</p>
      ) : (
        <SkeletonLines count={2} />
      )}
    </section>
  );
}
