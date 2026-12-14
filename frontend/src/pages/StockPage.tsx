import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useCandles, useMarkets, useProfile, useSymbolNews } from '../api/queries';
import type { MarketRange, ProfileResponse, Quote } from '../api/types';
import { QueryView } from '../components/QueryView';
import { Skeleton, SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { useI18n } from '../i18n/I18nProvider';
import { formatPrice, LiveBadge, LivePrice, RangeButtons } from '../markets/LivePrice';
import { PriceAlert } from '../notifications/PriceAlert';
import { MARKETS_PATH, stockPath } from '../markets/paths';
import { StockChart, type ChartKind } from '../markets/StockChart';
import { StockSearch } from '../markets/StockSearch';
import { WhatIf } from '../markets/WhatIf';
import { ChangeCell } from '../panels/markets/ChangeCell';
import { NewsRow } from '../panels/news/NewsRow';
import { usePriceTicks } from '../stream/StreamProvider';

export default function StockPage() {
  const { symbol: raw = '' } = useParams();
  const symbol = raw.toUpperCase();
  const { t } = useI18n();
  const navigate = useNavigate();
  const profile = useProfile(symbol);
  const notFound = profile.error instanceof ApiError && profile.error.status === 404;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
        <Link to={MARKETS_PATH} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t.stocks.back}
        </Link>
        <StockSearch label={t.stocks.search} onPick={(instrument) => navigate(stockPath(instrument.symbol))} shortcut compact />
      </div>
      {notFound ? (
        <p className="py-10 text-muted">{t.stocks.notFound}</p>
      ) : (
        <StockBody key={symbol} symbol={symbol} profile={profile.data} />
      )}
    </>
  );
}

function StockBody({ symbol, profile }: { symbol: string; profile: ProfileResponse | undefined }) {
  const { t } = useI18n();
  const [range, setRange] = useState<MarketRange>('1M');
  const [kind, setKind] = useState<ChartKind>('candles');
  const candles = useCandles(symbol, range);
  const markets = useMarkets([symbol]);
  const quote = markets.data?.quotes.find((item) => item.symbol === symbol);
  const ticks = usePriceTicks([symbol]);
  const tick = ticks[symbol];
  const news = useSymbolNews(symbol);
  const intraday = range === '1D' || range === '5D';

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
      <div className="min-w-0 space-y-8">
        <Masthead symbol={symbol} name={profile?.name ?? quote?.name} exchange={profile?.exchange} quote={quote} tickPrice={tick?.price} live={tick?.live ?? false} />

        <section aria-labelledby="chart-heading">
          <h2 id="chart-heading" className="sr-only">
            {t.stocks.chartLabel(symbol)}
          </h2>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <RangeButtons value={range} onChange={setRange} />
            <div role="group" aria-label={t.stocks.chartType} className="flex gap-1">
              {(['candles', 'line'] as const).map((value) => (
                <button key={value} type="button" className="chip" aria-pressed={kind === value} onClick={() => setKind(value)}>
                  {value === 'candles' ? t.stocks.candles : t.stocks.line}
                </button>
              ))}
            </div>
          </div>
          <QueryView query={candles} skeleton={<Skeleton className="h-[330px] w-full sm:h-[410px]" />}>
            {(data) =>
              data.candles.length === 0 ? (
                <p className="py-16 text-center text-sm text-muted">{t.stocks.noCandles}</p>
              ) : (
                <>
                  <div className={candles.isPlaceholderData ? 'opacity-60 transition-opacity duration-base' : ''}>
                    <StockChart symbol={symbol} candles={data.candles} intraday={intraday} kind={kind} tick={tick} />
                  </div>
                  <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
                    <span>{t.stocks.provider(data.provider)}</span>
                    <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
                  </div>
                </>
              )
            }
          </QueryView>
        </section>

        <WhatIf symbol={symbol} />
      </div>

      <aside className="min-w-0 space-y-8">
        <Profile profile={profile} price={tick?.price ?? quote?.price} />
        <PriceAlert symbol={symbol} price={tick?.price ?? quote?.price} currency={quote?.currency} />
        <section aria-labelledby="related-heading">
          <h2 id="related-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
            {t.stocks.relatedNews}
          </h2>
          <QueryView query={news} skeleton={<SkeletonLines count={4} />}>
            {(data) =>
              data.items.length === 0 ? (
                <p className="py-3 text-sm text-muted">{t.stocks.noRelated}</p>
              ) : (
                <ul className="divide-y divide-rule">
                  {data.items.map((article) => (
                    <NewsRow key={article.id} article={article} />
                  ))}
                </ul>
              )
            }
          </QueryView>
        </section>
      </aside>
    </div>
  );
}

