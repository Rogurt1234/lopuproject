import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import type { WorldEvent } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { prefersReducedMotion, useDocumentVisible, useReducedMotion } from '../lib/motion';
import { useResolvedDark } from '../lib/theme';
import { runFrames } from '../motion/frames';
import { MAP_FLY_MAX_MS, RING_REPEATS } from '../motion/tokens';
import { countryShapes } from './countries';

setWorkerUrl(workerUrl);

/** A muted atlas in each theme: low detail, borders only, no imagery, one accent for markers. */
type Palette = {
  space: string;
  ocean: string;
  land: string;
  border: string;
  highlight: string;
  highlightFill: string;
  marker: string;
  breaking: string;
  credit: string;
};
const PALETTES: Record<'light' | 'dark', Palette> = {
  dark: {
    space: '#0f1012',
    ocean: '#17191d',
    land: '#2a2c31',
    border: '#4b4f57',
    highlight: '#f3efe6',
    highlightFill: '#f2a600',
    marker: '#f2a600',
    breaking: '#ff5b4f',
    credit: '#a6a298',
  },
  light: {
    space: '#efeee8',
    ocean: '#dde3e6',
    land: '#f7f6f1',
    border: '#a9aaa4',
    highlight: '#17181a',
    highlightFill: '#0072ce',
    marker: '#a65f00',
    breaking: '#b02424',
    credit: '#5f6166',
  },
};

export type CameraTarget = { lat: number; lon: number; zoom: number; duration: number; key: string };

type Props = {
  events: WorldEvent[];
  selectedId: string | null;
  hoveredId: string | null;
  camera: CameraTarget | null;
  highlightIso2: string[];
  onSelect: (id: string) => void;
  onHover?: (id: string | null) => void;
  compact?: boolean;
  className?: string;
};

type EventProps = { id: string; importance: number; isBreaking: boolean };

function toFeatures(events: WorldEvent[]): FeatureCollection<Point, EventProps> {
  return {
    type: 'FeatureCollection',
    features: events.map((event) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [event.location.lon, event.location.lat] },
      properties: { id: event.id, importance: event.importance, isBreaking: event.isBreaking },
    })),
  };
}

const radius = (scale: number): ExpressionSpecification => [
  '*',
  scale,
  ['interpolate', ['linear'], ['get', 'importance'], 0, 3, 50, 5, 100, 11],
];
const markerColor = (palette: Palette): ExpressionSpecification => ['case', ['get', 'isBreaking'], palette.breaking, palette.marker];
const active: ExpressionSpecification = [
  'any',
  ['boolean', ['feature-state', 'hover'], false],
  ['boolean', ['feature-state', 'selected'], false],
];

