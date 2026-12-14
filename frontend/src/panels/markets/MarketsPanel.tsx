import { Link } from 'react-router-dom';
import { useMarkets } from '../../api/queries';
import type { Quote } from '../../api/types';
import { PanelFrame } from '../../components/PanelFrame';
import { QueryView } from '../../components/QueryView';
import { Skeleton } from '../../components/Skeleton';
import { StaleNote } from '../../components/StaleNote';
import { useI18n } from '../../i18n/I18nProvider';
import { LiveBadge, LivePrice } from '../../markets/LivePrice';
import { MARKETS_PATH, stockPath } from '../../markets/paths';
import { usePriceTicks } from '../../stream/StreamProvider';
import { ChangeCell } from './ChangeCell';
import { Sparkline } from './Sparkline';
import { useListMotion } from '../../motion/useListMotion';

/** Rows the dashboard panel shows; the full list lives on /turud. */
const PANEL_ROWS = 8;
/** The stream carries at most 20 symbols per connection. */
const LIVE_SYMBOLS = 20;

export function MarketsPanel({ watchlist }: { watchlist: string[] }) {
  const { t } = useI18n();
  if (watchlist.length === 0) {
    return (
      <PanelFrame id="markets" title={t.panels.markets} more={MARKETS_PATH}>
        <p className="text-sm text-muted">
          <Link to="/seaded" className="underline hover:text-ink">
            {t.markets.empty}
          </Link>
        </p>
      </PanelFrame>
    );
  }
  return (
    <PanelFrame id="markets" title={t.panels.markets} more={MARKETS_PATH}>
      <WatchlistTable symbols={watchlist.slice(0, PANEL_ROWS)} />
      {watchlist.length > PANEL_ROWS && (
        <p className="mt-2 text-sm">
          <Link to={MARKETS_PATH} className="text-accent hover:underline">
            {t.stocks.allMarkets} ({watchlist.length})
          </Link>
        </p>
      )}
    </PanelFrame>
  );
}

export function WatchlistTable({ symbols }: { symbols: string[] }) {
  const { t } = useI18n();
  const markets = useMarkets(symbols);
  const ticks = usePriceTicks(symbols.slice(0, LIVE_SYMBOLS));
  const rows = useListMotion<HTMLTableSectionElement>();

  return (
    <QueryView query={markets} skeleton={<MarketsSkeleton rows={Math.min(symbols.length, PANEL_ROWS)} />}>
      {(data) => {
        const shown = new Set(data.quotes.map((quote) => quote.symbol));
        const missing = symbols.filter((symbol) => !shown.has(symbol));
        return (
          <>
            <table className="w-full text-sm">
              <thead className="sr-only">
                <tr>
                  <th scope="col">{t.markets.symbol}</th>
                  <th scope="col">{t.markets.price}</th>
                  <th scope="col">{t.markets.change}</th>
                  <th scope="col" className="hidden [@media(min-width:360px)]:table-cell">{t.markets.trend}</th>
                </tr>
              </thead>
              <tbody ref={rows} className="divide-y divide-rule">
                {data.quotes.map((quote) => (
                  <QuoteRow key={quote.symbol} quote={quote} tickPrice={ticks[quote.symbol]?.price} live={ticks[quote.symbol]?.live ?? false} />
                ))}
              </tbody>
            </table>
            {missing.length > 0 && <p className="mt-2 text-xs text-muted">{t.markets.missing(missing.join(', '))}</p>}
            <div className="mt-3">
              <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
            </div>
          </>
        );
      }}
    </QueryView>
  );
}

function QuoteRow({ quote, tickPrice, live }: { quote: Quote; tickPrice: number | undefined; live: boolean }) {
  const { t } = useI18n();
  const price = tickPrice ?? quote.price;
  const previousClose = quote.price - quote.change;
  const changePct = tickPrice !== undefined && previousClose ? ((tickPrice - previousClose) / previousClose) * 100 : quote.changePct;
  return (
    <tr className="group">
      <th scope="row" className="py-2 pr-3 text-left font-normal">
        <Link to={stockPath(quote.symbol)} className="block group-hover:underline">
          <span className="flex items-center gap-2 font-medium">
            {quote.symbol}
            {live && <LiveBadge />}
          </span>
          <span className="block max-w-[7rem] truncate text-xs text-muted sm:max-w-[11rem]">{quote.name}</span>
        </Link>
      </th>
      <td className="whitespace-nowrap py-2 pr-3 text-right">
        <LivePrice value={price} className="px-0.5" />
        <span className="ml-1 text-xs text-muted">{quote.currency}</span>
      </td>
      <td className="py-2 pr-3 text-right">
        <ChangeCell value={changePct} />
      </td>
      <td className="hidden w-16 py-2 text-muted [@media(min-width:360px)]:table-cell">
        <Sparkline values={quote.sparkline} label={t.markets.trendLabel(quote.symbol)} />
      </td>
    </tr>
  );
}

function MarketsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="divide-y divide-rule">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 py-2.5">
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-4 w-14" />
          <Skeleton className="h-4 w-14" />
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </div>
  );
}
