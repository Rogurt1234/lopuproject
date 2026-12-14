import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useElectricity, useElectricityWindow } from '../api/queries';
import type { Day, ElectricityResponse, PriceWindow } from '../api/types';
import { PriceModeToggle } from '../panels/electricity/CurrentPrice';
import { PageHeader } from '../components/PageHeader';
import { ErrorNote, QueryView } from '../components/QueryView';
import { StaleNote } from '../components/StaleNote';
import { useI18n } from '../i18n/I18nProvider';
import { levelClass, priceLevels, slotCents, usePriceMode, type PriceMode } from '../lib/electricity';
import { CheapestWindowCallout } from '../panels/electricity/CheapestWindowCallout';
import { CurrentPrice } from '../panels/electricity/CurrentPrice';
import { DayToggle } from '../panels/electricity/DayToggle';
import { ElectricityChart } from '../panels/electricity/LazyElectricityChart';
import { ElectricitySkeleton } from '../panels/electricity/ElectricityPanel';
import { BestDays, ForecastChart, MonthlyBill } from '../panels/electricity/ElectricityExtras';

const MIN_HOURS = 1;
const MAX_HOURS = 12;

export function ElectricityPage() {
  const { t } = useI18n();
  const [day, setDay] = useState<Day>('today');
  const [hours, setHours] = useState(3);
  const electricity = useElectricity(day);
  const hasPrices = (electricity.data?.prices.length ?? 0) > 0;
  const finder = useElectricityWindow(hours, day, hasPrices);
  const noWindow = finder.error instanceof ApiError && finder.error.status === 404;
  const chosen = finder.data && !finder.isError ? finder.data : null;
  const dayLabel = day === 'today' ? t.electricity.today : t.electricity.tomorrow;
  const [mode, setMode] = usePriceMode();

  return (
    <div>
      <PageHeader title={t.electricity.pageTitle} lead={t.electricity.pageLead}>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/automaatika" className="mr-2 text-sm text-accent underline-offset-2 hover:underline">
            {t.automation.link}
          </Link>
          <PriceModeToggle mode={mode} onChange={setMode} />
          <DayToggle day={day} onChange={setDay} />
        </div>
      </PageHeader>
      <div className="py-6">
        <QueryView query={electricity} skeleton={<ElectricitySkeleton />}>
          {(data) =>
            data.prices.length === 0 ? (
              <p className="text-muted">{t.electricity.noPrices}</p>
            ) : (
              <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="space-y-6">
                  <CurrentPrice data={data} mode={mode} />
                  <ElectricityChart
                    prices={data.prices}
                    currentFrom={data.current?.from ?? null}
                    highlight={chosen}
                    mode={mode}
                    morph
                    label={t.electricity.chartLabel(dayLabel)}
                    height={300}
                  />
                  <section aria-labelledby="finder-heading" className="space-y-3 border-t border-rule pt-5">
                    <h2 id="finder-heading" className="font-serif text-xl font-semibold">
                      {t.electricity.finderTitle}
                    </h2>
                    <p className="text-sm text-muted">{t.electricity.finderHint}</p>
                    <HoursStepper hours={hours} onChange={setHours} />
                    <div aria-live="polite" className="min-h-[3.25rem]">
                      {noWindow ? (
                        <p className="text-sm">{t.electricity.noWindow}</p>
                      ) : finder.isError ? (
                        <ErrorNote error={finder.error} onRetry={() => finder.refetch()} />
                      ) : (
                        chosen && <CheapestWindowCallout window={chosen} hours={hours} day={day} mode={mode} />
                      )}
                    </div>
                  </section>
                  <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
                  <ForecastChart />
                  <BestDays />
                  <MonthlyBill consumptionKwh={data.energySettings?.monthlyConsumptionKwh ?? null} />
                </div>
                <HourTable data={data} highlight={chosen} mode={mode} />
              </div>
            )
          }
        </QueryView>
      </div>
    </div>
  );
}

function HoursStepper({ hours, onChange }: { hours: number; onChange: (hours: number) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3">
      <label htmlFor="window-hours" className="text-[15px]">
        {t.electricity.finderLabel}
      </label>
      <div className="flex items-center">
        <button
          type="button"
          className="button-quiet h-10 w-10 px-0"
          aria-label={t.electricity.fewer}
          disabled={hours <= MIN_HOURS}
          onClick={() => onChange(hours - 1)}
        >
          <Minus aria-hidden="true" className="size-4" />
        </button>
        <input
          id="window-hours"
          type="number"
          inputMode="numeric"
          min={MIN_HOURS}
          max={MAX_HOURS}
          value={hours}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= MIN_HOURS && value <= MAX_HOURS) onChange(value);
          }}
          className="-mx-px h-10 w-14 border border-rule bg-paper text-center text-lg [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          className="button-quiet h-10 w-10 px-0"
          aria-label={t.electricity.more}
          disabled={hours >= MAX_HOURS}
          onClick={() => onChange(hours + 1)}
        >
          <Plus aria-hidden="true" className="size-4" />
        </button>
      </div>
      <span className="text-[15px]">{t.electricity.hoursUnit(hours)}</span>
    </div>
  );
}

function HourTable({ data, highlight, mode }: { data: ElectricityResponse; highlight: PriceWindow | null; mode: PriceMode }) {
  const { t, fmt } = useI18n();
  // Server-side, duration-weighted hourly averages (complete local hours only, DST-aware).
  const rows = data.hourlyAverage;
  const level = priceLevels(rows, mode);
  const now = Date.now();

  return (
    <section aria-labelledby="hours-heading">
      <h2 id="hours-heading" className="mb-2 font-serif text-xl font-semibold">
        {t.electricity.tableTitle}
      </h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-rule text-xs text-muted">
            <th scope="col" className="py-1.5 text-left font-normal">
              {t.electricity.colTime}
            </th>
            {(['final', 'spot'] as const).map((column) => (
              <th key={column} scope="col" className={`py-1.5 pr-2 text-right font-normal ${column === mode ? 'text-ink' : ''}`}>
                {column === 'final' ? t.electricity.finalLabel : t.electricity.spotLabel}, {t.electricity.unit}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((row) => {
            const isNow = new Date(row.from).getTime() <= now && now < new Date(row.to).getTime();
            const inWindow = highlight !== null && row.from >= highlight.from && row.to <= highlight.to;
            return (
              <tr
                key={row.from}
                aria-current={isNow ? 'time' : undefined}
                className={inWindow ? 'bg-accent/10' : isNow ? 'bg-sunken' : ''}
              >
                <th scope="row" className={`py-1.5 pl-2 text-left ${isNow ? 'font-semibold' : 'font-normal'}`}>
                  {fmt.time(row.from)}–{fmt.time(row.to)}
                  {isNow && <span className="ml-2 text-xs font-normal text-muted">{t.electricity.nowMarker}</span>}
                </th>
                {(['final', 'spot'] as const).map((column) => (
                  <td
                    key={column}
                    className={`py-1.5 pr-2 text-right tabular-nums ${column === mode ? `font-medium ${levelClass[level(row)]}` : 'text-muted'}`}
                  >
                    {fmt.number(slotCents(row, column), 2)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
