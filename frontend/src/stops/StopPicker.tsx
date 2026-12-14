import { apiUrl } from '../api/client';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, LocateFixed, Navigation, Star, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { useResolvedDark } from '../lib/theme';
import { mapArchive, type GeoResults, type KnownStop, type StopDetail, type StopFavourite, type StopLine, type StopSource } from './api';
import { boundsAround } from './geometry';
import { DepartureBoard, type BoardStop } from './Board';
import { StopMap, type MapView } from './StopMap';

/** Tallinn's centre: the start when nothing else is known. */
const TALLINN = { lat: 59.437, lon: 24.7536, zoom: 14 };
const MAX_STOPS = 25;
const SEARCH_MIN = 4;
const SEARCH_PAUSE_MS = 500;
const DETAIL_REFRESH_MS = 30_000;
const MODE_CLASS: Record<StopLine['mode'], string> = { bus: 'bg-series-1', tram: 'bg-series-2', trolley: 'bg-series-3', train: 'bg-series-5' };

export type StopPickerProps = {
  source: StopSource;
  favourites: StopFavourite[];
  onChange: (favourites: StopFavourite[]) => void;
  /** Where to start: the owner's home or city; null centres on the chosen stops (a QR session), else Tallinn. */
  start: { lat: number; lon: number } | null;
  /** The owner's consented home: its marker, walking rings and walking times. Null for scans and registration. */
  home: { lat: number; lon: number } | null;
  /** Departures already fetched by the host, such as a saved draft's preview. */
  previewStops?: BoardStop[];
  /** Stop names the host already knows (e.g. from a draft preview). */
  names?: KnownStop[];
  onClose: () => void;
};

/**
 * Picking favourite stops on a map: search addresses, places and stops, or use the device's location; tap a stop for
 * its card (direction, lines, the next departures, walking time); "Lisa lemmikuks" stars it with its order number.
 * Beside the map (below it on a phone): the chosen stops in order and the departure board as the wall will show it.
 * "Lähimad peatused" is the same in a list, for keyboards and screen readers.
 */
