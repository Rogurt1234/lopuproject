import { useId, type ReactNode } from 'react';
import { api } from '../../api/endpoints';
import { useCatalog } from '../../api/queries';
import type { FinalSlot, NetworkTariff, PreferenceSections } from '../../api/types';
import { SkeletonLines } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { Check, Group, Radios } from '../fields';
import { usePreferencesEditor } from '../PreferencesEditor';
import { usePreview } from '../PreviewProvider';
import { localise } from '../../i18n/localise';

type Energy = PreferenceSections['energy'];

/** Contract v5 defaults; "Ma ei tea" restores them. */
const DEFAULTS: Partial<Energy> = {
  operator: 'elektrilevi',
  package: 'vork-2',
  fuseAmps: 25,
  phaseCount: 3,
  contract: 'spot',
  sellerMarginCentsKwh: 0,
  fixedPriceCentsKwh: null,
};

const COMMON_FUSES = [16, 20, 25, 32, 40, 50, 63];

/**
 * Fuse sizes a package actually prices. Elektrilevi's 0–0 band is the shared apartment connection
 * (fuseAmps 0); other bands offer the standard sizes inside their range.
 */
export function fuseOptions(tariff: NetworkTariff | undefined, phaseCount: 1 | 3): number[] {
  if (!tariff) return [];
  const bands = tariff.monthlyFee.filter((band) => band.phaseCount === phaseCount);
  const options = new Set<number>();
  for (const band of bands) {
    if (band.fromAmps === 0 && band.toAmps === 0) options.add(0);
    for (const amps of COMMON_FUSES) if (amps >= band.fromAmps && amps <= band.toAmps) options.add(amps);
  }
  return [...options].sort((a, b) => a - b);
}

