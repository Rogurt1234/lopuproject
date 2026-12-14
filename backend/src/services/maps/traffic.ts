import type { GeoFeature, BBox } from '../../api/v4-types.js';
import { insideBox } from './geo.js';
const stores = { ships: new Map<string, GeoFeature>(), flights: new Map<string, GeoFeature>() };
let revision = 0;
export const trafficRevision = () => revision;
export function trafficPositions(layer: 'ships' | 'flights') {
  return stores[layer];
}
export function putTraffic(layer: 'ships' | 'flights', feature: GeoFeature) {
  stores[layer].set(feature.id, feature);
  revision++;
}
export function replaceTraffic(layer: 'ships' | 'flights', features: GeoFeature[]) {
  stores[layer] = new Map(features.map((f) => [f.id, f]));
  revision++;
}
export function purgeTraffic(layer: 'ships' | 'flights', cutoff: Date) {
  let removed = 0;
  for (const [id, f] of stores[layer])
    if (Date.parse(f.properties.updatedAt) < +cutoff) {
      stores[layer].delete(id);
      removed++;
    }
  if (removed) revision++;
  return removed;
}
export function renderViewport(
  features: Iterable<GeoFeature>,
  zoom: number,
  bbox?: BBox,
  limit = 5000,
) {
  const points: GeoFeature[] = [];
  for (const f of features)
    if (!bbox || f.geometry.type !== 'Point' || insideBox(f.geometry.coordinates, bbox))
      points.push(f);
  const pointCount = points.length,
    size = 180 / 2 ** (zoom + 1);
  if (zoom >= 5) {
    points.sort(
      (a, b) =>
        b.properties.severity - a.properties.severity ||
        b.properties.updatedAt.localeCompare(a.properties.updatedAt),
    );
    return {
      features: points.slice(0, Math.min(5000, limit)),
      total: pointCount,
      truncated: pointCount > Math.min(5000, limit),
      rendering: { zoom, mode: 'features' as const, cellSizeDegrees: null, pointCount },
    };
  }
  const cells = new Map<string, { features: GeoFeature[]; x: number; y: number }>(),
    other: GeoFeature[] = [];
  for (const f of points) {
    if (f.geometry.type !== 'Point') {
      other.push(f);
      continue;
    }
    const [lon, lat] = f.geometry.coordinates,
      x = Math.min(Math.ceil(360 / size) - 1, Math.floor((lon + 180) / size)),
      y = Math.min(Math.ceil(180 / size) - 1, Math.floor((lat + 90) / size)),
      key = `${f.properties.layer}:${x}:${y}`,
      cell = cells.get(key) ?? { features: [], x, y };
    cell.features.push(f);
    cells.set(key, cell);
  }
  const result = [...cells.entries()].map(([key, cell]) => {
    const list = cell.features.sort(
        (a, b) =>
          b.properties.severity - a.properties.severity ||
          b.properties.updatedAt.localeCompare(a.properties.updatedAt),
      ),
      lead = list[0]!,
      types: Record<string, number> = {};
    for (const f of list) {
      const type = String(
        f.properties.data.shipType ??
          f.properties.data.category ??
          f.properties.data.type ??
          'unknown',
      );
      types[type] = (types[type] ?? 0) + 1;
    }
    const dominantType = Object.entries(types).sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      )[0]![0],
      w = cell.x * size - 180,
      s = cell.y * size - 90,
      e = Math.min(180, w + size),
      n = Math.min(90, s + size),
      id = 'grid:' + key;
    return {
      type: 'Feature' as const,
      id,
      geometry: {
        type: 'Point' as const,
        coordinates: list.reduce<[number, number]>(
          (sum, feature) => {
            if (feature.geometry.type === 'Point') {
              sum[0] += feature.geometry.coordinates[0] / list.length;
              sum[1] += feature.geometry.coordinates[1] / list.length;
            }
            return sum;
          },
          [0, 0],
        ),
      },
      properties: {
        ...lead.properties,
        id,
        title: `${list.length} · ${dominantType}`,
        startedAt: list.map((f) => f.properties.startedAt).sort()[0]!,
        updatedAt: list
          .map((f) => f.properties.updatedAt)
          .sort()
          .at(-1)!,
        data: {
          aggregate: true,
          count: list.length,
          dominantType,
          types,
          cell: [w, s, e, n],
        },
      },
    };
  });
  return {
    features: [...result, ...other].slice(0, Math.min(5000, limit)),
    total: pointCount,
    truncated: result.length + other.length > Math.min(5000, limit),
    rendering: { zoom, mode: 'grid' as const, cellSizeDegrees: size, pointCount },
  };
}
