import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/endpoints';
import type { Holding, Portfolio } from '../api/types';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { useI18n } from '../i18n/I18nProvider';
import { HoldingForm } from '../markets/HoldingForm';
import { stockPath } from '../markets/paths';

const PORTFOLIO_KEY = ['portfolio'] as const;

/** Gains green, losses red, zero neutral; the sign and arrow carry the meaning without colour. */
function Result({ eur, pct }: { eur: number | null; pct: number | null }) {
  const { fmt, t } = useI18n();
  if (eur === null) return <span className="text-muted">{t.portfolio.noQuote}</span>;
  const tone = eur > 0 ? 'text-cheap' : eur < 0 ? 'text-dear' : '';
  return (
    <span className={`whitespace-nowrap tabular-nums ${tone}`}>
      {eur !== 0 && <span aria-hidden="true" className="text-[0.7em]">{eur > 0 ? '▲ ' : '▼ '}</span>}
      {fmt.signed(eur, 2)} €{pct !== null && <span className="block font-sans text-xs sm:ml-1 sm:inline">{fmt.signed(pct, 1)} %</span>}
    </span>
  );
}

/**
 * `/portfell`: the reader's holdings at current prices. Every value is in euros at the latest ECB rate; buy prices
 * stay in the currency they were paid in. Holdings without a quote or rate are listed but left out of the totals,
 * and the page says so.
 */
export default function PortfolioPage() {
  const { t } = useI18n();
  const client = useQueryClient();
  const portfolio = useQuery({ queryKey: PORTFOLIO_KEY, queryFn: api.portfolio, staleTime: 5 * 60_000 });
  const [notice, setNotice] = useState('');
  const refresh = (message: string) => {
    setNotice(message);
    void client.invalidateQueries({ queryKey: PORTFOLIO_KEY });
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title={t.portfolio.title} lead={t.portfolio.lead} />
      <QueryView query={portfolio} skeleton={<SkeletonLines count={6} className="mt-6 h-6" />}>
        {(data) => <Holdings data={data} onChanged={refresh} />}
      </QueryView>
      <section aria-labelledby="add-holding" className="mt-10 border-t border-rule pt-4">
        <h2 id="add-holding" className="mb-3 font-serif text-xl font-semibold">
          {t.onboarding.markets.addHolding}
        </h2>
        <HoldingForm onSaved={(symbol) => refresh(t.onboarding.markets.added(symbol))} />
      </section>
      <p aria-live="polite" className="sr-only">
        {notice}
      </p>
    </div>
  );
}

