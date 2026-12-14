import { useId, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useCandles, useWhatIf } from '../api/queries';
import type { MarketRange } from '../api/types';
import { ErrorNote } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { tallinnDateKey } from '../i18n/format';
import { formatPrice } from './LivePrice';
import { DateField } from '../components/DateField';

function yearsAgo(years: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return tallinnDateKey(date);
}

/** The shortest chart range that still reaches back to the purchase date. */
function rangeFor(date: string): MarketRange {
  const days = (Date.now() - new Date(`${date}T12:00:00Z`).getTime()) / 86_400_000;
  if (days <= 28) return '1M';
  if (days <= 180) return '6M';
  if (days <= 365) return '1Y';
  return '5Y';
}

export function WhatIf({ symbol }: { symbol: string }) {
  const { t, fmt } = useI18n();
  const id = useId();
  const today = tallinnDateKey();
  const [amount, setAmount] = useState('1000');
  const [date, setDate] = useState(() => yearsAgo(1));
  const [params, setParams] = useState<{ symbol: string; amount: number; date: string } | null>(null);
  const [invalid, setInvalid] = useState(false);
  const result = useWhatIf(params && params.symbol === symbol ? params : null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(amount.replace(',', '.'));
    const ok = Number.isFinite(value) && value > 0 && value <= 1e9 && date >= '1970-01-01' && date <= today;
    setInvalid(!ok);
    if (ok) setParams({ symbol, amount: value, date });
  };

  const euros = (value: number) => `${fmt.number(value, 2)} €`;
  const errorCode = result.error instanceof ApiError ? result.error.code : null;
  // 400 (invalid input) and 422 (no history or FX for that date) are answers, not outages.
  const clientError = result.error instanceof ApiError && result.error.status >= 400 && result.error.status < 500;

  return (
    <section aria-labelledby={`${id}-heading`} className="min-w-0">
      <h2 id={`${id}-heading`} className="border-b border-rule pb-2 font-serif text-xl font-semibold">
        {t.stocks.whatIf}
      </h2>
      <p className="mt-2 font-serif text-lg italic text-muted">{t.stocks.whatIfLead(symbol)}</p>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3" noValidate>
        <label className="flex flex-col gap-1 text-sm">
          {t.stocks.amount}
          <input
            className="field w-36"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-invalid={invalid || undefined}
          />
        </label>
        <DateField label={t.stocks.date} value={date} onChange={setDate} min="1970-01-01" max={today} invalid={invalid} />
        <button type="submit" className="button">
          {t.stocks.calculate}
        </button>
      </form>
      {invalid && <p className="mt-2 text-sm text-dear">{t.stocks.invalidInput}</p>}

      <div className="mt-4" aria-live="polite">
        {result.isFetching && !result.data && <SkeletonLines count={3} />}
        {result.isError &&
          (clientError ? (
            <p className="text-sm text-muted">
              {errorCode === 'FX_UNAVAILABLE'
                ? t.stocks.fxUnavailable
                : errorCode === 'HISTORY_UNAVAILABLE'
                  ? t.stocks.historyUnavailable
                  : t.stocks.invalidInput}
            </p>
          ) : (
            <ErrorNote error={result.error} onRetry={() => result.refetch()} />
          ))}
        {result.data && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
            <dl className="space-y-2">
              <div>
                <dt className="text-xs text-muted">{t.stocks.whatIfValue}</dt>
                <dd className="font-serif text-4xl font-semibold leading-none">{euros(result.data.finalValueEur)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t.stocks.whatIfGain}</dt>
                <dd className={result.data.gainEur >= 0 ? 'text-cheap' : 'text-dear'}>
                  <span aria-hidden="true">{result.data.gainEur >= 0 ? '▲ ' : '▼ '}</span>
                  {fmt.signed(result.data.gainEur, 2)} € ({fmt.signed(result.data.returnPct, 1)}%)
                </dd>
              </div>
              <dd className="text-xs text-muted">
                {t.stocks.whatIfShares(
                  fmt.number(result.data.shares, 2, 4),
                  `${formatPrice(fmt, result.data.purchasePrice)} ${result.data.currency}`,
                  fmt.fullDate(result.data.purchaseDate),
                )}
              </dd>
              <dd className="text-xs text-muted">
                {result.data.dividendsIncluded && result.data.dividendsEur !== null
                  ? t.stocks.whatIfDividends(euros(result.data.dividendsEur))
                  : t.stocks.whatIfNoDividends}
              </dd>
            </dl>
            <GrowthChart symbol={symbol} from={result.data.purchaseDate} amount={result.data.amountEur} />
          </div>
        )}
        {result.data && <p className="mt-3 text-xs text-muted">{t.stocks.whatIfNote}</p>}
      </div>
    </section>
  );
}

const W = 320;
const H = 96;

/** Price change since purchase from real candles, scaled to the amount (listing-currency basis). */
function GrowthChart({ symbol, from, amount }: { symbol: string; from: string; amount: number }) {
  const { t, fmt } = useI18n();
  const candles = useCandles(symbol, rangeFor(from));
  const points = (candles.data?.candles ?? []).filter((candle) => candle.time.slice(0, 10) >= from);
  const first = points[0];
  if (!first || points.length < 2) return null;
  const values = points.map((candle) => (candle.close / first.close) * amount);
  const min = Math.min(...values, amount);
  const max = Math.max(...values, amount);
  const span = max - min || 1;
  const x = (index: number) => (index / (values.length - 1)) * W;
  const y = (value: number) => H - 4 - ((value - min) / span) * (H - 8);
  const line = values.map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const end = values[values.length - 1] ?? amount;
  return (
    <figure className="min-w-0">
      <figcaption className="text-xs text-muted">{t.stocks.whatIfGrowth}</figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${t.stocks.whatIfGrowth}: ${fmt.number(amount, 0)} → ${fmt.number(end, 0)}`}
        className="mt-1 h-24 w-full"
      >
        <line x1={0} x2={W} y1={y(amount)} y2={y(amount)} className="stroke-rule" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <polyline
          points={line}
          fill="none"
          className={end >= amount ? 'stroke-cheap' : 'stroke-dear'}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="flex justify-between text-[11px] text-muted">
        <span>{fmt.fullDate(from)}</span>
        <span>{fmt.fullDate(points[points.length - 1]?.time.slice(0, 10) ?? from)}</span>
      </div>
    </figure>
  );
}
