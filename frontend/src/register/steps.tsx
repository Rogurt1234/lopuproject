import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Bus,
  CalendarDays,
  Check,
  Clock3,
  CloudSun,
  LocateFixed,
  MapPin,
  Moon,
  Newspaper,
  Sun,
  TrendingUp,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { CalendarConnect, TestedList } from '../calendar/CalendarConnect';
import { useI18n } from '../i18n/I18nProvider';
import { SECTION_MODULES, type DraftPreview, type PreviewModule } from '../preview/WallPreview';
import { Segmented, Slider } from '../remote/controls';
import type { StopFavourite } from '../stops/api';
import { prefetchStopPicker, StopPickerDialog } from '../stops/StopPickerDialog';
import { draftApi, draftStopSource } from './api';
import { cityById, CITIES, CONSUMPTION, DEFAULT_NETWORK, energySettings, fold, nearestCity, NETWORKS, NEWS_TOPICS, type CityId, type Network } from './catalog';
import { MODULES, withAnswer, type StepContext } from './state';
import { useListMotion } from '../motion/useListMotion';

/** One question: its heading (focused when the step opens, so it is announced), a short lead and the answers. */
function Question({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div>
      <h1 tabIndex={-1} className="font-serif text-3xl font-semibold leading-tight tracking-tight outline-none md:text-4xl">
        {title}
      </h1>
      {lead && <p className="mt-2 text-lg text-muted">{lead}</p>}
      <div className="mt-6 space-y-7">{children}</div>
    </div>
  );
}