export function EnergyStep({ onLeave }: { onLeave?: () => void }) {
  const { t, lang, fmt } = useI18n();
  const id = useId();
  const { sections, change } = usePreferencesEditor();
  const catalog = useCatalog('energy', api.energyCatalog);
  const preview = usePreview();
  if (!sections) return null;
  if (catalog.isPending) return <SkeletonLines count={6} />;

  const energy = sections.energy;
  const operators = catalog.data?.operators ?? [];
  const operator = operators.find((item) => item.id === energy.operator) ?? operators[0];
  const tariff = operator?.packages.find((item) => item.package === energy.package) ?? operator?.packages[0];
  const fuses = fuseOptions(tariff, energy.phaseCount);

  /** Keeps package and fuse valid when the operator, package or phase count changes. */
  const choose = (patch: Partial<Energy>) => {
    const nextOperator = operators.find((item) => item.id === (patch.operator ?? energy.operator));
    const packages = nextOperator?.packages ?? [];
    const nextPackage = packages.find((item) => item.package === (patch.package ?? energy.package)) ?? packages[0];
    const phase = patch.phaseCount ?? energy.phaseCount;
    const allowed = fuseOptions(nextPackage, phase);
    const wanted = patch.fuseAmps ?? energy.fuseAmps;
    const fuseAmps = allowed.includes(wanted) ? wanted : (allowed.find((amps) => amps >= 25) ?? allowed[0] ?? wanted);
    change('energy', { ...patch, package: nextPackage?.package ?? energy.package, fuseAmps });
  };

  const field = (key: 'sellerMarginCentsKwh' | 'fixedPriceCentsKwh' | 'monthlyConsumptionKwh', raw: string) => {
    const value = raw.trim() === '' ? null : Number(raw.replace(',', '.'));
    if (value !== null && !Number.isFinite(value)) return;
    if (key === 'sellerMarginCentsKwh') change('energy', { sellerMarginCentsKwh: value ?? 0 });
    else change('energy', { [key]: value });
  };

  return (
    <div className="space-y-6">
      {onLeave && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="button-quiet h-10" onClick={() => change('energy', DEFAULTS)}>
            {t.onboarding.energy.dontKnow}
          </button>
          <button
            type="button"
            className="button-quiet h-10"
            onClick={() => {
              change('energy', { paysForElectricity: false });
              onLeave();
            }}
          >
            {t.onboarding.energy.notPaying}
          </button>
        </div>
      )}
      {!onLeave && (
        <Check checked={!energy.paysForElectricity} onChange={(on) => change('energy', { paysForElectricity: !on })}>
          {t.onboarding.energy.notPaying}
        </Check>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t.onboarding.energy.operator} id={`${id}-operator`} value={operator?.id ?? ''} onChange={(value) => choose({ operator: value })}>
          {operators.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
        <Select label={t.onboarding.energy.package} id={`${id}-package`} value={tariff?.package ?? ''} onChange={(value) => choose({ package: value })}>
          {(operator?.packages ?? []).map((item) => (
            <option key={item.package} value={item.package}>
              {item.packageName} · {t.onboarding.receipt.day} {fmt.number(item.dayRate, 2)} / {t.onboarding.receipt.night}{' '}
              {fmt.number(item.nightRate, 2)} {t.onboarding.receipt.unit}
            </option>
          ))}
        </Select>
        <div>
          <p className="mb-1.5 text-sm font-medium">{t.onboarding.energy.phases}</p>
          <Radios
            name={`${id}-phase`}
            inline
            value={String(energy.phaseCount) as '1' | '3'}
            options={[
              { value: '1', label: t.onboarding.energy.phaseCount(1) },
              { value: '3', label: t.onboarding.energy.phaseCount(3) },
            ]}
            onChange={(value) => choose({ phaseCount: value === '1' ? 1 : 3 })}
          />
        </div>
        <Select label={t.onboarding.energy.fuse} id={`${id}-fuse`} value={String(energy.fuseAmps)} onChange={(value) => choose({ fuseAmps: Number(value) })}>
          {fuses.map((amps) => (
            <option key={amps} value={amps}>
              {amps === 0 ? t.onboarding.energy.apartment : t.onboarding.energy.amps(amps)}
            </option>
          ))}
        </Select>
      </div>

      <details className="border-l-2 border-rule pl-3 text-sm">
        <summary className="cursor-pointer font-medium">{t.onboarding.energy.whereTitle}</summary>
        <p className="mt-2 text-muted">{t.onboarding.energy.whereBody}</p>
        {operator && <p className="mt-2 text-muted">{localise(operator, 'billHint', lang)}</p>}
      </details>

      <Group title={t.onboarding.energy.contract}>
        <Radios
          name={`${id}-contract`}
          inline
          value={energy.contract}
          options={[
            { value: 'spot', label: t.onboarding.energy.spot },
            { value: 'fixed', label: t.onboarding.energy.fixed },
          ]}
          onChange={(contract) => change('energy', { contract })}
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {energy.contract === 'fixed' && (
            <NumberField
              id={`${id}-fixed`}
              label={t.onboarding.energy.fixedPrice}
              value={energy.fixedPriceCentsKwh}
              onChange={(raw) => field('fixedPriceCentsKwh', raw)}
              error={energy.fixedPriceCentsKwh === null ? t.onboarding.energy.fixedRequired : undefined}
            />
          )}
          <NumberField
            id={`${id}-margin`}
            label={t.onboarding.energy.margin}
            value={energy.sellerMarginCentsKwh}
            onChange={(raw) => field('sellerMarginCentsKwh', raw)}
          />
          <NumberField
            id={`${id}-consumption`}
            label={t.onboarding.energy.consumption}
            value={energy.monthlyConsumptionKwh}
            step={10}
            onChange={(raw) => field('monthlyConsumptionKwh', raw)}
          />
        </div>
      </Group>

      <FinalPriceNow slot={preview.data?.electricity ?? null} loading={preview.loading && !preview.data} />
    </div>
  );
}

/** "Börsihind 4,12 · Marginaal 0,50 · Võrgutasu 6,07 (päev) · … → 15,94 s/kWh" */
export function Receipt({ slot }: { slot: FinalSlot }) {
  const { t, fmt } = useI18n();
  const labels = t.onboarding.receipt;
  const parts = (['energy', 'sellerMargin', 'network', 'renewable', 'supplySecurity', 'balancing', 'excise', 'vat'] as const).map(
    (key) =>
      `${labels[key]} ${fmt.number(slot.breakdown[key], 2)}${
        key === 'network' ? ` (${slot.networkPeriod === 'day' ? labels.day : labels.night})` : ''
      }`,
  );
  return (
    <p className="text-sm text-muted">
      {parts.join(' · ')} → <span className="font-medium text-ink">{fmt.number(slot.finalCentsKwh, 2)} {labels.unit}</span>
    </p>
  );
}

function FinalPriceNow({ slot, loading }: { slot: FinalSlot | null; loading: boolean }) {
  const { t, fmt } = useI18n();
  return (
    <section aria-live="polite" aria-labelledby="price-now" className="border-t border-rule pt-3">
      <p id="price-now" className="text-sm text-muted">
        {t.onboarding.energy.priceNow} · {t.onboarding.energy.priceNowNote}
      </p>
      {loading ? (
        <SkeletonLines count={2} />
      ) : slot ? (
        <>
          <p className="font-serif text-4xl font-semibold leading-none">
            {fmt.number(slot.finalCentsKwh, 2)} <span className="font-sans text-base font-normal text-muted">{t.onboarding.receipt.unit}</span>
          </p>
          <div className="mt-2">
            <Receipt slot={slot} />
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">{t.onboarding.energy.noPrice}</p>
      )}
    </section>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  step = 0.01,
  error,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (raw: string) => void;
  step?: number;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        className="field"
        value={value ?? ''}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-dear">
          {error}
        </p>
      )}
    </div>
  );
}
