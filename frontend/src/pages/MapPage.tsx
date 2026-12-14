import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useQuery } from '@tanstack/react-query';
import type { FeatureCollection } from 'geojson';
import { ChevronRight, Link2, Pause, Play } from 'lucide-react';
import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type LngLatBoundsLike,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { v10, type LayerData, type LayerFeature, type MapLayerInfo } from '../api/v10';
import { PageHeader } from '../components/PageHeader';
import { useI18n } from '../i18n/I18nProvider';
import { localise } from '../i18n/localise';
import { useResolvedDark } from '../lib/theme';
import { prefersReducedMotion } from '../lib/motion';
import { MAP_FLY_MAX_MS } from '../motion/tokens';
import { countryShapes } from '../world/countries';

setWorkerUrl(workerUrl);

/** One muted swatch per layer, in a fixed order; status colours stay reserved for status. */
const SWATCH: Record<string, string> = {
  earthquakes: '#b5651d',
  natural: '#7a8b3c',
  disasters: '#8e5b9a',
  wildfires: '#c0582f',
  'news-events': '#0072ce',
  conflict: '#5f6166',
  'weather-alerts': '#2a8c8c',
  flights: '#6b7bb5',
  ships: '#3c6e91',
  cables: '#6d6a62',
  energy: '#a28a2b',
};
const RANGES = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30 } as const;
type Range = keyof typeof RANGES;
const DEFAULT_LAYERS = ['earthquakes', 'news-events', 'weather-alerts'];
const PLAY_STEP_MS = 1500;

const PALETTE = {
  light: { ocean: '#dde3e6', land: '#f7f6f1', border: '#a9aaa4' },
  dark: { ocean: '#17191d', land: '#2a2c31', border: '#4b4f57' },
};

/**
 * /kaart: the layered world map. Layers by category with legends, counts, timestamps, attribution
 * and disabled states (with the backend's reason); a time range with a timeline histogram that can
 * play through the days; presets; the view, layers and time in the URL ("Kopeeri link"). Server
 * grid cells below zoom 5, individual features above it. An atlas look: muted, no neon.
 */