function Holdings({ data, onChanged }: { data: Portfolio; onChanged: (message: string) => void }) {
  const { t, fmt } = useI18n();
  if (data.holdings.length === 0) return <p className="py-8 text-muted">{t.portfolio.empty}</p>;
  return (
    <>
      <dl className="grid grid-cols-1 divide-y divide-rule border-b border-rule sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="py-3 sm:py-4 sm:pr-6">
          <dt className="text-sm text-muted">{t.portfolio.value}</dt>
          <dd className="font-serif text-2xl tabular-nums sm:text-3xl">{fmt.number(data.totalValueEur, 2)} €</dd>
        </div>
        <div className="py-3 sm:py-4 sm:px-6">
          <dt className="text-sm text-muted">{t.portfolio.cost}</dt>
          <dd className="font-serif text-2xl tabular-nums sm:text-3xl">{fmt.number(data.totalCostEur, 2)} €</dd>
        </div>
        <div className="py-3 sm:py-4 sm:pl-6">
          <dt className="text-sm text-muted">{t.portfolio.result}</dt>
          <dd className="font-serif text-2xl sm:text-3xl">
            <Result eur={data.profitLossEur} pct={data.profitLossPct} />
          </dd>
        </div>
      </dl>
      {data.partial && <p className="mt-3 text-sm text-muted">{t.portfolio.partial}</p>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{t.portfolio.title}</caption>
          <thead>
            <tr className="border-b border-rule text-left text-xs text-muted">
              <th scope="col" className="py-2 pr-3 font-medium">
                {t.markets.symbol}
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                {t.onboarding.markets.quantity}
              </th>
              <th scope="col" className="hidden py-2 pr-3 text-right font-medium sm:table-cell">
                {t.onboarding.markets.price}
              </th>
              <th scope="col" className="hidden py-2 pr-3 text-right font-medium sm:table-cell">
                {t.portfolio.priceNow}
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                {t.portfolio.valueEur}
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                {t.portfolio.result}
              </th>
              <th scope="col" className="hidden py-2 pr-3 text-right font-medium md:table-cell">
                {t.portfolio.share}
              </th>
              <th scope="col" className="py-2">
                <span className="sr-only">{t.portfolio.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {data.holdings.map((holding) => (
              <HoldingRow key={holding.id} holding={holding} onChanged={onChanged} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4">
        <StaleNote updatedAt={data.updatedAt} stale={data.stale} />
      </div>
    </>
  );
}

function HoldingRow({ holding, onChanged }: { holding: Holding; onChanged: (message: string) => void }) {
  const { t, fmt } = useI18n();
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view');
  const [failed, setFailed] = useState(false);
  const remove = async () => {
    setFailed(false);
    try {
      await api.deleteHolding(holding.id);
      onChanged(t.portfolio.deleted(holding.symbol));
    } catch {
      setFailed(true);
    }
  };

  if (mode === 'edit') {
    return (
      <tr>
        <td colSpan={8} className="py-4">
          <p className="mb-2 font-medium">{t.portfolio.editing(holding.symbol)}</p>
          <HoldingForm
            holding={holding}
            onCancel={() => setMode('view')}
            onSaved={(symbol) => {
              setMode('view');
              onChanged(t.portfolio.saved(symbol));
            }}
          />
        </td>
      </tr>
    );
  }

  return (
    <tr className="align-middle">
      <th scope="row" className="py-2 pr-3 text-left font-medium">
        <Link to={stockPath(holding.symbol)} className="hover:underline">
          {holding.symbol}
        </Link>
        <span className="block whitespace-nowrap text-xs font-normal text-muted">{fmt.fullDate(holding.boughtAt.slice(0, 10))}</span>
      </th>
      <td className="py-2 pr-3 text-right tabular-nums">{fmt.number(holding.quantity, 0, 4)}</td>
      <td className="hidden py-2 pr-3 text-right tabular-nums sm:table-cell">
        {fmt.number(holding.buyPrice, 2, 4)} {holding.currency}
      </td>
      <td className="hidden py-2 pr-3 text-right tabular-nums sm:table-cell">
        {holding.currentPrice === null ? (
          <span className="text-muted">{t.portfolio.noQuote}</span>
        ) : (
          `${fmt.number(holding.currentPrice, 2, 4)} ${holding.currency}`
        )}
      </td>
      <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">
        {holding.currentValueEur === null ? <span className="text-muted">–</span> : `${fmt.number(holding.currentValueEur, 2)} €`}
      </td>
      <td className="py-2 pr-3 text-right">
        <Result eur={holding.profitLossEur} pct={holding.profitLossPct} />
      </td>
      <td className="hidden py-2 pr-3 text-right tabular-nums md:table-cell">
        {holding.allocationPct === null ? '–' : `${fmt.number(holding.allocationPct, 1)} %`}
      </td>
      <td className="whitespace-nowrap py-1 text-right">
        {mode === 'confirm' ? (
          <span className="inline-flex flex-wrap items-center justify-end gap-2">
            <span>{t.portfolio.confirmDelete(holding.symbol)}</span>
            <button type="button" className="button-quiet h-11 text-dear" onClick={() => void remove()}>
              {t.portfolio.delete}
            </button>
            <button type="button" className="button-quiet h-11" onClick={() => setMode('view')}>
              {t.portfolio.cancel}
            </button>
            {failed && (
              <span role="alert" className="text-dear">
                {t.portfolio.deleteFailed}
              </span>
            )}
          </span>
        ) : (
          <span className="inline-flex flex-col sm:flex-row">
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center text-muted hover:text-ink"
              aria-label={t.portfolio.edit(holding.symbol)}
              onClick={() => setMode('edit')}
            >
              <Pencil aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center text-muted hover:text-dear"
              aria-label={t.portfolio.deleteLabel(holding.symbol)}
              onClick={() => setMode('confirm')}
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </button>
          </span>
        )}
      </td>
    </tr>
  );
}
