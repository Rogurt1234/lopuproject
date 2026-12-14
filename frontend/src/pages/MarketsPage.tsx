import { useNavigate } from 'react-router-dom';
import { MARKET_INDICES } from '../api/types';
import { PageHeader } from '../components/PageHeader';
import { useI18n } from '../i18n/I18nProvider';
import { HeatLegend, IndexHeatmap } from '../markets/IndexHeatmap';
import { stockPath } from '../markets/paths';
import { StockSearch } from '../markets/StockSearch';
import { CurrencyPanel } from '../panels/currency/CurrencyPanel';
import { WatchlistTable } from '../panels/markets/MarketsPanel';
import { usePrefs } from '../prefs/PrefsProvider';

/** The markets detail: the three index maps side by side, the reader's watchlist and the currency rates. */
export default function MarketsPage() {
  const { t } = useI18n();
  const { prefs } = usePrefs();
  const navigate = useNavigate();
  const watchlist = prefs?.watchlist ?? [];

  return (
    <>
      <PageHeader title={t.stocks.title} lead={t.stocks.lead}>
        <StockSearch label={t.stocks.search} onPick={(instrument) => navigate(stockPath(instrument.symbol))} shortcut />
      </PageHeader>

      <section aria-labelledby="index-maps-heading" className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="index-maps-heading" className="font-serif text-xl font-semibold">
            {t.stocks.heatmap}
          </h2>
          <HeatLegend />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {MARKET_INDICES.map((index) => (
            <IndexHeatmap key={index} index={index} className="h-[22rem]" />
          ))}
        </div>
      </section>

      <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="watchlist-heading" className="min-w-0">
          <h2 id="watchlist-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
            {t.stocks.watchlist}
          </h2>
          {prefs && watchlist.length > 0 ? <WatchlistTable symbols={watchlist} /> : <p className="py-3 text-sm text-muted">{t.markets.empty}</p>}
        </section>
        <div className="min-w-0">
          <CurrencyPanel />
        </div>
      </div>
    </>
  );
}
