import { api } from '../api/endpoints';
import { useCatalog, useCities } from '../api/queries';
import { PANEL_IDS, type PreferenceSections } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import type { ScreenStep } from './model';
import { localise } from '../i18n/localise';

type Props = { sections: PreferenceSections; steps: ScreenStep[]; onEdit: (step: ScreenStep) => void };

/** "Valmis": each choice in one line, with a way back to the step that set it. */
export function Summary({ sections, steps, onEdit }: Props) {
  const { t, lang } = useI18n();
  const cities = useCities();
  const news = useCatalog('news', api.newsCatalog);
  const energy = useCatalog('energy', api.energyCatalog);
  const map = useCatalog('map', api.mapCatalog);
  const local = (item: { name_et: string; name_en: string }) => localise(item, 'name', lang);
  const o = t.onboarding;

  const lines: Record<ScreenStep, string> = {
    location: cities.data?.cities.find((city) => city.id === sections.location.cityId)?.name ?? sections.location.cityId,
    features: sections.features.enabled
      .filter((id) => PANEL_IDS.includes(id))
      .map((id) => t.panels[id])
      .join(', '),
    news: [
      o.news.balanceValue(100 - sections.news.regionBalance, sections.news.regionBalance),
      sections.news.categories.length === 0
        ? o.done.allCategories
        : sections.news.categories
            .map((id) => {
              const category = news.data?.categories.find((item) => item.id === id);
              return category ? local(category) : id;
            })
            .join(', '),
      o.done.sourcesCount(sections.news.sources.length),
      ...(sections.news.mutedKeywords.length > 0 ? [`${o.news.mute}: ${sections.news.mutedKeywords.join(', ')}`] : []),
    ].join(' · '),
    energy: (() => {
      if (!sections.energy.paysForElectricity) return o.done.notPaying;
      const operator = energy.data?.operators.find((item) => item.id === sections.energy.operator);
      const tariff = operator?.packages.find((item) => item.package === sections.energy.package);
      return [
        `${operator?.name ?? sections.energy.operator} ${tariff?.packageName ?? sections.energy.package}`,
        sections.energy.fuseAmps === 0 ? o.energy.apartment : o.energy.amps(sections.energy.fuseAmps),
        sections.energy.contract === 'spot' ? o.energy.spot : o.energy.fixed,
      ].join(' · ');
    })(),
    markets: sections.markets.watchlist.length === 0 ? o.done.none : o.done.symbolsCount(sections.markets.watchlist.length),
    map: [
      sections.map.regionsOfInterest
        .map((id) => {
          const preset = map.data?.presets.find((item) => item.id === id);
          return preset ? local(preset) : id;
        })
        .join(', ') || o.done.none,
      sections.map.layers
        .map((id) => {
          const layer = map.data?.layers.find((item) => item.id === id);
          return layer ? local(layer) : id;
        })
        .join(', '),
    ].join(' · '),
    notifications: [
      sections.notifications.electricityBelowCents !== null
        ? `${o.notifications.belowBefore} ${sections.notifications.electricityBelowCents} ${o.notifications.centsAfter}`
        : null,
      sections.notifications.electricityAboveCents !== null
        ? `${o.notifications.aboveBefore} ${sections.notifications.electricityAboveCents} ${o.notifications.centsAfter}`
        : null,
      `${o.notifications.breaking}: ${
        sections.notifications.breakingMinImportance === null
          ? o.done.off
          : sections.notifications.breakingMinImportance >= 85
            ? o.notifications.breakingLevels.big
            : sections.notifications.breakingMinImportance >= 65
              ? o.notifications.breakingLevels.important
              : o.notifications.breakingLevels.all
      }`,
      `${o.notifications.digest}: ${
        sections.notifications.digest.enabled
          ? `${sections.notifications.digest.time}, ${o.notifications.channels[sections.notifications.digest.channel]}`
          : o.done.off
      }`,
    ]
      .filter(Boolean)
      .join(' · '),
    display: [
      t.settings.languageNames[sections.display.language],
      o.display.themes[sections.display.theme],
      o.display.densities[sections.display.density],
      o.display.motions[sections.display.reducedMotion],
    ].join(' · '),
  };

  return (
    <dl className="divide-y divide-rule border-y border-rule">
      {steps.map((step) => (
        <div key={step} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-baseline sm:gap-4">
          <dt className="font-medium">{o.stepsShort[step]}</dt>
          <dd className="text-sm text-muted">{lines[step]}</dd>
          <dd>
            <button type="button" className="text-sm text-accent underline-offset-2 hover:underline" onClick={() => onEdit(step)}>
              <span aria-hidden="true">{o.done.editShort}</span>
              <span className="sr-only">{o.done.edit(o.stepsShort[step])}</span>
            </button>
          </dd>
        </div>
      ))}
    </dl>
  );
}
