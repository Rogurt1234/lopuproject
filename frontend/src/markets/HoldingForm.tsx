import { useId, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { HOLDING_CURRENCIES, isHoldingCurrency, type Holding, type HoldingInput } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { tallinnDateKey } from '../i18n/format';

/** Digits with an optional comma or point: Estonian readers type 2,10, others 2.10. */
const DECIMAL = '[0-9]+([.,][0-9]+)?';
const decimal =(value: FormDataEntryValue | null) => Number(String(value ?? '').replace(',', '.'));

/**
 * One holding: symbol, quantity, purchase price in the currency it was bought in, and the purchase date.
 * Without `holding` it adds (`POST /me/portfolio`); with one it saves the changes (`PUT /me/portfolio/:id`).
 * The buy price is always sent with its currency, as the contract requires.
 */
export function HoldingForm({
  holding,
  onSaved,
  onCancel,
}: {
  holding?: Holding;
  onSaved: (symbol: string) => void;
  onCancel?: () => void;
}) {
  const { t, lang } = useI18n();
  const localDecimal = (value: number) => (lang === 'en' ? String(value) : String(value).replace('.', ','));
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const labels = t.onboarding.markets;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const currency = String(data.get('currency') ?? 'EUR');
    if (!isHoldingCurrency(currency)) return;
    const body: HoldingInput = {
      symbol: String(data.get('symbol') ?? '').trim().toUpperCase(),
      quantity: decimal(data.get('quantity')),
      buyPrice: decimal(data.get('price')),
      currency,
      boughtAt: String(data.get('date') ?? ''),
    };
    setBusy(true);
    setError(null);
    try {
      if (holding) await api.updateHolding(holding.id, body);
      else await api.addHolding(body);
      if (!holding) form.reset();
      onSaved(body.symbol);
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : null;
      setError(
        code === 'INVALID_INSTRUMENT'
          ? t.portfolio.unknownSymbol
          : caught instanceof ApiError && caught.status === 404
            ? t.portfolio.gone
            : labels.addFailed,
      );
    } finally {
      setBusy(false);
    }
  };

  const field = (name: string, label: string, props: Record<string, string | number>) => (
    <div>
      <label htmlFor={`${id}-${name}`} className="mb-1 block text-sm">
        {label}
      </label>
      <input id={`${id}-${name}`} name={name} required className="field" {...props} />
    </div>
  );

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-5 sm:items-end">
      {field('symbol', labels.symbol, {
        autoComplete: 'off',
        maxLength: 12,
        defaultValue: holding?.symbol ?? '',
        autoCapitalize: 'characters',
      })}
      {field('quantity', labels.quantity, {
        pattern: DECIMAL,
        inputMode: 'decimal',
        autoComplete: 'off',
        defaultValue: holding ? localDecimal(holding.quantity) : '',
      })}
      {field('price', labels.price, {
        pattern: DECIMAL,
        inputMode: 'decimal',
        autoComplete: 'off',
        defaultValue: holding ? localDecimal(holding.buyPrice) : '',
      })}
      <div>
        <label htmlFor={`${id}-currency`} className="mb-1 block text-sm">
          {labels.currency}
        </label>
        <select id={`${id}-currency`} name="currency" defaultValue={holding?.currency ?? 'EUR'} className="field">
          {HOLDING_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </div>
      {field('date', labels.date, { type: 'date', max: tallinnDateKey(), defaultValue: holding?.boughtAt.slice(0, 10) ?? '' })}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-5">
        <button type="submit" className="button" disabled={busy}>
          {holding ? t.portfolio.save : labels.addHolding}
        </button>
        {onCancel && (
          <button type="button" className="button-quiet h-11" onClick={onCancel}>
            {t.portfolio.cancel}
          </button>
        )}
        <p role="alert" className="text-sm text-dear">
          {error}
        </p>
      </div>
    </form>
  );
}