type MastheadProps = {
  symbol: string;
  name: string | undefined;
  exchange: string | undefined;
  quote: Quote | undefined;
  tickPrice: number | undefined;
  live: boolean;
};

function Masthead({ symbol, name, exchange, quote, tickPrice, live }: MastheadProps) {
  const price = tickPrice ?? quote?.price;
  // A tick moves the price; the day's change is recomputed against the same previous close.
  const previousClose = quote ? quote.price - quote.change : undefined;
  const changePct =
    tickPrice !== undefined && previousClose ? ((tickPrice - previousClose) / previousClose) * 100 : quote?.changePct;
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm text-muted">
          {symbol}
          {exchange && <> · {exchange}</>}
        </p>
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{name ?? symbol}</h1>
      </div>
      {price !== undefined && (
        <div className="text-right" aria-live="polite" aria-atomic="true">
          <p className="flex items-baseline justify-end gap-2">
            {live && <LiveBadge />}
            <LivePrice value={price} className="font-serif text-4xl font-semibold leading-none" />
            <span className="text-sm text-muted">{quote?.currency}</span>
          </p>
          {changePct !== undefined && (
            <p className="mt-1 text-sm">
              <ChangeCell value={changePct} />
            </p>
          )}
        </div>
      )}
    </header>
  );
}

function Profile({ profile, price }: { profile: ProfileResponse | undefined; price: number | undefined }) {
  const { t, fmt } = useI18n();
  if (!profile) {
    return (
      <div role="status" aria-busy="true">
        <SkeletonLines count={5} />
      </div>
    );
  }
  const rows: [string, string][] = [
    [t.stocks.exchange, profile.exchange],
    [t.stocks.sector, profile.sector ?? '–'],
    [t.stocks.marketCap, profile.marketCap === null ? '–' : `${fmt.compact(profile.marketCap)} ${profile.currency}`],
    [t.stocks.pe, profile.peRatio === null ? '–' : fmt.number(profile.peRatio, 1)],
    [t.stocks.dividendYield, profile.dividendYield === null ? '–' : `${fmt.number(profile.dividendYield * 100, 2)}%`],
  ];
  return (
    <section aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
        {t.stocks.profile}
      </h2>
      {profile.fiftyTwoWeekLow !== null && profile.fiftyTwoWeekHigh !== null && price !== undefined && (
        <Week52 low={profile.fiftyTwoWeekLow} high={profile.fiftyTwoWeekHigh} price={price} />
      )}
      <dl className="mt-3 divide-y divide-rule text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2">
        <StaleNote updatedAt={profile.updatedAt} stale={profile.stale} />
      </div>
    </section>
  );
}

function Week52({ low, high, price }: { low: number; high: number; price: number }) {
  const { t, fmt } = useI18n();
  const position = high > low ? Math.min(1, Math.max(0, (price - low) / (high - low))) : 0.5;
  return (
    <figure className="mt-3">
      <figcaption className="text-xs text-muted">{t.stocks.week52}</figcaption>
      <div
        role="img"
        aria-label={t.stocks.week52Label(formatPrice(fmt, low), formatPrice(fmt, high), formatPrice(fmt, price))}
        className="relative mt-2 h-2 bg-rule [container-type:inline-size]"
      >
        <span className="absolute inset-y-0 left-0 bg-muted/40" style={{ width: `${position * 100}%` }} />
        <span
          aria-hidden="true"
          className="now-marker absolute -top-1 left-0 h-4 w-0.5 bg-ink"
          style={{ transform: `translateX(calc(${position} * 100cqw - 1px))` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{formatPrice(fmt, low)}</span>
        <span>{formatPrice(fmt, high)}</span>
      </div>
    </figure>
  );
}