export default function MapPage() {
  const { t, fmt, lang } = useI18n();
  const [params, setParams] = useSearchParams();
  const dark = useResolvedDark();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState(() => ({
    lat: Number(params.get('lat') ?? 50),
    lon: Number(params.get('lon') ?? 20),
    zoom: Number(params.get('z') ?? 2.2),
  }));
  const [bbox, setBbox] = useState<string | null>(null);
  const [active, setActive] = useState<string[]>(() => (params.get('kihid') ?? DEFAULT_LAYERS.join(',')).split(',').filter(Boolean));
  const [range, setRange] = useState<Range>(() => (params.get('aeg') as Range | null) ?? '24h');
  const [bucket, setBucket] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<LayerFeature | null>(null);
  // Features each active layer has in the current view and time window.
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);

  const layers = useQuery({ queryKey: ['layers'], queryFn: v10.layers, staleTime: 5 * 60_000 });
  const presets = useQuery({ queryKey: ['presets'], queryFn: v10.presets, staleTime: 60 * 60_000 });
  const to = useMemo(() => new Date(), []);
  const from = useMemo(() => new Date(to.getTime() - RANGES[range] * 3_600_000), [to, range]);
  const timeline = useQuery({ queryKey: ['timeline', range], queryFn: () => v10.timeline(from.toISOString(), to.toISOString()) });
  const buckets = timeline.data?.buckets ?? [];
  const span = bucket !== null && buckets[bucket] ? { from: buckets[bucket].from, to: buckets[bucket].to } : { from: from.toISOString(), to: to.toISOString() };

  // The map, once.
  useEffect(() => {
    const element = container.current;
    if (!element) return undefined;
    const palette = PALETTE[dark ? 'dark' : 'light'];
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: element,
        style: {
          version: 8,
          sources: { countries: { type: 'geojson', data: countryShapes() } },
          layers: [
            { id: 'ocean', type: 'background', paint: { 'background-color': palette.ocean } },
            { id: 'land', type: 'fill', source: 'countries', paint: { 'fill-color': palette.land } },
            { id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': palette.border, 'line-width': 0.5 } },
          ],
        },
        center: [view.lon, view.lat],
        zoom: view.zoom,
        maxZoom: 9,
        renderWorldCopies: false,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        reduceMotion: prefersReducedMotion(),
      });
    } catch {
      return undefined;
    }
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    const report = () => {
      const bounds = map.getBounds();
      const west = Math.max(-180, bounds.getWest());
      const east = Math.min(180, bounds.getEast());
      setBbox([west, Math.max(-85, bounds.getSouth()), east, Math.min(85, bounds.getNorth())].map((value) => value.toFixed(2)).join(','));
      const center = map.getCenter();
      setView({ lat: Number(center.lat.toFixed(2)), lon: Number(center.lng.toFixed(2)), zoom: Number(map.getZoom().toFixed(1)) });
    };
    map.on('load', () => {
      setReady(true);
      report();
    });
    map.on('moveend', report);
    return () => {
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // Created once; theme changes repaint below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const palette = PALETTE[dark ? 'dark' : 'light'];
    map.setPaintProperty('ocean', 'background-color', palette.ocean);
    map.setPaintProperty('land', 'fill-color', palette.land);
    map.setPaintProperty('borders', 'line-color', palette.border);
  }, [dark, ready]);

  // URL state, so a view can be shared.
  useEffect(() => {
    const next = new URLSearchParams();
    next.set('lat', String(view.lat));
    next.set('lon', String(view.lon));
    next.set('z', String(view.zoom));
    next.set('kihid', active.join(','));
    next.set('aeg', range);
    setParams(next, { replace: true });
  }, [view, active, range, setParams]);

  // Playing steps through the timeline's buckets.
  useEffect(() => {
    if (!playing || buckets.length === 0) return undefined;
    const timer = setInterval(() => setBucket((value) => (value === null || value >= buckets.length - 1 ? 0 : value + 1)), PLAY_STEP_MS);
    return () => clearInterval(timer);
  }, [playing, buckets.length]);

  const info = layers.data?.layers ?? [];
  const categories = [...new Set(info.map((layer) => layer.category))];

  return (
    <div>
      <PageHeader title={t.map.title} lead={t.map.lead}>
        <button
          type="button"
          className="button-quiet h-9"
          onClick={() => {
            void navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true));
            setTimeout(() => setCopied(false), 2500);
          }}
        >
          <Link2 aria-hidden="true" className="size-4" />
          {copied ? t.map.copied : t.map.copyLink}
        </button>
      </PageHeader>
      <div className="flex flex-wrap gap-1.5 py-3" role="group" aria-label={t.map.presets}>
        {(presets.data?.presets ?? []).map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="chip"
            onClick={() => {
              const [west, south, east, north] = preset.bbox;
              mapRef.current?.fitBounds([[west, south], [east, north]] as LngLatBoundsLike, { duration: prefersReducedMotion() ? 0 : Math.min(1500, MAP_FLY_MAX_MS) });
            }}
          >
            {localise(preset, 'name', lang)}
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside aria-label={t.map.layers} className="order-2 space-y-5 lg:order-1">
          {categories.map((category) => (
            <fieldset key={category}>
              <legend className="mb-1 text-sm font-semibold">{t.onboarding.map.categories[category as keyof typeof t.onboarding.map.categories] ?? category}</legend>
              <ul className="space-y-1">
                {info
                  .filter((layer) => layer.category === category)
                  .map((layer) => (
                    <LayerRow
                      key={layer.id}
                      layer={layer}
                      on={active.includes(layer.id)}
                      count={active.includes(layer.id) ? counts[layer.id] : undefined}
                      onToggle={(on) => setActive((value) => (on ? [...value, layer.id] : value.filter((id) => id !== layer.id)))}
                    />
                  ))}
              </ul>
            </fieldset>
          ))}
        </aside>
        <div className="order-1 min-w-0 space-y-3 lg:order-2">
          <div className="relative h-[60vh] min-h-[360px] overflow-hidden rounded-lg border border-rule">
            <div ref={container} className="globe h-full w-full" role="region" aria-label={t.map.mapLabel} />
            {ready &&
              bbox &&
              active.map((id) => (
                <LayerSource key={id} map={mapRef.current} id={id} bbox={bbox} zoom={Math.round(view.zoom)} from={span.from} to={span.to} onSelect={setSelected} onCount={(count) => setCounts((value) => (value[id] === count ? value : { ...value, [id]: count }))} />
              ))}
            {selected && <FeaturePanel feature={selected} onClose={() => setSelected(null)} />}
          </div>
          <Timeline
            range={range}
            onRange={(value) => {
              setRange(value);
              setBucket(null);
              setPlaying(false);
            }}
            buckets={buckets}
            active={active}
            bucket={bucket}
            onBucket={setBucket}
            playing={playing}
            onPlay={setPlaying}
          />
          <p className="text-xs text-muted">{t.map.windowLabel(fmt.stamp(span.from), fmt.stamp(span.to))}</p>
          <details className="group text-xs text-muted">
            <summary className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-sm hover:text-ink">
              <ChevronRight aria-hidden="true" className="size-3.5 transition-transform group-open:rotate-90" />
              {t.overview.sources}
            </summary>
            <ul className="mt-1 space-y-1 pl-5">
              <li>{t.world.mapCredit}</li>
              {info.map((layer) => {
                const reason = layer.unavailableReasons[0];
                return (
                  <li key={layer.id}>
                    <span className="text-ink">{localise(layer, 'name', lang)}</span>: {layer.attribution}
                    {reason && <> · {localise(reason, 'message', lang)}</>}
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      </div>
    </div>
  );
}

function LayerRow({
  layer,
  on,
  count,
  onToggle,
}: {
  layer: MapLayerInfo;
  on: boolean;
  count: number | undefined;
  onToggle: (on: boolean) => void;
}) {
  const { lang, fmt } = useI18n();
  const reason = layer.unavailableReasons[0];
  const message = reason ? localise(reason, 'message', lang) : '';
  return (
    <li>
      <label title={message || undefined} className={`flex min-h-8 items-center gap-2 text-sm ${layer.available ? '' : 'text-muted'}`}>
        <input type="checkbox" className="size-4 accent-[rgb(var(--accent))]" checked={on && layer.available} disabled={!layer.available} onChange={(event) => onToggle(event.target.checked)} />
        <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-sm" style={{ backgroundColor: SWATCH[layer.id] ?? '#6d6a62' }} />
        <span className="min-w-0">
          {localise(layer, 'name', lang)}
          {count !== undefined && (
            <span className="ml-1.5 text-xs tabular-nums text-muted">{fmt.number(count, 0)}</span>
          )}
          {/* Why a layer is off, and every licence, are under "Allikad" below the map. */}
          {!layer.available && message && <span className="sr-only">: {message}</span>}
        </span>
      </label>
    </li>
  );
}

/** One layer's data for the current view: polygons (grid cells, areas), lines and points. */
function LayerSource({
  map,
  id,
  bbox,
  zoom,
  from,
  to,
  onSelect,
  onCount,
}: {
  map: MapLibreMap | null;
  id: string;
  bbox: string;
  zoom: number;
  from: string;
  to: string;
  onSelect: (feature: LayerFeature) => void;
  onCount: (count: number) => void;
}) {
  const { t, fmt } = useI18n();
  const [debounced, setDebounced] = useState({ bbox, zoom, from, to });
  useEffect(() => {
    const timer = setTimeout(() => setDebounced({ bbox, zoom, from, to }), 400);
    return () => clearTimeout(timer);
  }, [bbox, zoom, from, to]);
  const data = useQuery({
    queryKey: ['layer', id, debounced],
    queryFn: () => v10.layer(id, debounced),
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
  const select = useRef(onSelect);
  select.current = onSelect;
  // MapLibre flattens nested properties on click, so the panel reads the original feature by id.
  const latest = useRef<LayerData | undefined>(undefined);
  latest.current = data.data;

  useEffect(() => {
    if (!map) return undefined;
    const colour = SWATCH[id] ?? '#6d6a62';
    map.addSource(`l-${id}`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'id' });
    map.addLayer({ id: `l-${id}-fill`, type: 'fill', source: `l-${id}`, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': colour, 'fill-opacity': ['interpolate', ['linear'], ['coalesce', ['get', 'count'], 1], 1, 0.15, 50, 0.45] } });
    map.addLayer({ id: `l-${id}-line`, type: 'line', source: `l-${id}`, filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': colour, 'line-width': 1.5 } });
    map.addLayer({
      id: `l-${id}-point`,
      type: 'circle',
      source: `l-${id}`,
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-color': colour,
        'circle-radius': ['interpolate', ['linear'], ['coalesce', ['get', 'severity'], 30], 0, 3, 100, 8],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1,
        'circle-opacity': 0.9,
      },
    });
    const click = (event: MapLayerMouseEvent) => {
      const feature = event.features?.[0];
      if (!feature) return;
      const featureId = String(feature.properties?.id ?? '');
      const original = latest.current?.features.find((entry) => entry.properties.id === featureId);
      if (original) select.current(original);
    };
    const ids = [`l-${id}-fill`, `l-${id}-point`, `l-${id}-line`];
    ids.forEach((layer) => map.on('click', layer, click));
    return () => {
      ids.forEach((layer) => {
        map.off('click', layer, click);
        if (map.getLayer(layer)) map.removeLayer(layer);
      });
      if (map.getSource(`l-${id}`)) map.removeSource(`l-${id}`);
    };
  }, [map, id]);

  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>(`l-${id}`);
    if (!source || !data.data) return;
    // Layer-specific counts live in `data`; lift them so the fill opacity can scale with them.
    const collection: FeatureCollection = {
      type: 'FeatureCollection',
      features: data.data.features.map((entry) => ({
        type: 'Feature',
        id: entry.id,
        geometry: entry.geometry,
        properties: { ...entry.properties, count: typeof entry.properties.data.count === 'number' ? entry.properties.data.count : null },
      })),
    };
    source.setData(collection);
  }, [map, id, data.data]);

  const total = data.data ? (data.data.total ?? data.data.features.length) : undefined;
  const report = useRef(onCount);
  report.current = onCount;
  useEffect(() => {
    if (total !== undefined) report.current(total);
  }, [total]);

  const meta = data.data as (LayerData & { rendering?: { mode: string } }) | undefined;
  if (!meta?.truncated) return null;
  return (
    <p className="absolute bottom-2 right-2 z-10 bg-paper/90 px-2 py-1 text-xs" role="status">
      {t.map.partial(id, fmt.number(meta.total ?? 0, 0))}
    </p>
  );
}

function FeaturePanel({ feature, onClose }: { feature: LayerFeature; onClose: () => void }) {
  const { t, fmt } = useI18n();
  const props = feature.properties;
  const count = props.data.count;
  return (
    <aside aria-label={props.title || t.map.feature} className="absolute inset-y-2 left-2 z-10 w-72 max-w-[calc(100%-1rem)] overflow-y-auto rounded-lg border border-rule bg-paper shadow-sm p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="font-serif text-base font-semibold leading-snug">{props.title || t.map.feature}</p>
        <button type="button" className="text-muted hover:text-ink" onClick={onClose} aria-label={t.map.closeFeature}>
          ×
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted">{t.map.started}</dt>
        <dd>{fmt.stamp(props.startedAt)}</dd>
        <dt className="text-muted">{t.map.updated}</dt>
        <dd>{fmt.stamp(props.updatedAt)}</dd>
        <dt className="text-muted">{t.map.severity}</dt>
        <dd className="tabular-nums">{fmt.number(props.severity, 0)}</dd>
        {typeof count === 'number' && (
          <>
            <dt className="text-muted">{t.map.count}</dt>
            <dd className="tabular-nums">{fmt.number(count, 0)}</dd>
          </>
        )}
      </dl>
      {props.sourceUrl && (
        <a href={props.sourceUrl} className="mt-2 inline-block text-xs text-accent underline" rel="noreferrer">
          {props.source || t.map.source}
        </a>
      )}
    </aside>
  );
}

/** Counts per bucket for the active layers, as bars; a bucket can be picked or played through. */
function Timeline({
  range,
  onRange,
  buckets,
  active,
  bucket,
  onBucket,
  playing,
  onPlay,
}: {
  range: Range;
  onRange: (range: Range) => void;
  buckets: { from: string; to: string; counts: Record<string, number> }[];
  active: string[];
  bucket: number | null;
  onBucket: (index: number | null) => void;
  playing: boolean;
  onPlay: (playing: boolean) => void;
}) {
  const { t, fmt } = useI18n();
  const totals = buckets.map((item) => active.reduce((sum, id) => sum + (item.counts[id] ?? 0), 0));
  const max = Math.max(1, ...totals);
  const first = buckets[0];
  const last = buckets.at(-1);
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div role="group" aria-label={t.map.range} className="flex">
        {(Object.keys(RANGES) as Range[]).map((value) => (
          <button key={value} type="button" className="chip -ml-px first:ml-0" aria-pressed={range === value} onClick={() => onRange(value)}>
            {t.map.ranges[value]}
          </button>
        ))}
      </div>
      <button type="button" className="button-quiet h-8 w-8 px-0" aria-label={playing ? t.map.pause : t.map.play} aria-pressed={playing} onClick={() => onPlay(!playing)} disabled={buckets.length < 2}>
        {playing ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
      </button>
      <div className="min-w-[12rem] flex-1">
        <ol className="flex h-10 items-end gap-px border-b border-rule" aria-label={t.map.timeline}>
          {buckets.map((item, index) => (
            <li key={item.from} className="flex h-full flex-1 items-end">
              <button
                type="button"
                // An empty bucket is a hairline on the axis, so only real counts make bars.
                className={`w-full ${bucket === index ? 'bg-accent' : (totals[index] ?? 0) === 0 ? 'bg-rule' : 'bg-ink/40 hover:bg-ink/60'}`}
                style={{ height: (totals[index] ?? 0) === 0 ? '2px' : `${Math.max(10, ((totals[index] ?? 0) / max) * 100)}%` }}
                aria-label={t.map.bucket(fmt.stamp(item.from), totals[index] ?? 0)}
                aria-pressed={bucket === index}
                onClick={() => onBucket(bucket === index ? null : index)}
              />
            </li>
          ))}
        </ol>
        {first && last && (
          <p className="mt-1 flex justify-between text-[11px] tabular-nums text-muted">
            <span>{fmt.stamp(first.from)}</span>
            <span>{t.map.peak(fmt.number(max, 0))}</span>
            <span>{fmt.stamp(last.to)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
