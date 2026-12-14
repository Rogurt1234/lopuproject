import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { FeatureCollection } from 'geojson';
import { addProtocol, AttributionControl, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type MapLayerMouseEvent } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { prefersReducedMotion } from '../lib/motion';
import type { Bbox, KnownStop, StopFavourite, StopSource, Viewport } from './api';
import { walkingRing } from './geometry';
import { stopMapStyle } from './mapStyle';

setWorkerUrl(workerUrl);
let pmtilesReady = false;
const registerPmtiles = () => {
  if (pmtilesReady) return;
  addProtocol('pmtiles', new Protocol().tile);
  pmtilesReady = true;
};

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const VIEWPORT_DEBOUNCE_MS = 300;

export type MapView = { lat: number; lon: number; zoom: number } | { bounds: Bbox };

type Props = {
  source: StopSource;
  archive: { url: string | null; attribution: string | null; licenseUrl: string | null };
  dark: boolean;
  view: MapView;
  /** Moves the map when it changes (search result, "Kasuta minu asukohta"). */
  focus: { lat: number; lon: number; zoom: number; at: number } | null;
  favourites: StopFavourite[];
  known: Map<string, KnownStop>;
  home: { lat: number; lon: number } | null;
  selected: string | null;
  onSelect: (stopId: string) => void;
  onStops: (stops: KnownStop[]) => void;
  onCenter: (center: { lat: number; lon: number }) => void;
};

/**
 * The map: the backend's PMTiles basemap in Hommik's palette, the stops of the view from `/transport/stops/viewport`
 * (clusters below zoom 14), the chosen stops as numbered stars, and for the owner the home with 5- and 10-minute
 * walking rings. Without a viewport source (a scan or a registration draft) only the chosen and found stops show.
 */