/** A labelled set of answers; `radio` makes it one choice of several. */
function Answers({ label, hint, radio = false, columns = 'sm:grid-cols-2', children }: { label: string; hint?: string; radio?: boolean; columns?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-2 font-medium">
        {label}
      </p>
      <div role={radio ? 'radiogroup' : 'group'} aria-labelledby={id} className={`grid gap-2 ${columns}`}>
        {children}
      </div>
      {hint && <p className="mt-2 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/**
 * A big answer: an icon, a name and one line about it; selected answers carry a heavier border and a tick in the
 * corner. `stacked` puts the icon above the name (two narrow columns on a phone).
 */
function Tile({
  selected,
  onSelect,
  title,
  note,
  icon: Icon,
  radio = false,
  stacked = false,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  note?: string;
  icon?: LucideIcon;
  radio?: boolean;
  stacked?: boolean;
}) {
  return (
    <button
      type="button"
      role={radio ? 'radio' : undefined}
      aria-checked={radio ? selected : undefined}
      aria-pressed={radio ? undefined : selected}
      onClick={onSelect}
      className={`relative flex min-h-16 w-full gap-3 border p-4 text-left transition-colors duration-fast ${stacked ? 'flex-col sm:flex-row sm:pr-12' : 'pr-12'} ${
        selected ? 'border-ink ring-1 ring-inset ring-ink' : 'border-rule hover:border-ink'
      }`}
    >
      {Icon && <Icon aria-hidden="true" className="mt-0.5 size-6 shrink-0" strokeWidth={1.5} />}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {note && <span className="mt-0.5 block text-sm text-muted">{note}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`absolute right-4 top-4 flex size-6 items-center justify-center rounded-full border ${selected ? 'border-ink bg-ink text-paper' : 'border-rule'}`}
      >
        {selected && <Check className="size-4" strokeWidth={2.5} />}
      </span>
    </button>
  );
}

const SEARCH_MIN = 4;
const SEARCH_PAUSE_MS = 400;

/** 1. "Kus sa elad?": a city chip, a search (an address finds its nearest city) or the phone's location. */
export function LocationStep({ reg, update, save, preview }: StepContext) {
  const { t, fmt } = useI18n();
  const r = t.register.location;
  const id = useId();
  const [query, setQuery] = useState('');
  const [located, setLocated] = useState<{ name: string; km: number } | 'busy' | 'failed' | null>(null);
  const folded = fold(query);
  const cities = folded ? CITIES.filter((city) => fold(city.name).includes(folded)) : CITIES;
  const search = useDebounced(cities.length === 0 && query.trim().length >= SEARCH_MIN ? query.trim() : '', SEARCH_PAUSE_MS);
  const source = useMemo(() => draftStopSource(reg.draft), [reg.draft]);
  const places = useQuery({
    queryKey: ['draft-geo', reg.draft.draftId, search],
    queryFn: ({ signal }) => source.search(search, signal),
    enabled: search !== '',
    staleTime: 60_000,
  });
  const hits = [...(places.data?.places ?? []), ...(places.data?.addresses ?? [])].slice(0, 5);

  const choose = (cityId: CityId) => {
    update((latest) => ({ cityId, answers: withAnswer(latest.answers, 'location', 'done') }));
    save('location', { action: 'completed', data: { cityId } }).catch(() => undefined);
  };
  const locate = () => {
    if (!('geolocation' in navigator)) {
      setLocated('failed');
      return;
    }
    setLocated('busy');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const near = nearestCity({ lat: position.coords.latitude, lon: position.coords.longitude });
        setLocated({ name: near.city.name, km: near.km });
        choose(near.city.id);
      },
      () => setLocated('failed'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  };
  const weather = reg.cityId && preview?.weather && preview.city.id === reg.cityId ? preview.weather : null;

  return (
    <Question title={r.title} lead={r.lead}>
      <div>
        <label htmlFor={`${id}-search`} className="mb-1 block font-medium">
          {r.search}
        </label>
        <input
          id={`${id}-search`}
          type="search"
          className="field"
          value={query}
          placeholder={r.searchPlaceholder}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {cities.length > 0 ? (
        <div role="radiogroup" aria-label={r.cities} className="flex flex-wrap gap-2">
          {cities.map((city) => (
            <button
              key={city.id}
              type="button"
              role="radio"
              aria-checked={reg.cityId === city.id}
              className="chip h-11 px-4 text-base"
              onClick={() => choose(city.id)}
            >
              {city.name}
            </button>
          ))}
        </div>
      ) : (
        <div aria-live="polite">
          <p className="text-sm text-muted">{query.trim().length < SEARCH_MIN ? r.keepTyping : r.notACity}</p>
          {hits.length > 0 && (
            <ul className="mt-2 divide-y divide-rule border-y border-rule">
              {hits.map((hit) => {
                const near = nearestCity(hit);
                return (
                  <li key={hit.id}>
                    <button type="button" className="flex min-h-12 w-full items-baseline justify-between gap-3 py-2 text-left" onClick={() => choose(near.city.id)}>
                      <span className="min-w-0 truncate">{hit.label}</span>
                      <span className="shrink-0 text-sm text-muted">{r.nearest(near.city.name, fmt.number(near.km, 0))}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {places.isSuccess && hits.length === 0 && <p className="mt-2 text-sm text-muted">{r.nothingFound}</p>}
        </div>
      )}
      <div>
        <button type="button" className="button-quiet h-11" disabled={located === 'busy'} onClick={locate}>
          <LocateFixed aria-hidden="true" className="size-4" />
          {located === 'busy' ? r.locating : r.useLocation}
        </button>
        <p role="status" className="mt-2 text-sm text-muted">
          {located === 'failed' ? r.locateFailed : located && located !== 'busy' ? r.located(located.name, fmt.number(located.km, 0)) : r.locationNote}
        </p>
      </div>
      {weather && (
        <p className="border-t border-rule pt-3 text-muted" aria-live="polite">
          {r.weatherNow(cityById(reg.cityId)?.name ?? preview?.city.name ?? '', fmt.temp(weather.current.tempC))}
        </p>
      )}
    </Question>
  );
}

const ICONS: Record<PreviewModule, LucideIcon> = {
  clock: Clock3,
  weather: CloudSun,
  news: Newspaper,
  electricity: Zap,
  buses: Bus,
  calendar: CalendarDays,
  markets: TrendingUp,
};

/** 2. "Mida tahad hommikul esimesena näha?": module tiles; the sections are put in order in the preview (or here). */
export function ModulesStep({ reg, update, saveDisplay }: StepContext) {
  const { t } = useI18n();
  const r = t.register.modules;
  const choose = (modules: PreviewModule[]) => {
    const answers = withAnswer(reg.answers, 'modules', 'done');
    update({ modules, answers });
    saveDisplay({ modules, answers }).catch(() => undefined);
  };
  const toggle = (module: PreviewModule) => {
    const on = reg.modules.includes(module);
    // The stop picker's map loads in idle time once buses are chosen: the next question needs it.
    if (!on && module === 'buses') prefetchStopPicker();
    choose(on ? reg.modules.filter((item) => item !== module) : [...reg.modules, module]);
  };
  const sections = reg.modules.filter((module) => SECTION_MODULES.includes(module));
  const swap = (a: number, b: number) => {
    const first = sections[a];
    const second = sections[b];
    if (!first || !second) return;
    choose(reg.modules.map((module) => (module === first ? second : module === second ? first : module)));
  };

  return (
    <Question title={r.title} lead={r.lead}>
      <Answers label={r.label} columns="grid-cols-2">
        {MODULES.map((module) => (
          <Tile
            key={module}
            stacked
            selected={reg.modules.includes(module)}
            onSelect={() => toggle(module)}
            icon={ICONS[module]}
            title={r.names[module]}
            note={r.notes[module]}
          />
        ))}
      </Answers>
      {sections.length > 1 && (
        <div>
          <p className="font-medium">{r.orderTitle}</p>
          <p className="text-sm text-muted">{r.orderHint}</p>
          <ol className="mt-2 divide-y divide-rule border-y border-rule">
            {sections.map((module, index) => (
              <li key={module} className="flex min-h-12 items-center gap-3">
                <span className="w-5 tabular-nums text-muted">{index + 1}.</span>
                <span className="min-w-0 flex-1">{r.names[module]}</span>
                <button type="button" className="hit-44 p-2 disabled:opacity-30" aria-label={t.remote.moveUp(r.names[module])} disabled={index === 0} onClick={() => swap(index, index - 1)}>
                  <ArrowUp aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  className="hit-44 p-2 disabled:opacity-30"
                  aria-label={t.remote.moveDown(r.names[module])}
                  disabled={index === sections.length - 1}
                  onClick={() => swap(index, index + 1)}
                >
                  <ArrowDown aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Question>
  );
}

/** 3. Bussid: favourite stops on the map picker; their live departures appear in the preview. */
export function BusesStep({ reg, update, save, preview }: StepContext) {
  const { t } = useI18n();
  const r = t.register.buses;
  const [open, setOpen] = useState(false);
  const chosen = useListMotion<HTMLOListElement>();
  const source = useMemo(() => draftStopSource(reg.draft), [reg.draft]);
  const known = preview?.departures?.stops.map((entry) => entry.stop) ?? [];
  const name = (stopId: string) => known.find((stop) => stop.id === stopId)?.name ?? t.remote.stopId(stopId);
  const city = cityById(reg.cityId) ?? preview?.city ?? null;
  const change = (favourites: StopFavourite[]) => {
    update((latest) => ({ favourites, answers: withAnswer(latest.answers, 'buses', favourites.length > 0 ? 'done' : null) }));
    save('transport', { action: 'completed', data: { favourites } }).catch(() => undefined);
  };

  return (
    <Question title={r.title} lead={r.lead}>
      {reg.favourites.length > 0 ? (
        <ol ref={chosen} className="divide-y divide-rule border-y border-rule">
          {reg.favourites.map((favourite, index) => (
            <li key={favourite.stopId} className="flex min-h-12 items-center gap-3">
              <span className="w-5 tabular-nums text-muted">{index + 1}.</span>
              <span className="min-w-0 flex-1 truncate">{name(favourite.stopId)}</span>
              <button
                type="button"
                className="hit-44 p-2"
                aria-label={t.remote.removeStop(name(favourite.stopId))}
                onClick={() => change(reg.favourites.filter((item) => item.stopId !== favourite.stopId))}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted">{r.none}</p>
      )}
      <button type="button" className="button" onClick={() => setOpen(true)}>
        <MapPin aria-hidden="true" className="size-4" />
        {reg.favourites.length > 0 ? r.change : r.pick}
      </button>
      <StopPickerDialog
        open={open}
        source={source}
        favourites={reg.favourites}
        onChange={change}
        start={city ? { lat: city.lat, lon: city.lon } : null}
        home={null}
        names={known}
        previewStops={preview?.departures?.stops.map((entry) => ({ id: entry.stop.id, name: entry.stop.name, departures: entry.departures }))}
        onClose={() => setOpen(false)}
      />
    </Question>
  );
}

/** 4. Kalender: an iCal link, tested before it is kept; today's events appear in the preview. */
export function CalendarStep({ reg, update, save, preview, refreshPreview }: StepContext) {
  const { t } = useI18n();
  const r = t.register.calendar;
  const [changing, setChanging] = useState(false);
  const events = (preview?.agenda ?? []).map((item) => ({ id: item.id, title: item.title, from: item.from, allDay: item.allDay }));

  if (reg.answers.calendar === 'done' && reg.calendarName && !changing) {
    return (
      <Question title={r.title} lead={r.connected(reg.calendarName)}>
        <TestedList outcome={{ items: events, available: true }} />
        <button type="button" className="button-quiet h-11" onClick={() => setChanging(true)}>
          {r.change}
        </button>
      </Question>
    );
  }
  return (
    <Question title={r.title} lead={r.lead}>
      <CalendarConnect
        googleAvailable={false}
        withColour={false}
        onTest={async (calendar) => {
          const result = await draftApi.testCalendar(reg.draft, { url: calendar.url, name: calendar.name, wallPrivacy: calendar.wallPrivacy });
          // The tested link is the draft's calendar now: its events show in the preview at once.
          refreshPreview();
          return { items: result.items.map((item) => ({ id: item.id, title: item.title, from: item.from, allDay: item.allDay })), available: result.available };
        }}
        onSave={async (calendar) => {
          await save('calendar', { action: 'completed', data: {} });
          update((latest) => ({ calendarName: calendar.name, answers: withAnswer(latest.answers, 'calendar', 'done') }));
          setChanging(false);
        }}
        onCancel={changing ? () => setChanging(false) : undefined}
      />
      <p className="text-sm text-muted">{r.googleLater}</p>
    </Question>
  );
}

/** 5. Elekter: network company, package and monthly use; the real final price follows from the preview. */
export function EnergyStep({ reg, update, save, preview }: StepContext) {
  const { t } = useI18n();
  const r = t.register.energy;
  const known = reg.answers.energy === 'done';
  const operator = NETWORKS.find((network) => network.id === reg.network?.operator) ?? null;
  const choose = (network: Network | null, consumption: number | null) => {
    update((latest) => ({ network, consumption, answers: withAnswer(latest.answers, 'energy', 'done') }));
    save('energy', { action: 'completed', data: energySettings(network ?? DEFAULT_NETWORK, consumption) }).catch(() => undefined);
  };

  return (
    <Question title={r.title} lead={r.lead}>
      <Answers label={r.operator} radio>
        {NETWORKS.map((network) => (
          <Tile
            key={network.id}
            radio
            selected={reg.network?.operator === network.id}
            onSelect={() =>
              choose(
                { operator: network.id, package: network.id === DEFAULT_NETWORK.operator ? DEFAULT_NETWORK.package : network.packages[0].id },
                reg.consumption,
              )
            }
            title={network.name}
          />
        ))}
        <Tile radio selected={known && reg.network === null} onSelect={() => choose(null, reg.consumption)} title={r.dontKnow} note={r.dontKnowNote} />
      </Answers>
      {operator && (
        <Answers label={r.package} hint={r.packageHint} radio>
          {operator.packages.map((item) => (
            <Tile
              key={item.id}
              radio
              selected={reg.network?.package === item.id}
              onSelect={() => choose({ operator: operator.id, package: item.id }, reg.consumption)}
              title={item.name}
              note={r.kinds[item.kind]}
            />
          ))}
        </Answers>
      )}
      <Answers label={r.consumption} hint={r.consumptionHint} radio>
        {CONSUMPTION.map((item) => (
          <Tile
            key={item.key}
            radio
            selected={reg.consumption === item.kwh}
            onSelect={() => choose(reg.network, item.kwh)}
            title={r.consumptions[item.key]}
            note={r.perMonth(item.kwh)}
          />
        ))}
        <Tile radio selected={known && reg.consumption === null} onSelect={() => choose(reg.network, null)} title={r.dontKnow} />
      </Answers>
      <PriceNow slot={preview?.electricity ?? null} />
    </Question>
  );
}

/** "Lõpphind praegu": the price this hour with the chosen package, and what it is made of. */
function PriceNow({ slot }: { slot: DraftPreview['electricity'] }) {
  const { t, fmt } = useI18n();
  const r = t.register.energy;
  const fees = slot ? slot.breakdown.renewable + slot.breakdown.supplySecurity + slot.breakdown.balancing + slot.breakdown.excise + slot.breakdown.vat : 0;
  return (
    <section aria-live="polite" className="border-t border-rule pt-3">
      <p className="text-sm text-muted">{r.priceNow}</p>
      {slot ? (
        <>
          <p className="mt-1 font-serif text-4xl font-semibold leading-none tabular-nums">
            {fmt.number(slot.finalCentsKwh, 1)} <span className="font-sans text-base font-normal text-muted">{t.onboarding.receipt.unit}</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            {r.priceParts(
              fmt.number(slot.breakdown.energy + slot.breakdown.sellerMargin, 1),
              fmt.number(slot.breakdown.network, 1),
              slot.networkPeriod === 'day' ? t.onboarding.receipt.day : t.onboarding.receipt.night,
              fmt.number(fees, 1),
            )}
          </p>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">{t.onboarding.energy.noPrice}</p>
      )}
    </section>
  );
}

/** News topics and the Estonia/world balance are saved with the account. */
export function NewsStep({ reg, update }: StepContext) {
  const { t } = useI18n();
  const r = t.register.news;
  const toggle = (topic: string) =>
    update((latest) => ({
      categories: latest.categories.includes(topic) ? latest.categories.filter((item) => item !== topic) : [...latest.categories, topic],
      answers: withAnswer(latest.answers, 'news', 'done'),
    }));
  return (
    <Question title={r.title} lead={r.lead}>
      <div>
        <p className="mb-2 font-medium">{r.topics}</p>
        <div role="group" aria-label={r.topics} className="flex flex-wrap gap-2">
          {NEWS_TOPICS.map((topic) => (
            <button key={topic} type="button" className="chip h-11 px-4 text-base" aria-pressed={reg.categories.includes(topic)} onClick={() => toggle(topic)}>
              {t.categories[topic]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">{r.allWhenNone}</p>
      </div>
      <Slider
        label={r.balance}
        value={reg.regionBalance}
        min={0}
        max={100}
        step={5}
        ends={[t.remote.estonia, t.remote.world]}
        onCommit={(regionBalance) => update((latest) => ({ regionBalance, answers: withAnswer(latest.answers, 'news', 'done') }))}
      />
      <p className="text-sm text-muted">{r.appliesLater}</p>
    </Question>
  );
}

/** 7. Kell ja välimus: clock style, theme, orientation, and a look at the night view. */
export function LookStep({ reg, update, saveDisplay, night, onNight }: StepContext & { night: boolean; onNight: (on: boolean) => void }) {
  const { t } = useI18n();
  const r = t.register.look;
  return (
    <Question title={r.title} lead={r.lead}>
      <Segmented
        label={r.clock}
        value={reg.clockStyle}
        options={(['splitflap', 'digital', 'analog'] as const).map((value) => ({ value, label: t.remote.clocks[value] }))}
        onChange={(clockStyle) => update({ clockStyle })}
      />
      <Segmented
        label={r.theme}
        value={reg.theme}
        options={(['light', 'dark', 'system'] as const).map((value) => ({ value, label: t.remote.themes[value] }))}
        onChange={(theme) => {
          update({ theme });
          saveDisplay({ theme }).catch(() => undefined);
        }}
      />
      <div>
        <Segmented
          label={r.orientation}
          value={reg.layout}
          options={(['portrait', 'landscape'] as const).map((value) => ({ value, label: r.orientations[value] }))}
          onChange={(layout) => update({ layout })}
        />
        <p className="mt-2 text-sm text-muted">{reg.origin === 'device' ? r.orientationDevice : r.orientationWeb}</p>
      </div>
      <button type="button" className="button-quiet h-11" aria-pressed={night} onClick={() => onNight(!night)}>
        {night ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}
        {night ? r.dayView : r.nightView}
      </button>
    </Question>
  );
}

/** The value after it has stopped changing for `ms` (search waits for a pause in typing). */
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
