import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';

/** Hommik's palette on the map: paper and ink, water a quiet grey-blue, no colours that compete with the stops. */
const PALETTES = {
  light: { water: '#dce6ec', land: '#f2f1ec', park: '#e2ebdd', road: '#ffffff', casing: '#d6d3ca', major: '#fbf7ea', building: '#e6e3da', border: '#9a9488' },
  dark: { water: '#16222c', land: '#1d1d1a', park: '#1c2820', road: '#34332f', casing: '#26251f', major: '#403d33', building: '#2a2925', border: '#6d685d' },
} as const;

const kinds = (...values: string[]): ExpressionSpecification => ['in', ['get', 'kind'], ['literal', values]];
const width = (base: number): ExpressionSpecification => ['interpolate', ['exponential', 1.6], ['zoom'], 10, base * 0.4, 14, base, 18, base * 6];
const labelName: ExpressionSpecification = ['coalesce', ['get', 'name:et'], ['get', 'name']];
const labelFont = ['Noto Sans Regular'];

/** Street and place labels use the Protomaps vector layers and locally served glyphs. */
export function stopMapStyle(archiveUrl: string | null, dark: boolean, glyphOrigin: string): StyleSpecification {
  const p = PALETTES[dark ? 'dark' : 'light'];
  const base: LayerSpecification[] = [{ id: 'background', type: 'background', paint: { 'background-color': archiveUrl ? p.water : p.land } }];
  if (!archiveUrl) return { version: 8, sources: {}, layers: base };
  return {
    version: 8,
    glyphs: `${glyphOrigin}/map-fonts/{fontstack}/{range}.pbf`,
    sources: { basemap: { type: 'vector', url: `pmtiles://${archiveUrl}` } },
    layers: [
      ...base,
      { source: 'basemap', id: 'earth', type: 'fill', 'source-layer': 'earth', paint: { 'fill-color': p.land } },
      { source: 'basemap', id: 'parks', type: 'fill', 'source-layer': 'landuse', filter: kinds('park', 'forest', 'wood', 'grass', 'garden', 'nature_reserve', 'cemetery'), paint: { 'fill-color': p.park } },
      { source: 'basemap', id: 'water', type: 'fill', 'source-layer': 'water', paint: { 'fill-color': p.water } },
      { source: 'basemap', id: 'buildings', type: 'fill', 'source-layer': 'buildings', minzoom: 14, paint: { 'fill-color': p.building } },
      { source: 'basemap', id: 'roads-casing', type: 'line', 'source-layer': 'roads', minzoom: 12, filter: kinds('major_road', 'highway', 'minor_road'), paint: { 'line-color': p.casing, 'line-width': width(2.2) } },
      { source: 'basemap', id: 'roads-minor', type: 'line', 'source-layer': 'roads', minzoom: 12, filter: kinds('minor_road', 'path', 'other'), paint: { 'line-color': p.road, 'line-width': width(1.4) } },
      { source: 'basemap', id: 'roads-major', type: 'line', 'source-layer': 'roads', filter: kinds('major_road', 'highway'), paint: { 'line-color': p.major, 'line-width': width(2) } },
      { source: 'basemap', id: 'rail', type: 'line', 'source-layer': 'roads', filter: kinds('rail'), paint: { 'line-color': p.border, 'line-width': 1, 'line-dasharray': [3, 2] } },
      { source: 'basemap', id: 'borders', type: 'line', 'source-layer': 'boundaries', paint: { 'line-color': p.border, 'line-width': 0.8 } },
      {
        source: 'basemap', id: 'road-names', type: 'symbol', 'source-layer': 'roads', minzoom: 13,
        layout: { 'symbol-placement': 'line', 'text-field': labelName, 'text-font': labelFont, 'text-size': 11 },
        paint: { 'text-color': dark ? '#d5d0c6' : '#514d42', 'text-halo-color': p.land, 'text-halo-width': 1.4 },
      },
      {
        source: 'basemap', id: 'place-names', type: 'symbol', 'source-layer': 'places',
        filter: ['<=', ['coalesce', ['get', 'min_zoom'], 0], ['zoom']],
        layout: { 'text-field': labelName, 'text-font': labelFont, 'text-size': 13 },
        paint: { 'text-color': dark ? '#f0ede5' : '#25231f', 'text-halo-color': p.land, 'text-halo-width': 1.5 },
      },
    ],
  };
}
