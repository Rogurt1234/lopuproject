import { Link } from 'react-router-dom';
import { api } from '../../api/endpoints';
import { useCatalog } from '../../api/queries';
import type { ElectricityResponse, EnergySettings } from '../../api/types';
import { useI18n } from '../../i18n/I18nProvider';
import { levelClass, levelsOf, slotCents, type PriceMode } from '../../lib/electricity';
import { Num } from '../../motion/Num';

/** The price for the running slot: final price by default, announced politely when it changes. */
export function CurrentPrice({ data, mode }: { data: ElectricityResponse; mode: PriceMode }) {
  const { t, fmt } = useI18n();
  const { current } = data;
  const values = data.prices.map((slot) => slotCents(slot, mode));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const level = levelsOf(values);

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      {current && (
        <div aria-live="polite">
          <p className="text-xs text-muted">
            {mode === 'final' ? t.electricity.finalLabel : t.electricity.spotLabel} · {fmt.time(current.from)}–{fmt.time(current.to)}
          </p>
          <p className={`text-5xl font-normal leading-none tracking-tight ${levelClass[level(slotCents(current, mode))]}`}>
            <Num value={slotCents(current, mode)} decimals={1} />
            <span className="ml-1.5 text-base font-normal text-muted">{t.electricity.unit}</span>
          </p>
        </div>
      )}
      <div className="text-xs text-muted">
        <p>{t.electricity.rangeSummary(fmt.number(min, 1), fmt.number(max, 1))}</p>
        <p>{mode === 'final' ? t.electricity.finalNote : t.electricity.spotNote}</p>
        {mode === 'final' && <PackageLine settings={data.energySettings} />}
      </div>
    </div>
  );
}

/** "Elektrilevi Võrk 2 · muuda": the package these prices are for, linked to its setting. */
export function PackageLine({ settings }: { settings: EnergySettings | undefined }) {
  const { t } = useI18n();
  const catalog = useCatalog('energy', api.energyCatalog);
  if (!settings) return null;
  const operator = catalog.data?.operators.find((item) => item.id === settings.operator);
  const tariff = operator?.packages.find((item) => item.package === settings.package);
  const name = `${operator?.name ?? settings.operator} ${tariff?.packageName ?? settings.package}`;
  return (
    <p>
      {name} ·{' '}
      <Link to="/seaded#energy" className="text-accent underline underline-offset-2" aria-label={t.electricity.changePackage(name)}>
        {t.electricity.change}
      </Link>
    </p>
  );
}

/** Lõpphind / Börsihind, shared by every electricity view. */
export function PriceModeToggle({ mode, onChange, compact = false }: { mode: PriceMode; onChange: (mode: PriceMode) => void; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t.electricity.modeLabel} className={compact ? 'segmented segmented-sm' : 'segmented'} data-no-open>
      {(['final', 'spot'] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
        >
          {value === 'final' ? t.electricity.finalLabel : t.electricity.spotLabel}
        </button>
      ))}
    </div>
  );
}
