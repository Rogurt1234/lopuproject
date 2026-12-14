import { useSyncExternalStore } from 'react';
import { useCities } from '../api/queries';
import { PANEL_IDS, type PanelId, type PreferenceSections, type Quote } from '../api/types';
import { SkeletonLines } from '../components/Skeleton';
import { en } from '../i18n/en';
import { et } from '../i18n/et';
import { createFormatters } from '../i18n/format';
import { usePreferencesEditor } from './PreferencesEditor';
import { usePreview } from './PreviewProvider';

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');
const subscribeScheme = (listener: () => void) => {
  const media = darkQuery();
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
};

/**
 * The user's dashboard in miniature, drawn with the language, theme and density being chosen.
 * Data comes from `/onboarding/preview` (real cached data); sections without data say so plainly.
 */
export function DashboardPreview() {
  const { sections } = usePreferencesEditor();
  const preview = usePreview();
  const cities = useCities();
  const systemDark = useSyncExternalStore(subscribeScheme, () => darkQuery().matches);
  if (!sections) return null;

  const display = sections.display;
  const t = display.language === 'en' ? en : et;
  const fmt = createFormatters(t.locale);
  const dark = display.theme === 'dark' || (display.theme === 'system' && systemDark);
  const compact = display.density === 'compact';
  const city = cities.data?.cities.find((item) => item.id === sections.location.cityId);
  const panels = sections.features.enabled.filter((id) => PANEL_IDS.includes(id));
  const data = preview.data;

  return (
    <div
      lang={display.language}
      className={`${dark ? 'dark' : 'light'} border border-rule bg-paper text-ink ${compact ? 'text-[12px]' : 'text-[13px]'}`}
    >
      <div className={`border-b border-rule ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
        <p className="text-[11px] text-muted">
          {fmt.longDate(new Date())}
          {city && ` · ${city.name}`}
        </p>
        <p className="font-serif text-2xl font-semibold leading-none tracking-tight">{t.appName}</p>
      </div>
      <div aria-busy={preview.loading} className={`divide-y divide-rule ${compact ? 'px-3' : 'px-4'}`}>
        {preview.failed && !data && <p className="py-3 text-muted">{t.onboarding.previewUnavailable}</p>}
        {!data && !preview.failed && (
          <div className="py-3">
            <SkeletonLines count={5} />
          </div>
        )}
        {data &&
          panels.map((id) => (
            <section key={id} className={compact ? 'py-2' : 'py-3'}>
              <h3 className="font-serif text-base font-semibold">{t.panels[id]}</h3>
              <PanelBody id={id} data={data} sections={sections} t={t} fmt={fmt} />
            </section>
          ))}
      </div>
    </div>
  );
}

type BodyProps = {
  id: PanelId;
  data: NonNullable<ReturnType<typeof usePreview>['data']>;
  sections: PreferenceSections;
  t: typeof et;
  fmt: ReturnType<typeof createFormatters>;
};

function PanelBody({ id, data, sections, t, fmt }: BodyProps) {
  const empty = <p className="text-muted">{t.onboarding.previewEmpty}</p>;
  if (id === 'news') {
    if (!data.news.available || data.news.items.length === 0) return empty;
    return (
      <ul className="mt-1 space-y-1.5">
        {data.news.items.map((article) => (
          <li key={article.id} className="slide-in">
            <span className="text-[11px] text-muted">{article.sourceName}</span>
            <span className="block font-serif leading-snug">{article.title}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (id === 'electricity') {
    const slot = data.electricity;
    if (!slot || !sections.energy.paysForElectricity) return slot ? <p className="text-muted">{t.onboarding.done.notPaying}</p> : empty;
    return (
      <p className="mt-1">
        <span className="font-serif text-2xl font-semibold">{fmt.number(slot.finalCentsKwh, 1, 1)}</span>{' '}
        <span className="text-muted">
          {t.onboarding.receipt.unit} · {t.onboarding.energy.priceNow.toLowerCase()}
        </span>
      </p>
    );
  }
  if (id === 'markets') {
    const quotes = Array.isArray(data.markets) ? data.markets.filter(isQuote) : [];
    if (quotes.length === 0) return empty;
    return (
      <ul className="mt-1">
        {quotes.slice(0, 5).map((quote) => (
          <li key={quote.symbol} className="flex justify-between gap-2">
            <span className="font-medium">{quote.symbol}</span>
            <span>
              {fmt.number(quote.price, 2, 3)}{' '}
              <span className={quote.changePct > 0 ? 'text-cheap' : quote.changePct < 0 ? 'text-dear' : 'text-muted'}>
                {fmt.signed(quote.changePct, 2)}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    );
  }
  const weather = weatherOf(data.weather);
  if (id === 'weather' && weather) {
    return (
      <p className="mt-1">
        <span className="font-serif text-2xl font-semibold">{fmt.temp(weather.tempC)}</span>{' '}
        <span className="text-muted">{weather.city}</span>
      </p>
    );
  }
  return empty;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function isQuote(value: unknown): value is Quote {
  return isRecord(value) && typeof value.symbol === 'string' && typeof value.price === 'number' && typeof value.changePct === 'number';
}

function weatherOf(value: unknown): { tempC: number; city: string } | null {
  if (!isRecord(value) || !isRecord(value.current) || typeof value.current.tempC !== 'number') return null;
  const city = isRecord(value.city) && typeof value.city.name === 'string' ? value.city.name : '';
  return { tempC: value.current.tempC, city };
}