export default function StopPicker({ source, favourites, onChange, start, home, previewStops = [], names = [], onClose }: StopPickerProps) {
  const { t } = useI18n();
  const s = t.stops;
  const dark = useResolvedDark();
  const archive = useQuery({ queryKey: ['map-estonia'], queryFn: mapArchive, staleTime: 60 * 60_000, retry: 1 });
  const [known, setKnown] = useState(() => new Map(names.map((stop) => [stop.id, stop])));
  const [selected, setSelected] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ lat: number; lon: number; zoom: number; at: number } | null>(null);
  const [center, setCenter] = useState<{ lat: number; lon: number }>(start ?? TALLINN);
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const centreOn = (point: { lat: number; lon: number }, zoom: number) => {
    setCenter(point);
    setFocus({ ...point, zoom, at: Date.now() });
  };
  const learn = (stops: KnownStop[]) =>
    setKnown((before) => {
      if (stops.every((stop) => before.has(stop.id))) return before;
      const next = new Map(before);
      stops.forEach((stop) => next.set(stop.id, stop));
      return next;
    });

  // Names and places of the chosen stops (an account reads them; other sessions know them from search).
  const details = useQueries({
    queries: [...new Set(favourites.map((favourite) => favourite.stopId))].map((id) => ({
      queryKey: ['stop-detail', source.id, id],
      queryFn: () => (source.detail ? source.detail(id) : Promise.reject(new Error('no detail'))),
      enabled: Boolean(source.detail),
      staleTime: DETAIL_REFRESH_MS,
      refetchInterval: DETAIL_REFRESH_MS,
    })),
  });
  const detailStops = details.flatMap((result) => (result.data ? [result.data.stop] : []));
  useEffect(() => {
    if (detailStops.length) learn(detailStops.map((stop) => ({ ...stop })));
    // A new list of loaded stops only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailStops.map((stop) => stop.id).join(',')]);

  const view: MapView = useMemo(() => {
    if (start) return { ...start, zoom: 15 };
    const bounds = boundsAround(favourites.flatMap((favourite) => {
      const stop = known.get(favourite.stopId);
      return stop ? [stop] : [];
    }));
    return bounds ? { bounds } : TALLINN;
    // The starting view is decided once, when the map is built.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, known.size > 0]);

  /** Each stop once (the contract): a new choice for a starred stop replaces its line and direction in place. */
  const put = (entry: StopFavourite) => {
    const at = favourites.findIndex((item) => item.stopId === entry.stopId);
    if (at === -1 && favourites.length >= MAX_STOPS) return;
    onChange(at === -1 ? [...favourites, entry] : favourites.map((item, index) => (index === at ? entry : item)));
  };
  const removeStop = (stopId: string) => onChange(favourites.filter((item) => item.stopId !== stopId));
  // The PMTiles protocol appends tile paths to this address, so it carries no query string (the plain URL is cached for a day).
  const archiveUrl = archive.data?.available ? new URL(archive.data.url, apiUrl('/')).href : null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-paper">
      <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
        <h2 className="min-w-0 flex-1 font-serif text-xl font-semibold">{s.title}</h2>
        <button type="button" className="button" onClick={onClose}>
          {s.done}
        </button>
      </div>
      <div className="space-y-2 border-b border-rule px-4 py-3">
        <SearchBox
          source={source}
          onStop={(stop) => {
            learn([stop]);
            setSelected(stop.id);
            centreOn({ lat: stop.lat, lon: stop.lon }, 17);
          }}
          onPlace={(place) => centreOn(place, 16)}
        />
        <div className="flex flex-wrap gap-2">
          <LocateButton onLocate={(lat, lon) => centreOn({ lat, lon }, 16)} />
          {source.nearby && (
            <button type="button" className="button-quiet h-11" aria-expanded={nearbyOpen} onClick={() => setNearbyOpen((open) => !open)}>
              {s.nearby}
            </button>
          )}
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(10rem,40dvh)_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_22rem] md:grid-rows-1">
        <div className="relative min-h-0">
          {archive.isPending ? null : (
            <StopMap
              source={source}
              archive={{ url: archiveUrl, attribution: archive.data?.attribution ?? null, licenseUrl: archive.data?.licenseUrl ?? null }}
              dark={dark}
              view={view}
              focus={focus}
              favourites={favourites}
              known={known}
              home={home}
              selected={selected}
              onSelect={setSelected}
              onStops={learn}
              onCenter={setCenter}
            />
          )}
          {!source.viewport && <p className="pointer-events-none absolute inset-x-3 top-3 bg-paper/95 p-2 text-sm text-muted">{s.searchOnly}</p>}
        </div>
        <aside className="min-h-0 space-y-6 overflow-y-auto border-t border-rule p-4 md:border-l md:border-t-0" aria-label={s.panelLabel}>
          {selected && (
            <StopCard
              key={selected}
              source={source}
              stop={known.get(selected) ?? null}
              stopId={selected}
              previewStop={previewStops.find((stop) => stop.id === selected)}
              favourites={favourites}
              showWalking={Boolean(home)}
              onPut={put}
              onRemove={() => removeStop(selected)}
              onClose={() => setSelected(null)}
            />
          )}
          {nearbyOpen && source.nearby && <Nearby source={source} center={center} favourites={favourites} onOpen={(stop) => { learn([stop]); setSelected(stop.id); }} onAdd={(stopId) => put({ stopId })} />}
          <Chosen favourites={favourites} known={known} details={details.flatMap((result) => (result.data ? [result.data] : []))} onChange={onChange} onOpen={setSelected} />
          <section aria-labelledby="stop-preview">
            <h3 id="stop-preview" className="mb-2 text-sm font-medium">
              {s.previewTitle}
            </h3>
            <BoardPreview
              favourites={favourites}
              details={details.flatMap((result) => (result.data ? [result.data] : []))}
              known={known}
              previewStops={previewStops}
              pending={previewStops.length > 0 || !source.detail || details.some((result) => result.isPending)}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

const same = (a: StopFavourite, b: StopFavourite) => a.stopId === b.stopId && a.lineId === b.lineId && a.direction === b.direction;

type Option = { key: string; kind: 'address' | 'place' | 'stop'; label: string; detail: string | null; lat: number; lon: number; stop?: KnownStop };

/** One field for addresses, places and stop names, grouped; arrows move, Enter picks, Escape closes. */
function SearchBox({ source, onStop, onPlace }: { source: StopSource; onStop: (stop: KnownStop) => void; onPlace: (place: { lat: number; lon: number }) => void }) {
  const { t } = useI18n();
  const s = t.stops;
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // Nothing is highlighted until the first arrow press (then the first option).
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const value = text.trim();
    if (value.length < SEARCH_MIN) return undefined;
    const timer = setTimeout(() => setQuery(value), SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const results = useQuery({
    queryKey: ['stop-search', source.id, query],
    queryFn: ({ signal }) => source.search(query, signal),
    enabled: query.length >= SEARCH_MIN,
    staleTime: 60_000,
  });
  const options = useMemo(() => optionsOf(results.data), [results.data]);
  const pick = (option: Option | undefined) => {
    if (!option) return;
    setOpen(false);
    if (option.stop) onStop(option.stop);
    else onPlace(option);
  };
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (open && options[active]) pick(options[active]);
      else if (text.trim().length >= SEARCH_MIN) {
        setQuery(text.trim());
        setOpen(true);
      }
    } else if (event.key === 'Escape') setOpen(false);
  };
  const groups: { kind: Option['kind']; title: string }[] = [
    { kind: 'stop', title: s.groups.stops },
    { kind: 'address', title: s.groups.addresses },
    { kind: 'place', title: s.groups.places },
  ];
  const showList = open && query.length >= SEARCH_MIN && (options.length > 0 || results.isSuccess);
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {s.searchLabel}
      </label>
      <input
        id={id}
        className="field"
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showList && options[active] ? `${id}-${options[active]?.key}` : undefined}
        placeholder={s.searchPlaceholder}
        value={text}
        autoComplete="off"
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
      />
      {showList && (
        <div id={`${id}-list`} role="listbox" aria-label={s.searchLabel} className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-rule bg-paper shadow-sm">
          {options.length === 0 && <p className="p-3 text-sm text-muted">{s.noResults}</p>}
          {groups.map((group) => {
            const items = options.filter((option) => option.kind === group.kind);
            if (items.length === 0) return null;
            return (
              <div key={group.kind} role="group" aria-label={group.title}>
                <p aria-hidden="true" className="bg-sunken px-3 py-1 text-xs font-medium text-muted">
                  {group.title}
                </p>
                {items.map((option) => {
                  const index = options.indexOf(option);
                  return (
                    <div
                      key={option.key}
                      id={`${id}-${option.key}`}
                      role="option"
                      aria-selected={index === active}
                      className={`cursor-pointer px-3 py-2 ${index === active ? 'bg-sunken' : 'hover:bg-sunken'}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(option)}
                    >
                      <span className="block">{option.label}</span>
                      {option.stop && source.street ? (
                        <StopStreet source={source} stop={option.stop} className="block text-xs text-muted" />
                      ) : (
                        option.detail && <span className="block text-xs text-muted">{option.detail}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
          {results.data?.attribution && (
            <p className="border-t border-rule px-3 py-1 text-xs text-muted">
              <a href={results.data.attribution.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                {results.data.attribution.name}
              </a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** A stop result's street and code, so stops of the same name (often the two sides of a road) can be told apart. */
function StopStreet({ source, stop, className }: { source: StopSource; stop: KnownStop; className: string }) {
  const street = useQuery({
    queryKey: ['stop-street', source.id, stop.id],
    queryFn: () => source.street?.(stop.lat, stop.lon) ?? null,
    staleTime: Infinity,
    retry: false,
  });
  const parts = [street.data?.split(',')[0], stop.code].filter(Boolean);
  return <span className={className}>{parts.length > 0 ? parts.join(' · ') : '\u00a0'}</span>;
}

function optionsOf(data: GeoResults | undefined): Option[] {
  if (!data) return [];
  return [
    ...data.stops.map((stop) => ({ key: `s-${stop.id}`, kind: 'stop' as const, label: stop.name, detail: stop.code, lat: stop.lat, lon: stop.lon, stop })),
    ...data.addresses.map((hit) => ({ key: `a-${hit.id}`, kind: 'address' as const, label: hit.label, detail: hit.municipality, lat: hit.lat, lon: hit.lon })),
    ...data.places.map((hit) => ({ key: `p-${hit.id}`, kind: 'place' as const, label: hit.label, detail: hit.municipality, lat: hit.lat, lon: hit.lon })),
  ];
}

function LocateButton({ onLocate }: { onLocate: (lat: number, lon: number) => void }) {
  const { t } = useI18n();
  const [problem, setProblem] = useState(false);
  if (!('geolocation' in navigator)) return null;
  return (
    <>
      <button
        type="button"
        className="button-quiet h-11"
        onClick={() =>
          navigator.geolocation.getCurrentPosition(
            (position) => {
              setProblem(false);
              onLocate(position.coords.latitude, position.coords.longitude);
            },
            () => setProblem(true),
            { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
          )
        }
      >
        <LocateFixed aria-hidden="true" className="size-4" />
        {t.stops.useLocation}
      </button>
      {problem && (
        <p role="alert" className="basis-full text-sm text-dear">
          {t.stops.locationFailed}
        </p>
      )}
    </>
  );
}

/** One stop: where its lines go, the next three departures, walking time (owner), and starring it. */
function StopCard({
  source,
  stop,
  stopId,
  previewStop,
  favourites,
  showWalking,
  onPut,
  onRemove,
  onClose,
}: {
  source: StopSource;
  stop: KnownStop | null;
  stopId: string;
  previewStop?: BoardStop;
  favourites: StopFavourite[];
  showWalking: boolean;
  onPut: (entry: StopFavourite) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { t, fmt } = useI18n();
  const s = t.stops;
  const detail = useQuery({
    queryKey: ['stop-detail', source.id, stopId],
    queryFn: () => (source.detail ? source.detail(stopId) : Promise.reject(new Error('no detail'))),
    enabled: Boolean(source.detail),
    refetchInterval: DETAIL_REFRESH_MS,
  });
  const current = favourites.find((favourite) => favourite.stopId === stopId) ?? null;
  const [choice, setChoice] = useState<StopFavourite>(current ?? { stopId });
  const data = detail.data;
  const name = data?.stop.name ?? stop?.name ?? stopId;
  const code = data?.stop.code ?? stop?.code ?? null;
  const starred = current !== null;
  const next = data
    ? data.lines
        .flatMap((line) => line.departures)
        .sort((a, b) => Date.parse(a.realtimeAt ?? a.scheduledAt) - Date.parse(b.realtimeAt ?? b.scheduledAt))
        .slice(0, 3)
    : previewStop?.departures.slice(0, 3) ?? [];
  return (
    <section aria-labelledby="stop-card" className="space-y-3 rounded-lg border border-rule p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 id="stop-card" className="font-serif text-xl font-semibold leading-tight">
            {name}
          </h3>
          {!data && stop && source.street ? (
            <StopStreet source={source} stop={stop} className="block text-sm text-muted" />
          ) : (
            code && <p className="text-sm text-muted">{s.code(code)}</p>
          )}
        </div>
        <button type="button" className="flex size-11 items-center justify-center" aria-label={s.closeCard} onClick={onClose}>
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      {showWalking && data?.walking?.minutes != null && (
        <p className="text-sm">{s.walking(data.walking.minutes + data.walking.weatherExtraMinutes)}</p>
      )}
      {data && data.lines.length > 0 && (
        <div className="space-y-2" role="radiogroup" aria-label={s.linesTitle}>
          <p className="text-sm font-medium">{s.linesTitle}</p>
          <button type="button" role="radio" aria-checked={same(choice, { stopId })} className="chip h-11 px-3" onClick={() => setChoice({ stopId })}>
            {s.allLines}
          </button>
          <ul className="space-y-2">
            {data.lines.map((line) => (
              <li key={line.id} className="space-y-1">
                <p className="flex items-center gap-2">
                  <span className={`inline-flex min-w-10 justify-center px-1.5 py-0.5 text-sm font-semibold text-white ${MODE_CLASS[line.mode]}`}>{line.label}</span>
                  <span className="min-w-0 truncate text-sm">{line.destinations.join(' · ')}</span>
                </p>
                <div className="flex flex-wrap gap-2 pl-1">
                  {line.directions.slice(0, 2).map((direction, index) => {
                    const entry: StopFavourite = { stopId, lineId: line.id, direction: index === 0 ? 0 : 1 };
                    return (
                      <button key={direction.id} type="button" role="radio" aria-checked={same(choice, entry)} className="chip h-11 gap-1.5 px-3" onClick={() => setChoice(entry)}>
                        {direction.bearingDegrees !== null && (
                          <Navigation aria-hidden="true" className="size-4" style={{ transform: `rotate(${direction.bearingDegrees}deg)` }} />
                        )}
                        {direction.label}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {next.length > 0 && (
        <div>
          <p className="text-sm font-medium">{s.nextTitle}</p>
          <ul className="divide-y divide-rule text-sm">
            {next.map((departure) => (
              <li key={`${departure.lineId}-${departure.scheduledAt}`} className="flex gap-3 py-1.5">
                <span className="w-10 font-semibold">{departure.route}</span>
                <span className="min-w-0 flex-1 truncate">{departure.headsign}</span>
                <span className="tabular-nums">{departure.minutesUntil <= 0 ? s.now : s.inMinutes(departure.minutesUntil)}</span>
                {departure.isRealtime && <span className="sr-only">{s.realtime}</span>}
              </li>
            ))}
          </ul>
          {data && <p className="mt-1 text-xs text-muted">{s.updated(fmt.time(data.updatedAt))}</p>}
        </div>
      )}
      {starred ? (
        <div className="flex flex-wrap gap-2">
          {current && !same(current, choice) && (
            <button type="button" className="button" onClick={() => onPut(choice)}>
              {s.update}
            </button>
          )}
          <button type="button" className="button-quiet h-11" onClick={onRemove}>
            {s.unstar}
          </button>
        </div>
      ) : (
        <button type="button" className="button" onClick={() => onPut(choice)}>
          <Star aria-hidden="true" className="size-4" />
          {s.star}
        </button>
      )}
    </section>
  );
}

/** The chosen stops in order: the wall shows them in this order. Drag, or move with the arrows. */
function Chosen({
  favourites,
  known,
  details,
  onChange,
  onOpen,
}: {
  favourites: StopFavourite[];
  known: Map<string, KnownStop>;
  details: StopDetail[];
  onChange: (next: StopFavourite[]) => void;
  onOpen: (stopId: string) => void;
}) {
  const { t } = useI18n();
  const s = t.stops;
  const stops = [...new Set(favourites.map((favourite) => favourite.stopId))];
  const list = useRef<HTMLOListElement>(null);
  const [dragging, setDragging] = useState<{ stopId: string; over: number } | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= stops.length || from === to) return;
    const order = [...stops];
    const [moved] = order.splice(from, 1);
    if (!moved) return;
    order.splice(to, 0, moved);
    onChange(order.flatMap((stopId) => favourites.filter((favourite) => favourite.stopId === stopId)));
  };
  const indexAt = (y: number) => {
    const rows = [...(list.current?.children ?? [])];
    const found = rows.findIndex((row) => y < row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2);
    return found === -1 ? rows.length - 1 : found;
  };
  return (
    <section aria-labelledby="chosen-stops">
      <h3 id="chosen-stops" className="mb-2 text-sm font-medium">
        {s.chosenTitle(stops.length, MAX_STOPS)}
      </h3>
      {stops.length === 0 ? (
        <p className="text-sm text-muted">{s.chosenEmpty}</p>
      ) : (
        <ol ref={list} className="divide-y divide-rule border-y border-rule">
          {stops.map((stopId, index) => {
            const stop = known.get(stopId);
            const favourite = favourites.find((item) => item.stopId === stopId);
            const line = favourite?.lineId ? details.find((detail) => detail.stop.id === stopId)?.lines.find((item) => item.id === favourite.lineId) : undefined;
            const direction = line && favourite?.direction !== undefined ? line.directions[favourite.direction] : undefined;
            return (
              <li key={stopId} className={`flex min-h-12 items-center gap-1 ${dragging?.stopId === stopId ? 'bg-sunken' : ''}`}>
                <button
                  type="button"
                  className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-sm font-semibold"
                  aria-label={s.drag(stop?.name ?? stopId)}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDragging({ stopId, over: index });
                  }}
                  onPointerMove={(event) => dragging && setDragging({ ...dragging, over: indexAt(event.clientY) })}
                  onPointerUp={() => {
                    if (dragging) move(stops.indexOf(dragging.stopId), dragging.over);
                    setDragging(null);
                  }}
                  onPointerCancel={() => setDragging(null)}
                >
                  ★{index + 1}
                </button>
                <button type="button" className="min-w-0 flex-1 truncate py-2 text-left" onClick={() => onOpen(stopId)}>
                  {stop?.name ?? s.stopId(stopId)}
                  {favourite?.lineId && <span className="block text-xs text-muted">{line ? s.oneLine(line.label, direction?.label ?? null) : s.someLine}</span>}
                </button>
                <button type="button" className="flex size-11 items-center justify-center disabled:opacity-30" aria-label={s.moveUp(stop?.name ?? stopId)} disabled={index === 0} onClick={() => move(index, index - 1)}>
                  <ArrowUp aria-hidden="true" className="size-4" />
                </button>
                <button type="button" className="flex size-11 items-center justify-center disabled:opacity-30" aria-label={s.moveDown(stop?.name ?? stopId)} disabled={index === stops.length - 1} onClick={() => move(index, index + 1)}>
                  <ArrowDown aria-hidden="true" className="size-4" />
                </button>
                <button type="button" className="flex size-11 items-center justify-center" aria-label={s.remove(stop?.name ?? stopId)} onClick={() => onChange(favourites.filter((favourite) => favourite.stopId !== stopId))}>
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** The same choices as the map, as a list of the stops nearest to the map's centre. */
function Nearby({ source, center, favourites, onOpen, onAdd }: { source: StopSource; center: { lat: number; lon: number }; favourites: StopFavourite[]; onOpen: (stop: KnownStop) => void; onAdd: (stopId: string) => void }) {
  const { t } = useI18n();
  const s = t.stops;
  const lat = Math.round(center.lat * 1000) / 1000;
  const lon = Math.round(center.lon * 1000) / 1000;
  const nearby = useQuery({ queryKey: ['stops-nearby', lat, lon], queryFn: () => (source.nearby ? source.nearby(lat, lon) : Promise.reject(new Error('no nearby'))), enabled: Boolean(source.nearby) });
  return (
    <section aria-labelledby="nearby-stops">
      <h3 id="nearby-stops" className="mb-2 text-sm font-medium">
        {s.nearby}
      </h3>
      {nearby.isPending ? (
        <p className="text-sm text-muted">{s.loading}</p>
      ) : !nearby.data?.available ? (
        <p className="text-sm text-muted">{s.nearbyUnavailable}</p>
      ) : nearby.data.stops.length === 0 ? (
        <p className="text-sm text-muted">{s.nearbyEmpty}</p>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule">
          {nearby.data.stops.map((stop) => {
            const starred = favourites.some((favourite) => favourite.stopId === stop.id);
            return (
              <li key={stop.id} className="flex min-h-12 items-center gap-2 py-1">
                <button type="button" className="min-w-0 flex-1 py-1 text-left" onClick={() => onOpen(stop)}>
                  <span className="block truncate">{stop.name}</span>
                  <span className="block text-xs text-muted">
                    {[stop.code, s.distance(Math.round(stop.distanceMeters)), stop.lines.map((line) => line.shortName).join(', ')].filter(Boolean).join(' · ')}
                  </span>
                </button>
                {!starred && (
                  <button type="button" className="button-quiet h-11 shrink-0" onClick={() => onAdd(stop.id)}>
                    {s.add}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The departure board as the wall shows it: per chosen stop, the next departures of its chosen lines. */
function BoardPreview({ favourites, details, known, previewStops, pending }: {
  favourites: StopFavourite[];
  details: StopDetail[];
  known: Map<string, KnownStop>;
  previewStops: BoardStop[];
  pending: boolean;
}) {
  const stops = [...new Set(favourites.map((favourite) => favourite.stopId))].flatMap((id) => {
    const detail = details.find((item) => item.stop.id === id);
    if (!detail) {
      const current = previewStops.find((stop) => stop.id === id);
      if (current) return [current];
      const stop = known.get(id);
      return stop ? [{ id, name: stop.name, departures: [], pending }] : [];
    }
    const filters = favourites.filter((favourite) => favourite.stopId === id && favourite.lineId);
    const departures = detail.lines
      .filter((line) => filters.length === 0 || filters.some((filter) => filter.lineId === line.id))
      .flatMap((line) => line.departures)
      .sort((x, y) => Date.parse(x.realtimeAt ?? x.scheduledAt) - Date.parse(y.realtimeAt ?? y.scheduledAt));
    return [{ id, name: detail.stop.name, departures }];
  });
  return <DepartureBoard stops={stops} />;
}
