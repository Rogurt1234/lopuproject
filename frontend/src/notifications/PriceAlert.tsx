import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { ALERT_RULES_KEY, MarketFields, useDescribeRule } from './AlertRules';
import { readRule } from './ruleParams';

/**
 * "Teata, kui hind…" on a stock page: lists the reader's rules for this symbol and adds one, prefilled with the
 * current price. Thresholds are in the listing currency, as the contract says.
 */
export function PriceAlert({ symbol, price, currency }: { symbol: string; price: number | undefined; currency: string | undefined }) {
  const { t } = useI18n();
  const id = useId();
  const { user } = useAuth();
  const client = useQueryClient();
  const describe = useDescribeRule();
  const rules = useQuery({ queryKey: ALERT_RULES_KEY, queryFn: api.alertRules, staleTime: 60_000, enabled: Boolean(user) });
  const [done, setDone] = useState(false);
  const add = useMutation({
    mutationFn: api.addAlertRule,
    onSuccess: () => {
      setDone(true);
      void client.invalidateQueries({ queryKey: ALERT_RULES_KEY });
    },
  });
  const r = t.alertRules;
  // The first price seen, to two decimals; later ticks do not overwrite what the reader is typing.
  const [start, setStart] = useState<number | undefined>(undefined);
  if (start === undefined && price !== undefined) setStart(Math.round(price * 100) / 100);

  const mine = (rules.data?.rules ?? []).filter((rule) => {
    const shape = readRule(rule);
    return shape.kind === 'market' && shape.symbol === symbol;
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setDone(false);
    add.mutate({
      type: 'price',
      params: {
        kind: 'market',
        symbol,
        direction: data.get('direction') === 'below' ? 'below' : 'above',
        threshold: Number(String(data.get('threshold') ?? '').replace(',', '.')),
      },
    });
  };

  return (
    <section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="border-b border-rule pb-2 font-serif text-xl font-semibold">
        {r.priceTitle}
      </h2>
      {!user ? (
        <p className="py-3 text-sm text-muted">
          <Link to="/login" className="underline">
            {t.header.login}
          </Link>{' '}
          {r.priceSignIn}
        </p>
      ) : (
        <>
          {mine.length > 0 && (
            <ul className="divide-y divide-rule text-sm">
              {mine.map((rule) => (
                <li key={rule.id} className={`py-2 ${rule.enabled ? '' : 'text-muted'}`}>
                  {describe(readRule(rule), rule.type)}
                </li>
              ))}
            </ul>
          )}
          {/* Keyed so the threshold is prefilled once the quote arrives. */}
          <form key={start === undefined ? 'empty' : 'priced'} onSubmit={submit} className="mt-3 grid grid-cols-2 gap-3">
            <MarketFields id={id} symbol={symbol} price={start} />
            <div className="col-span-2 flex flex-wrap items-center gap-3">
              <button type="submit" className="button" disabled={add.isPending}>
                {r.save}
              </button>
              {currency && <span className="text-xs text-muted">{r.inCurrency(currency)}</span>}
            </div>
            <p aria-live="polite" className="col-span-2 text-sm">
              {add.isError ? <span className="text-dear">{r.failed}</span> : done ? r.priceAdded : null}{' '}
              {(done || mine.length > 0) && (
                <Link to="/teavitused" className="underline">
                  {r.manage}
                </Link>
              )}
            </p>
          </form>
        </>
      )}
    </section>
  );
}
