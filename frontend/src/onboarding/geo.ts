import type { Geometry } from 'geojson';
import { countryShapes, shapesFrom } from '../world/countries';

export type Project = (lon: number, lat: number) => [number, number];

/** Equirectangular projection of a lon/lat box onto a width, with latitude scaled by cos(mid-latitude). */
export function projector(bbox: [number, number, number, number], width: number): { project: Project; height: number } {
  const [west, south, east, north] = bbox;
  const k = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const scale = width / ((east - west) * k);
  const height = (north - south) * scale;
  return { project: (lon, lat) => [(lon - west) * k * scale, (north - lat) * scale], height };
}

function ringPath(ring: number[][], project: Project): string {
  return (
    ring
      .map((point, index) => {
        const [x, y] = project(point[0] ?? 0, point[1] ?? 0);
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join('') + 'Z'
  );
}

export function geometryPath(geometry: Geometry, project: Project): string {
  if (geometry.type === 'Polygon') return geometry.coordinates.map((ring) => ringPath(ring, project)).join('');
  if (geometry.type === 'MultiPolygon')
    return geometry.coordinates.map((polygon) => polygon.map((ring) => ringPath(ring, project)).join('')).join('');
  return '';
}

let cache: ReturnType<typeof countryShapes> | null = null;
export const shapes = () => (cache ??= countryShapes());

/**
 * Estonia at 1:50m, so Saaremaa and Hiiumaa (Kuressaare, Kärdla) are on the map. The 1:50m atlas
 * is large, so it is fetched only when the location step opens.
 */
let estonia: Promise<Geometry | null> | null = null;
export function loadEstonia(): Promise<Geometry | null> {
  estonia ??= import('world-atlas/countries-50m.json').then(
    (module) => shapesFrom(module.default).features.find((feature) => feature.properties.iso2 === 'EE')?.geometry ?? null,
  );
  return estonia;
}

/** All countries at 1:50m (lazy; shared with the Estonia outline's chunk). */
let detailed: Promise<{ iso2: string; geometry: Geometry }[]> | null = null;
export function loadDetailedCountries(): Promise<{ iso2: string; geometry: Geometry }[]> {
  detailed ??= import('world-atlas/countries-50m.json').then((module) =>
    shapesFrom(module.default).features.map((feature) => ({ iso2: String(feature.properties.iso2 ?? ''), geometry: feature.geometry })),
  );
  return detailed;
}

/** A line through lon/lat points. */
export function linePath(points: number[][], project: Project): string {
  return points
    .map((point, index) => {
      const [x, y] = project(point[0] ?? 0, point[1] ?? 0);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join('');
}