function buildStyle(compact: boolean, COLORS: Palette): StyleSpecification {
  const scale = compact ? 0.75 : 1;
  return {
    version: 8,
    projection: { type: 'globe' },
    sky: { 'atmosphere-blend': 0 },
    sources: {
      countries: { type: 'geojson', data: countryShapes(), promoteId: 'iso2' },
      events: { type: 'geojson', data: toFeatures([]), promoteId: 'id' },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': COLORS.ocean } },
      { id: 'land', type: 'fill', source: 'countries', paint: { 'fill-color': COLORS.land } },
      {
        id: 'land-highlight',
        type: 'fill',
        source: 'countries',
        filter: ['in', ['get', 'iso2'], ['literal', []]],
        paint: { 'fill-color': COLORS.highlightFill, 'fill-opacity': 0.16 },
      },
      { id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': COLORS.border, 'line-width': 0.5 } },
      {
        id: 'border-highlight',
        type: 'line',
        source: 'countries',
        filter: ['in', ['get', 'iso2'], ['literal', []]],
        paint: { 'line-color': COLORS.highlight, 'line-width': 1.4 },
      },
      {
        // One expanding ring for a newly arrived breaking event; idle (invisible) otherwise.
        id: 'event-pulse',
        type: 'circle',
        source: 'events',
        filter: ['in', ['get', 'id'], ['literal', []]],
        paint: {
          'circle-radius': radius(scale),
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-color': COLORS.breaking,
          'circle-stroke-width': 2,
          'circle-stroke-opacity': 0,
          'circle-pitch-alignment': 'map',
        },
      },
      {
        id: 'event-ring',
        type: 'circle',
        source: 'events',
        filter: ['get', 'isBreaking'],
        paint: {
          'circle-radius': ['+', radius(scale), 4],
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-color': COLORS.breaking,
          'circle-stroke-width': 1.5,
          'circle-pitch-alignment': 'map',
        },
      },
      {
        id: 'event-core',
        type: 'circle',
        source: 'events',
        paint: {
          'circle-radius': ['case', active, ['+', radius(scale), 2], radius(scale)],
          'circle-color': markerColor(COLORS),
          'circle-opacity': 0.92,
          'circle-stroke-color': ['case', active, COLORS.highlight, COLORS.ocean],
          'circle-stroke-width': ['case', active, 2, 1],
          'circle-pitch-alignment': 'map',
        },
      },
      {
        // Invisible, larger hit target so small markers are easy to hover and click.
        id: 'event-hit',
        type: 'circle',
        source: 'events',
        paint: { 'circle-radius': ['+', radius(scale), 8], 'circle-color': '#000', 'circle-opacity': 0 },
      },
    ],
  };
}

const MAX_CAMERA_ZOOM = 4;

export function Globe({
  events,
  selectedId,
  hoveredId,
  camera,
  highlightIso2,
  onSelect,
  onHover,
  compact = false,
  className = '',
}: Props) {
  const { t } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  // Shared with the feature-state effects, whose cleanups run after the map may be gone.
  const life = useRef({ alive: false });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const reducedMotion = useReducedMotion();
  const palette = PALETTES[useResolvedDark() ? 'dark' : 'light'];
  const visible = useDocumentVisible();
  const handlers = useRef({ onSelect, onHover });
  handlers.current = { onSelect, onHover };

  useEffect(() => {
    const element = container.current;
    if (!element) return undefined;
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: element,
        style: buildStyle(compact, palette),
        center: [24.75, 59.44],
        zoom: compact ? -0.55 : 1.1,
        minZoom: -1,
        maxZoom: 6,
        renderWorldCopies: false,
        attributionControl: false,
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        // The compact globe stays clickable (markers open /maailm) but does not move under the pointer.
        dragPan: !compact,
        doubleClickZoom: !compact,
        touchZoomRotate: !compact,
        keyboard: !compact,
        boxZoom: !compact,
        reduceMotion: prefersReducedMotion(),
        locale: { 'NavigationControl.ZoomIn': t.world.zoomIn, 'NavigationControl.ZoomOut': t.world.zoomOut },
      });
    } catch {
      setFailed(true);
      return undefined;
    }
    mapRef.current = map;
    const lifetime = life.current;
    lifetime.alive = true;
    if (!compact) map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => setReady(true));
    map.on('error', () => undefined);

    map.on('mousemove', 'event-hit', (event) => {
      const id = event.features?.[0]?.properties.id;
      if (typeof id === 'string') handlers.current.onHover?.(id);
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'event-hit', () => {
      handlers.current.onHover?.(null);
      map.getCanvas().style.cursor = '';
    });
    map.on('click', 'event-hit', (event) => {
      const id = event.features?.[0]?.properties.id;
      if (typeof id === 'string') handlers.current.onSelect(id);
    });

    const observer = new IntersectionObserver(([entry]) => setOnScreen(Boolean(entry?.isIntersecting)));
    observer.observe(element);
    return () => {
      observer.disconnect();
      lifetime.alive = false;
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // The map is created once per mount; language changes only affect control tooltips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact]);

  // Theme: repaint the existing layers in place.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.setPaintProperty('ocean', 'background-color', palette.ocean);
    map.setPaintProperty('land', 'fill-color', palette.land);
    map.setPaintProperty('land-highlight', 'fill-color', palette.highlightFill);
    map.setPaintProperty('borders', 'line-color', palette.border);
    map.setPaintProperty('border-highlight', 'line-color', palette.highlight);
    map.setPaintProperty('event-pulse', 'circle-stroke-color', palette.breaking);
    map.setPaintProperty('event-ring', 'circle-stroke-color', palette.breaking);
    map.setPaintProperty('event-core', 'circle-color', markerColor(palette));
    map.setPaintProperty('event-core', 'circle-stroke-color', ['case', active, palette.highlight, palette.ocean]);
  }, [palette, ready]);

  // Event data.
  useEffect(() => {
    if (!ready) return;
    mapRef.current?.getSource<GeoJSONSource>('events')?.setData(toFeatures(events));
  }, [events, ready]);

  // Hover and selection as feature state.
  useFeatureState(mapRef, life, ready, 'hover', hoveredId);
  useFeatureState(mapRef, life, ready, 'selected', selectedId);

  // Country outline.
  const isoKey = highlightIso2.join(',');
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const filter: ExpressionSpecification = ['in', ['get', 'iso2'], ['literal', isoKey ? isoKey.split(',') : []]];
    map.setFilter('land-highlight', filter);
    map.setFilter('border-highlight', filter);
  }, [isoKey, ready]);

  // Camera: fly when motion is welcome, cut when it is not.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !camera) return;
    // 1:110m outlines get coarse past zoom 4; closer zoom would show crude shapes, not more detail.
    const target = { center: [camera.lon, camera.lat] as [number, number], zoom: Math.min(camera.zoom, MAX_CAMERA_ZOOM) };
    if (reducedMotion) map.jumpTo(target);
    else map.flyTo({ ...target, duration: Math.min(camera.duration, MAP_FLY_MAX_MS), curve: 1.3, essential: true });
    // Only a new target key moves the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera?.key, ready]);

  // Arrivals: new markers scale 0.8 → 1 and fade in (fast); a new breaking marker sends out one
  // ring that fades as it grows, at most three times. Nothing loops; reduced motion shows them at once.
  const seen = useRef(new Set<string>());
  const motionOk = useRef(true);
  motionOk.current = !reducedMotion && visible && onScreen;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return undefined;
    const fresh = events.filter((event) => !seen.current.has(event.id));
    fresh.forEach((event) => seen.current.add(event.id));
    if (fresh.length === 0 || !motionOk.current) return undefined;
    const lifetime = life.current;
    const paint = (layer: string, property: Parameters<MapLibreMap['setPaintProperty']>[1], value: number | ExpressionSpecification) => {
      if (lifetime.alive) map.setPaintProperty(layer, property, value);
    };
    const scale = compact ? 0.75 : 1;
    const base = radius(scale);
    const isFresh: ExpressionSpecification = ['in', ['get', 'id'], ['literal', fresh.map((event) => event.id)]];
    const settle = () => {
      paint('event-core', 'circle-opacity', 0.92);
      paint('event-core', 'circle-radius', ['case', active, ['+', base, 2], base]);
    };
    const stops = [
      runFrames(
        'fast',
        'standard',
        (k) => {
          paint('event-core', 'circle-opacity', ['case', isFresh, 0.92 * k, 0.92]);
          paint('event-core', 'circle-radius', ['case', active, ['+', base, 2], isFresh, ['*', base, 0.8 + 0.2 * k], base]);
        },
        settle,
      ),
    ];
    const rings = fresh.filter((event) => event.isBreaking).map((event) => event.id);
    if (rings.length > 0) {
      map.setFilter('event-pulse', ['in', ['get', 'id'], ['literal', rings]]);
      const ring = (round: number) => {
        stops.push(
          runFrames(
            'slow',
            'standard',
            (k, raw) => {
              paint('event-pulse', 'circle-radius', ['+', base, 16 * k]);
              paint('event-pulse', 'circle-stroke-opacity', 1 - raw);
            },
            () => (round + 1 < RING_REPEATS ? ring(round + 1) : paint('event-pulse', 'circle-stroke-opacity', 0)),
          ),
        );
      };
      ring(0);
    }
    return () => {
      stops.forEach((stop) => stop());
      settle();
      paint('event-pulse', 'circle-stroke-opacity', 0);
    };
    // Runs per data change; the motion conditions are read when it does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, ready]);

  if (failed) {
    return (
      <div className={`flex items-center justify-center bg-sunken p-6 text-sm text-muted ${className}`}>
        {t.world.globeUnsupported}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <div ref={container} role="region" aria-label={t.world.globeLabel(events.length)} className="globe h-full w-full" style={{ background: palette.space }} />
      <p className="pointer-events-none absolute bottom-1.5 left-2 text-[10px]" style={{ color: palette.credit }}>
        {t.world.mapCredit}
      </p>
    </div>
  );
}

function useFeatureState(
  mapRef: RefObject<MapLibreMap | null>,
  life: MutableRefObject<{ alive: boolean }>,
  ready: boolean,
  key: 'hover' | 'selected',
  id: string | null,
) {
  useEffect(() => {
    const map = mapRef.current;
    const lifetime = life.current;
    if (!ready || !map || !id) return undefined;
    map.setFeatureState({ source: 'events', id }, { [key]: true });
    return () => {
      if (lifetime.alive) map.setFeatureState({ source: 'events', id }, { [key]: false });
    };
  }, [mapRef, life, ready, key, id]);
}
