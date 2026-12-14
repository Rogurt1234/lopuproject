import { ArrowDown, ArrowUp, GripVertical, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { StopSource } from '../stops/api';
import { prefetchStopPicker, StopPickerDialog } from '../stops/StopPickerDialog';
import { CATEGORY_IDS } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import type { DisplayProfile, ProfilePatch, SceneType } from './api';
import { Block, Segmented, Slider, Toggle } from './controls';

/** Names the profile editor cannot know on its own (from catalogues the session may read), id → label. */
export type ProfileCatalogs = {
  sources: { id: string; name: string }[] | null;
  cities: { id: string; name: string }[] | null;
  stops: Record<string, string>;
};

/** How this session picks stops on the map: its data source, where the map starts, and the owner's home (or null). */
export type StopsSetup = { source: StopSource; start: { lat: number; lon: number } | null; home: { lat: number; lon: number } | null };

type Props = { profile: DisplayProfile; catalogs: ProfileCatalogs; onChange: (patch: ProfilePatch) => void; stops?: StopsSetup };

/**
 * What the wall shows, as the phone edits it: the scenes on a sketch of the screen (switch, drag or move to reorder),
 * speed, theme, brightness, clock and night; then news, markets, weather and buses. Every control sends one partial
 * profile change. Shared by the QR remote (view and full sessions) and the screen's full settings.
 */
export function ProfileEditor({ profile, catalogs, onChange, stops }: Props) {
  return (
    <>
      <ScreenBlock profile={profile} onChange={onChange} />
      <NewsBlock profile={profile} sources={catalogs.sources} onChange={onChange} />
      <MarketsBlock profile={profile} onChange={onChange} />
      <WeatherBlock profile={profile} cities={catalogs.cities} onChange={onChange} />
      <BusesBlock profile={profile} stops={catalogs.stops} onChange={onChange} picker={stops} />
    </>
  );
}

function ScreenBlock({ profile, onChange }: Omit<Props, 'catalogs'>) {
  const { t } = useI18n();
  const r = t.remote;
  const night = profile.nightMode;
  return (
    <Block title={r.screenTitle}>
      <SceneSketch profile={profile} onChange={onChange} />
      <Segmented
        label={r.speed}
        value={profile.speed}
        options={(['calm', 'normal', 'fast'] as const).map((value) => ({ value, label: r.speeds[value] }))}
        onChange={(speed) => onChange({ speed })}
      />
      <Segmented
        label={r.theme}
        value={profile.theme}
        options={(['light', 'dark', 'system'] as const).map((value) => ({ value, label: r.themes[value] }))}
        onChange={(theme) => onChange({ theme })}
      />
      <Slider label={r.brightness} value={profile.dayBrightness} min={5} max={100} live format={(value) => `${value}%`} onCommit={(dayBrightness) => onChange({ dayBrightness })} />
      <Segmented
        label={r.clock}
        value={profile.clockStyle}
        options={(['splitflap', 'digital', 'analog'] as const).map((value) => ({ value, label: r.clocks[value] }))}
        onChange={(clockStyle) => onChange({ clockStyle })}
      />
      <div className="space-y-3">
        <Toggle label={t.devices.night} hint={r.nightHint} checked={night.enabled} onChange={(enabled) => onChange({ nightMode: { enabled } })} />
        {night.enabled && (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <TimeField label={t.devices.nightFrom} value={night.from} onChange={(from) => onChange({ nightMode: { from } })} />
              <TimeField label={t.devices.nightTo} value={night.to} onChange={(to) => onChange({ nightMode: { to } })} />
            </div>
            <Segmented
              label={t.devices.nightBehaviour}
              value={night.behaviour}
              options={(['dim', 'clock-only', 'off'] as const).map((value) => ({ value, label: t.devices.nightBehaviours[value] }))}
              onChange={(behaviour) => onChange({ nightMode: { behaviour } })}
            />
            {night.behaviour === 'dim' && (
              <Slider label={r.nightBrightness} value={night.brightness} min={0} max={100} format={(value) => `${value}%`} onCommit={(brightness) => onChange({ nightMode: { brightness } })} />
            )}
          </>
        )}
      </div>
    </Block>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input id={id} type="time" step={300} className="field w-36" value={value} onChange={(event) => event.target.value && onChange(event.target.value)} />
    </div>
  );
}

/**
 * The scenes on a small picture of the wall: the fixed band on top, the scenes in their order, the corner code at the
 * bottom right. Rows move by dragging the handle or with the arrow buttons; moving one makes the order "mine".
 */
function SceneSketch({ profile, onChange }: Omit<Props, 'catalogs'>) {
  const { t } = useI18n();
  const r = t.remote;
  const list = useRef<HTMLOListElement>(null);
  const [dragging, setDragging] = useState<{ type: SceneType; over: number } | null>(null);
  const scenes = profile.scenes;

  const reorder = (from: number, to: number) => {
    if (from === to || to < 0 || to >= scenes.length) return;
    const next = [...scenes];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    onChange({ scenes: next, sceneOrder: 'fixed' });
  };
  const indexAt = (clientY: number) => {
    const rows = [...(list.current?.children ?? [])];
    const found = rows.findIndex((row) => {
      const box = row.getBoundingClientRect();
      return clientY < box.top + box.height / 2;
    });
    return found === -1 ? rows.length - 1 : found;
  };
  const startDrag = (type: SceneType) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging({ type, over: scenes.findIndex((scene) => scene.type === type) });
  };

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium">{r.scenes}</p>
        <p className="text-xs text-muted">{profile.sceneOrder === 'smart' ? r.orderSmart : r.orderFixed}</p>
      </div>
      <div className="relative mx-auto max-w-sm border-2 border-rule bg-paper p-2" aria-label={r.sketchLabel}>
        <p className="border-b border-rule pb-2 text-center text-xs text-muted">{r.sketchBand}</p>
        <ol ref={list} className="divide-y divide-rule">
          {scenes.map((scene, index) => (
            <li
              key={scene.type}
              className={`flex min-h-12 items-center gap-2 py-1 ${dragging?.type === scene.type ? 'bg-sunken' : ''} ${dragging && dragging.over === index && dragging.type !== scene.type ? 'border-t-2 border-t-accent' : ''}`}
            >
              <button
                type="button"
                className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted"
                aria-label={r.drag(t.devices.sceneNames[scene.type])}
                onPointerDown={startDrag(scene.type)}
                onPointerMove={(event) => dragging && setDragging({ ...dragging, over: indexAt(event.clientY) })}
                onPointerUp={() => {
                  if (dragging) reorder(scenes.findIndex((item) => item.type === dragging.type), dragging.over);
                  setDragging(null);
                }}
                onPointerCancel={() => setDragging(null)}
              >
                <GripVertical aria-hidden="true" className="size-5" />
              </button>
              <div className="min-w-0 flex-1">
                <Toggle
                  label={t.devices.sceneNames[scene.type]}
                  checked={scene.enabled}
                  onChange={(enabled) => onChange({ scenes: scenes.map((item) => (item.type === scene.type ? { ...item, enabled } : item)) })}
                />
              </div>
              <div className="flex shrink-0">
                <button type="button" className="flex size-11 items-center justify-center disabled:opacity-30" aria-label={r.moveUp(t.devices.sceneNames[scene.type])} disabled={index === 0} onClick={() => reorder(index, index - 1)}>
                  <ArrowUp aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  className="flex size-11 items-center justify-center disabled:opacity-30"
                  aria-label={r.moveDown(t.devices.sceneNames[scene.type])}
                  disabled={index === scenes.length - 1}
                  onClick={() => reorder(index, index + 1)}
                >
                  <ArrowDown aria-hidden="true" className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ol>
        <div aria-hidden="true" className="ml-auto mt-2 size-8 border border-rule bg-white" title={r.sketchCorner} />
      </div>
      {profile.sceneOrder === 'fixed' && (
        <button type="button" className="mt-2 text-sm text-accent underline" onClick={() => onChange({ sceneOrder: 'smart' })}>
          {r.useSmartOrder}
        </button>
      )}
    </div>
  );
}

function NewsBlock({ profile, sources, onChange }: { profile: DisplayProfile; sources: ProfileCatalogs['sources']; onChange: Props['onChange'] }) {
  const { t } = useI18n();
  const r = t.remote;
  const news = profile.news;
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  return (
    <Block title={r.newsTitle}>
      <Slider label={r.balance} value={news.regionBalance} min={0} max={100} step={5} ends={[r.estonia, r.world]} onCommit={(regionBalance) => onChange({ news: { regionBalance } })} />
      <ChipGroup
        label={r.categories}
        hint={r.allWhenNone}
        items={CATEGORY_IDS.map((id) => ({ id, label: t.categories[id] }))}
        selected={news.categories}
        onToggle={(id) => onChange({ news: { categories: toggle(news.categories, id) } })}
      />
      {sources ? (
        <ChipGroup
          label={r.sources}
          hint={r.allWhenNone}
          items={sources.map((source) => ({ id: source.id, label: source.name }))}
          selected={news.sources}
          onToggle={(id) => onChange({ news: { sources: toggle(news.sources, id) } })}
        />
      ) : (
        <p className="text-sm text-muted">{r.sourcesSignedIn}</p>
      )}
    </Block>
  );
}

function ChipGroup({ label, hint, items, selected, onToggle }: { label: string; hint: string; items: { id: string; label: string }[]; selected: string[]; onToggle: (id: string) => void }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="text-sm font-medium">
        {label}
      </p>
      <p className="mb-2 text-xs text-muted">{hint}</p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {items.map((item) => (
          <button key={item.id} type="button" className="chip h-11 px-3" aria-pressed={selected.includes(item.id)} onClick={() => onToggle(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const SYMBOL = /^[A-Z0-9.^=-]{1,15}$/;

function MarketsBlock({ profile, onChange }: Omit<Props, 'catalogs'>) {
  const { t } = useI18n();
  const r = t.remote;
  const id = useId();
  const markets = profile.markets;
  const [symbol, setSymbol] = useState('');
  const [invalid, setInvalid] = useState(false);
  const add = () => {
    const value = symbol.trim().toUpperCase();
    if (!SYMBOL.test(value)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setSymbol('');
    if (!markets.watchlist.includes(value)) onChange({ markets: { watchlist: [...markets.watchlist, value] } });
  };
  return (
    <Block title={r.marketsTitle}>
      <div className="space-y-1">
        {(['baltic', 'us', 'eu'] as const).map((key) => (
          <Toggle key={key} label={r.heatmaps[key]} checked={markets.heatmaps[key]} onChange={(on) => onChange({ markets: { heatmaps: { ...markets.heatmaps, [key]: on } } })} />
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">{r.watchlist}</p>
        {markets.watchlist.length === 0 ? (
          <p className="mb-2 text-sm text-muted">{r.watchlistEmpty}</p>
        ) : (
          <ul className="mb-3 flex flex-wrap gap-2">
            {markets.watchlist.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  className="chip h-11 gap-2 px-3 text-ink"
                  aria-label={r.removeSymbol(item)}
                  onClick={() => onChange({ markets: { watchlist: markets.watchlist.filter((entry) => entry !== item) } })}
                >
                  {item}
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <label htmlFor={id} className="sr-only">
            {r.addSymbol}
          </label>
          <input
            id={id}
            className="field w-40 uppercase"
            value={symbol}
            placeholder={r.symbolPlaceholder}
            autoCapitalize="characters"
            autoComplete="off"
            aria-invalid={invalid || undefined}
            onChange={(event) => setSymbol(event.target.value)}
          />
          <button type="submit" className="button">
            {r.add}
          </button>
        </form>
        {invalid && (
          <p role="alert" className="mt-1 text-sm text-dear">
            {r.symbolInvalid}
          </p>
        )}
      </div>
    </Block>
  );
}

function WeatherBlock({ profile, cities, onChange }: { profile: DisplayProfile; cities: ProfileCatalogs['cities']; onChange: Props['onChange'] }) {
  const { t } = useI18n();
  const r = t.remote;
  const id = useId();
  return (
    <Block title={r.weatherTitle}>
      {cities ? (
        <div>
          <label htmlFor={id} className="mb-1 block text-sm font-medium">
            {r.city}
          </label>
          <Select value={profile.weather.cityId} onValueChange={(cityId) => onChange({ weather: { cityId } })}>
            <SelectTrigger id={id}><SelectValue /></SelectTrigger>
            <SelectContent>
              {cities.map((city) => <SelectItem key={city.id} value={city.id}>{city.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <p className="text-sm text-muted">{r.citySignedIn}</p>
      )}
    </Block>
  );
}

function BusesBlock({ profile, stops, onChange, picker }: { profile: DisplayProfile; stops: ProfileCatalogs['stops']; onChange: Props['onChange']; picker?: StopsSetup }) {
  const { t } = useI18n();
  const r = t.remote;
  const favourites = profile.transport.favourites;
  const [open, setOpen] = useState(false);
  // The map (MapLibre) loads in idle time once this block is on the page, so opening the picker is quick.
  useEffect(() => {
    if (picker) prefetchStopPicker();
  }, [picker]);
  return (
    <Block title={r.busesTitle}>
      {favourites.length === 0 ? (
        <p className="text-sm text-muted">{r.noStops}</p>
      ) : (
        <ol className="divide-y divide-rule border-y border-rule">
          {favourites.map((favourite, index) => (
            <li key={`${favourite.stopId}-${favourite.lineId ?? ''}-${favourite.direction ?? ''}`} className="flex min-h-12 items-center gap-3">
              <span className="w-6 text-sm tabular-nums text-muted">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate">{stops[favourite.stopId] ?? r.stopId(favourite.stopId)}</span>
              <button
                type="button"
                className="flex size-11 items-center justify-center"
                aria-label={r.removeStop(stops[favourite.stopId] ?? favourite.stopId)}
                onClick={() => onChange({ transport: { favourites: favourites.filter((_, at) => at !== index) } })}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      )}
      {picker && (
        <>
          <button type="button" className="button-quiet h-11" onClick={() => setOpen(true)}>
            {t.stops.open}
          </button>
          <StopPickerDialog
            open={open}
            onClose={() => setOpen(false)}
            source={picker.source}
            start={picker.start}
            home={picker.home}
            favourites={favourites}
            onChange={(next) => onChange({ transport: { favourites: next } })}
          />
        </>
      )}
    </Block>
  );
}
