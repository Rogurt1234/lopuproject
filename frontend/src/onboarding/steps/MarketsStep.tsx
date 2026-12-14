import { X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/endpoints';
import { useCatalog } from '../../api/queries';
import { useAuth } from '../../auth/AuthProvider';
import { SkeletonLines } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { HoldingForm } from '../../markets/HoldingForm';
import { StockSearch } from '../../markets/StockSearch';
import { MAX_WATCHLIST } from '../../prefs/PrefsProvider';
import { Group, Tile } from '../fields';
import { usePreferencesEditor } from '../PreferencesEditor';
import { localise } from '../../i18n/localise';

export function MarketsStep() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { sections, change } = usePreferencesEditor();
  const catalog = useCatalog('markets', api.marketPresets);
  if (!sections) return null;
  if (catalog.isPending) return <SkeletonLines count={6} />;

  const markets = sections.markets;
  const presets = catalog.data?.presets ?? [];

  const togglePreset = (presetId: string, on: boolean) => {
    const preset = presets.find((item) => item.id === presetId);
    if (!preset) return;
    const chosen = on ? [...markets.presets, presetId] : markets.presets.filter((id) => id !== presetId);
    let watchlist: string[];
    if (on) {
      watchlist = [...markets.watchlist, ...preset.symbols.filter((symbol) => !markets.watchlist.includes(symbol))];
    } else {
      // Drop the set's symbols unless another chosen set still includes them.
      const kept = new Set(presets.filter((item) => chosen.includes(item.id)).flatMap((item) => item.symbols));
      watchlist = markets.watchlist.filter((symbol) => !preset.symbols.includes(symbol) || kept.has(symbol));
    }
    change('markets', { presets: chosen, watchlist: watchlist.slice(0, MAX_WATCHLIST) });
  };

  return (
    <div className="space-y-6">
      <Group title={t.onboarding.markets.presets}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {presets.map((preset) => (
            <li key={preset.id}>
              <Tile
                checked={markets.presets.includes(preset.id)}
                onChange={(on) => togglePreset(preset.id, on)}
                title={localise(preset, 'name', lang)}
              >
                <span className="text-xs text-muted">{preset.symbols.join(', ')}</span>
              </Tile>
            </li>
          ))}
        </ul>
      </Group>

      <Group title={t.onboarding.markets.selected(markets.watchlist.length)}>
        <StockSearch
          label={t.onboarding.markets.add}
          exclude={markets.watchlist}
          onPick={(instrument) =>
            markets.watchlist.length < MAX_WATCHLIST &&
            change('markets', { watchlist: [...markets.watchlist, instrument.symbol] })
          }
        />
        {markets.watchlist.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t.onboarding.markets.empty}</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {markets.watchlist.map((symbol) => (
              <li key={symbol} className="flex h-8 items-center gap-1 border border-rule pl-2.5 text-sm font-medium">
                {symbol}
                <button
                  type="button"
                  className="inline-flex size-7 items-center justify-center text-muted hover:text-dear"
                  aria-label={t.onboarding.markets.remove(symbol)}
                  onClick={() => change('markets', { watchlist: markets.watchlist.filter((item) => item !== symbol) })}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Group>

      <details className="border-t border-rule pt-4">
        <summary className="cursor-pointer font-medium">{t.onboarding.markets.investTitle}</summary>
        <p className="mt-1 text-sm text-muted">{t.onboarding.markets.investHint}</p>
        {user ? <AddedHoldings /> : <p className="mt-2 text-sm text-muted">{t.onboarding.markets.investNeedsAccount}</p>}
      </details>
    </div>
  );
}

/** Adds holdings one by one and lists what was added; the dashboard values them with ECB rates. */
function AddedHoldings() {
  const { t } = useI18n();
  const [added, setAdded] = useState<string[]>([]);
  return (
    <div className="mt-3">
      <HoldingForm onSaved={(symbol) => setAdded((current) => [...current, symbol])} />
      <p aria-live="polite" className="mt-2 text-sm">
        {added.map((symbol) => t.onboarding.markets.added(symbol)).join(' · ')}
      </p>
    </div>
  );
}
