import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/endpoints';
import { useCatalog } from '../../api/queries';
import { PANEL_IDS, type FeatureCatalog, type PanelId } from '../../api/types';
import { SkeletonLines } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import type { Formatters } from '../../i18n/format';
import type { Messages } from '../../i18n/et';
import { weatherInfo } from '../../lib/weatherCodes';
import { Tile } from '../fields';
import { usePreferencesEditor } from '../PreferencesEditor';
import { localise } from '../../i18n/localise';

type Feature = FeatureCatalog['features'][number];

const text = (value: unknown) => (typeof value === 'string' ? value : null);
const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : undefined);
const last = (value: unknown): unknown => (Array.isArray(value) ? value[value.length - 1] : undefined);

/**
 * One line of real data from the catalog sample. Each feature's sample has its own shape; a null
 * sample means the real cache is unavailable right now, and says so instead of inventing a value.
 */
function sampleLine(feature: Feature, t: Messages, fmt: Formatters): string {
  const sample: unknown = feature.sample;
  const none = t.onboarding.features.noSample;
  const s = record(sample);
  switch (feature.id) {
    case 'electricity': {
      const final = number(s?.finalCentsKwh) ?? number(s?.spotCentsKwh);
      return final === null ? none : t.onboarding.features.spotNow(fmt.number(final, 1, 1));
    }
    case 'weather': {
      const current = record(s?.current);
      const temp = number(current?.tempC);
      const code = number(current?.code);
      return temp === null ? none : t.onboarding.features.weatherNow(fmt.temp(temp), weatherInfo(code ?? 0, t).label);
    }
    case 'currency': {
      const rates = Array.isArray(s?.rates) ? s.rates.map(record).filter((item) => item !== null).slice(0, 3) : [];
      const parts = rates.flatMap((rate) => {
        const value = number(rate.rate);
        return typeof rate.code === 'string' && value !== null ? [`${rate.code} ${fmt.number(value, 2, 4)}`] : [];
      });
      return parts.length > 0 ? `EUR = ${parts.join(' · ')}` : none;
    }
    case 'markets': {
      const price = number(s?.price);
      const change = number(s?.changePct);
      if (price === null) return none;
      return `${text(s?.name) ?? text(s?.symbol) ?? ''} ${fmt.number(price, 2)} ${text(s?.currency) ?? ''}${
        change === null ? '' : ` (${fmt.signed(change, 2)}%)`
      }`;
    }
    case 'map': {
      const place = text(record(s?.location)?.name);
      const title = text(s?.title);
      return title ? (place ? `${place}: ${title}` : title) : none;
    }
    case 'baltic': {
      const latest = record(last(record(record(s?.data))?.real));
      const production = number(latest?.production);
      const consumption = number(latest?.consumption);
      return production === null || consumption === null
        ? none
        : t.onboarding.features.gridNow(fmt.number(production, 0), fmt.number(consumption, 0));
    }
    case 'signals': {
      const rates = Array.isArray(s?.rates) ? s.rates.map(record) : [];
      const deposit = rates.find((rate) => rate?.id === 'deposit') ?? rates[0];
      const value = number(deposit?.ratePct);
      return value === null ? none : t.onboarding.features.rateNow(fmt.number(value, 2, 2));
    }
    case 'transport': {
      const next = record(first(sample));
      const route = text(next?.route);
      const at = text(next?.expectedAt) ?? text(next?.scheduledAt);
      return route && at ? t.onboarding.features.departure(route, text(next?.destination) ?? '', fmt.time(at)) : none;
    }
    default:
      return text(s?.title) ?? none;
  }
}

export function FeaturesStep() {
  const { t, fmt, lang } = useI18n();
  const { sections, change } = usePreferencesEditor();
  const catalog = useCatalog('features', api.featureCatalog);
  const [dragging, setDragging] = useState<PanelId | null>(null);
  const [warning, setWarning] = useState(false);
  if (!sections) return null;

  const enabled = sections.features.enabled.filter((id) => PANEL_IDS.includes(id));
  const features = (catalog.data?.features ?? []).filter((feature) => PANEL_IDS.includes(feature.id));
  const name = (id: PanelId) => {
    const feature = features.find((item) => item.id === id);
    return feature ? localise(feature, 'name', lang) : t.panels[id];
  };

  // Panels the frontend cannot draw yet stay as they are, after the drawable ones.
  const keepOthers = sections.features.enabled.filter((id) => !PANEL_IDS.includes(id));
  const setOrder = (next: PanelId[]) => change('features', { enabled: [...next, ...keepOthers] });

  const toggle = (id: PanelId, on: boolean) => {
    if (!on && enabled.length === 1) return setWarning(true);
    setWarning(false);
    setOrder(on ? [...enabled, id] : enabled.filter((item) => item !== id));
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= enabled.length) return;
    const next = [...enabled];
    const [item] = next.splice(from, 1);
    if (item) next.splice(to, 0, item);
    setOrder(next);
  };

  if (catalog.isPending) return <SkeletonLines count={6} />;

  return (
    <div className="space-y-6">
      <ul className="grid gap-3 sm:grid-cols-2">
        {features.map((feature) => (
          <li key={feature.id}>
            <Tile
              checked={enabled.includes(feature.id)}
              onChange={(on) => toggle(feature.id, on)}
              title={localise(feature, 'name', lang)}
              description={localise(feature, 'description', lang)}
            >
              <span className="mt-1 line-clamp-2 border-t border-rule pt-1.5 text-xs text-muted">{sampleLine(feature, t, fmt)}</span>
            </Tile>
          </li>
        ))}
      </ul>
      {warning && (
        <p role="alert" className="text-sm text-dear">
          {t.onboarding.features.atLeastOne}
        </p>
      )}

      <section aria-labelledby="feature-order">
        <p id="feature-order" className="font-medium">
          {t.onboarding.features.order}
        </p>
        <p className="text-sm text-muted">{t.onboarding.features.orderHint}</p>
        <ol className="mt-2 divide-y divide-rule border-y border-rule">
          {enabled.map((id, index) => (
            <li
              key={id}
              draggable
              onDragStart={(event) => {
                setDragging(id);
                event.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(event) => {
                event.preventDefault();
                const from = dragging ? enabled.indexOf(dragging) : -1;
                if (from >= 0 && from !== index) move(from, index);
              }}
              onDragEnd={() => setDragging(null)}
              data-dragging={dragging === id}
              className="flex items-center gap-2 py-1.5 data-[dragging=true]:bg-sunken"
            >
              <GripVertical aria-hidden="true" className="size-4 cursor-grab text-muted" />
              <span className="w-5 text-right text-sm text-muted">{index + 1}</span>
              <span className="flex-1">{name(id)}</span>
              <button
                type="button"
                className="button-quiet size-8 px-0"
                aria-label={t.onboarding.features.moveUp(name(id))}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ArrowUp aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                className="button-quiet size-8 px-0"
                aria-label={t.onboarding.features.moveDown(name(id))}
                disabled={index === enabled.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ArrowDown aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