export function StopMap({ source, archive, dark, view, focus, favourites, known, home, selected, onSelect, onStops, onCenter }: Props) {
  const { t } = useI18n();
  const s = t.stops;
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const latest = useRef({ onSelect, onStops, onCenter, source });
  latest.current = { onSelect, onStops, onCenter, source };

  // One map per style (the theme or archive changing rebuilds it; both are rare).
  useEffect(() => {
    if (!container.current) return undefined;
    registerPmtiles();
    const instance = new MapLibreMap({
      container: container.current,
      style: stopMapStyle(archive.url, dark, window.location.origin),
      ...('bounds' in view ? { bounds: view.bounds, fitBoundsOptions: { padding: 40, maxZoom: 16 } } : { center: [view.lon, view.lat], zoom: view.zoom }),
      attributionControl: false,
      maxZoom: 18,
      minZoom: 5,
      dragRotate: false,
      pitchWithRotate: false,
    });
    instance.touchZoomRotate.disableRotation();
    instance.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    const credit = archive.licenseUrl && archive.attribution ? `<a href="${encodeURI(archive.licenseUrl)}" target="_blank" rel="noreferrer">${archive.attribution.replace(/[<>&]/g, '')}</a>` : undefined;
    instance.addControl(new AttributionControl({ compact: false, customAttribution: credit }), 'bottom-left');
    map.current = instance;

    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loadViewport = () => {
      const viewport = latest.current.source.viewport;
      const centre = instance.getCenter();
      latest.current.onCenter({ lat: centre.lat, lon: centre.lng });
      if (!viewport) return;
      controller?.abort();
      controller = new AbortController();
      const b = instance.getBounds();
      viewport([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], Math.round(instance.getZoom()), controller.signal)
        .then((data: Viewport) => {
          (instance.getSource('stops') as GeoJSONSource | undefined)?.setData(data as unknown as FeatureCollection);
          latest.current.onStops(
            data.features.flatMap((feature) =>
              feature.properties.kind === 'stop'
                ? [{ id: feature.properties.stopId, name: feature.properties.name, code: feature.properties.code, lon: Number(feature.geometry.coordinates[0]), lat: Number(feature.geometry.coordinates[1]) }]
                : [],
            ),
          );
        })
        .catch(() => undefined);
    };
    instance.on('load', () => {
      instance.addSource('stops', { type: 'geojson', data: EMPTY });
      instance.addSource('rings', { type: 'geojson', data: EMPTY });
      instance.addLayer({ id: 'rings-fill', type: 'fill', source: 'rings', paint: { 'fill-color': dark ? '#78b0ec' : '#005aa3', 'fill-opacity': 0.06 } });
      instance.addLayer({ id: 'rings-line', type: 'line', source: 'rings', paint: { 'line-color': dark ? '#78b0ec' : '#005aa3', 'line-width': 1, 'line-dasharray': [2, 2] } });
      instance.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'stops',
        filter: ['==', ['get', 'kind'], 'cluster'],
        paint: {
          'circle-color': dark ? '#3a3935' : '#ffffff',
          'circle-stroke-color': dark ? '#e8e6e0' : '#17181a',
          'circle-stroke-width': 1.5,
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 2, 8, 50, 14, 500, 22],
        },
      });
      instance.addLayer({
        id: 'stops',
        type: 'circle',
        source: 'stops',
        filter: ['==', ['get', 'kind'], 'stop'],
        paint: {
          'circle-color': dark ? '#e8e6e0' : '#17181a',
          'circle-stroke-color': dark ? '#151513' : '#fafaf7',
          'circle-stroke-width': 2,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 4, 17, 7],
        },
      });
      instance.on('click', 'stops', (event: MapLayerMouseEvent) => {
        const id = event.features?.[0]?.properties?.stopId;
        if (typeof id === 'string') latest.current.onSelect(id);
      });
      instance.on('click', 'clusters', (event: MapLayerMouseEvent) => instance.easeTo({ center: event.lngLat, zoom: Math.min(16, instance.getZoom() + 2) }));
      for (const layer of ['stops', 'clusters']) {
        instance.on('mouseenter', layer, () => (instance.getCanvas().style.cursor = 'pointer'));
        instance.on('mouseleave', layer, () => (instance.getCanvas().style.cursor = ''));
      }
      loadViewport();
    });
    instance.on('moveend', () => {
      clearTimeout(timer);
      timer = setTimeout(loadViewport, VIEWPORT_DEBOUNCE_MS);
    });
    return () => {
      clearTimeout(timer);
      controller?.abort();
      instance.remove();
      map.current = null;
    };
    // The view is the starting point only; later moves come through `focus`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archive.url, archive.attribution, archive.licenseUrl, dark]);

  useEffect(() => {
    const instance = map.current;
    if (!focus || !instance) return;
    const position = { center: [focus.lon, focus.lat] as [number, number], zoom: focus.zoom };
    if (prefersReducedMotion()) instance.jumpTo(position);
    else instance.flyTo({ ...position, duration: 600 });
  }, [focus]);

  // Home and its walking rings (the owner's consented address only).
  useEffect(() => {
    const instance = map.current;
    if (!instance) return undefined;
    const apply = () => {
      const rings = instance.getSource('rings') as GeoJSONSource | undefined;
      rings?.setData(
        home
          ? {
              type: 'FeatureCollection',
              features: [5, 10].map((minutes) => ({ type: 'Feature', properties: { minutes }, geometry: { type: 'Polygon', coordinates: [walkingRing(home.lat, home.lon, minutes)] } })),
            }
          : EMPTY,
      );
    };
    if (instance.isStyleLoaded()) apply();
    else instance.once('load', apply);
    if (!home) return undefined;
    const element = document.createElement('div');
    element.className = 'size-4 rotate-45 border-2 border-paper bg-accent';
    element.setAttribute('aria-hidden', 'true');
    const marker = new Marker({ element }).setLngLat([home.lon, home.lat]).addTo(instance);
    return () => {
      marker.remove();
    };
  }, [home, archive.url, dark]);

  // Chosen stops: a star and the order number; the selected stop gets a ring.
  useEffect(() => {
    const instance = map.current;
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
    if (!instance) return;
    const seen = new Set<string>();
    favourites.forEach((favourite) => {
      if (seen.has(favourite.stopId)) return;
      seen.add(favourite.stopId);
      const stop = known.get(favourite.stopId);
      if (!stop) return;
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `flex h-7 min-w-7 items-center justify-center gap-0.5 rounded-full border-2 bg-ink px-1.5 text-xs font-semibold text-paper ${selected === stop.id ? 'border-accent' : 'border-paper'}`;
      element.textContent = `★${seen.size}`;
      element.setAttribute('aria-label', s.chosenMarker(seen.size, stop.name));
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        latest.current.onSelect(stop.id);
      });
      markers.current.push(new Marker({ element }).setLngLat([stop.lon, stop.lat]).addTo(instance));
    });
    const chosen = selected ? known.get(selected) : null;
    if (chosen && !seen.has(chosen.id)) {
      const element = document.createElement('div');
      element.className = 'size-5 rounded-full border-[3px] border-accent bg-paper';
      element.setAttribute('aria-hidden', 'true');
      markers.current.push(new Marker({ element }).setLngLat([chosen.lon, chosen.lat]).addTo(instance));
    }
  }, [favourites, known, selected, s, archive.url, dark]);

  return <div ref={container} className="h-full min-h-72 w-full" role="region" aria-label={s.mapLabel} />;
}
