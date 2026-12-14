import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { bboxSchema, geometrySchema, type BBox, type Geometry } from '../../api/v4-types.js';
import rawBoundaries from '../../../prisma/data/map-countries.json' with { type: 'json' };
export const BALTIC: BBox = [9, 53, 32, 66],
  GULF: BBox = [22, 59, 31, 61];
export function positions(geometry: Geometry): [number, number][] {
  switch (geometry.type) {
    case 'Point':
      return [geometry.coordinates];
    case 'MultiPoint':
    case 'LineString':
      return geometry.coordinates;
    case 'Polygon':
    case 'MultiLineString':
      return geometry.coordinates.flat();
    case 'MultiPolygon':
      return geometry.coordinates.flat(2);
  }
}
export function extent(geometry: Geometry): BBox {
  const box: BBox = [180, 90, -180, -90];
  for (const [lon, lat] of positions(geometry)) {
    box[0] = Math.min(box[0], lon);
    box[1] = Math.min(box[1], lat);
    box[2] = Math.max(box[2], lon);
    box[3] = Math.max(box[3], lat);
  }
  return box;
}
export const intersects = (a: BBox, b: BBox) =>
  a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export const insideBox = ([lon, lat]: [number, number], box: BBox) =>
  lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3];
export function queryBox(value?: string) {
  return value === undefined ? undefined : bboxSchema.parse(value.split(',').map(Number));
}
export function flightBox(value?: BBox) {
  return value ?? ([-180, -90, 180, 90] as BBox);
}
export function timeRange(input: { from?: string; to?: string }, maxDays = 366) {
  const parse = (s: string) => {
    if (!z.union([z.iso.date(), z.iso.datetime({ offset: true })]).safeParse(s).success)
      throw new AppError(400, 'INVALID_TIME_RANGE', 'Use an ISO date or timestamp.');
    const value = new Date(s);
    if (
      !Number.isFinite(+value) ||
      (/^\d{4}-\d{2}-\d{2}$/.test(s) && value.toISOString().slice(0, 10) !== s)
    )
      throw new AppError(400, 'INVALID_TIME_RANGE', 'Invalid date.');
    return value;
  };
  const to = input.to ? parse(input.to) : new Date(),
    from = input.from ? parse(input.from) : new Date(+to - 86400_000);
  if (+from >= +to || +to - +from > maxDays * 86400_000)
    throw new AppError(
      400,
      'INVALID_TIME_RANGE',
      `Time range must be positive and at most ${maxDays} days.`,
    );
  return { from, to };
}
function inRing(point: [number, number], ring: [number, number][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!,
      b = ring[j]!;
    if (
      a[1] > point[1] !== b[1] > point[1] &&
      point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside;
  }
  return inside;
}
export function pointInGeometry(point: [number, number], geometry: Geometry) {
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : [];
  return polygons.some(
    (rings) => inRing(point, rings[0]!) && !rings.slice(1).some((ring) => inRing(point, ring)),
  );
}
export const boundaries = rawBoundaries.features.map((item) => {
  const geometry = geometrySchema.parse(item.geometry);
  return {
    iso2: item.properties.iso2,
    name: item.properties.name,
    geometry,
    bbox: extent(geometry),
  };
});
export function countriesForGeometry(geometry: Geometry) {
  const box = extent(geometry),
    points = positions(geometry),
    sample = points.filter((_, i) => i % Math.max(1, Math.floor(points.length / 12)) === 0);
  return boundaries
    .filter(
      (country) =>
        intersects(box, country.bbox) &&
        sample.some(
          (point) => insideBox(point, country.bbox) && pointInGeometry(point, country.geometry),
        ),
    )
    .map((country) => country.iso2);
}
export function countryGeometry(iso2: string) {
  return boundaries.find((country) => country.iso2 === iso2)?.geometry ?? null;
}
export const severity = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
export const magnitudeSeverity = (m: number) => severity(m * 12.5);
export const gdacsSeverity = (level: string) =>
  ({ green: 25, orange: 60, red: 90 })[level.toLowerCase()] ?? 0;
export const capSeverity = (level: string) =>
  ({ minor: 25, moderate: 50, severe: 75, extreme: 100 })[level.toLowerCase()] ?? 0;
export const validDate = (value: unknown, fallback = new Date()) => {
  const valueString = String(value ?? '');
  const date =
    typeof value === 'number'
      ? new Date(value)
      : new Date(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(valueString)
            ? valueString + 'Z'
            : valueString,
        );
  return Number.isFinite(+date) ? date : fallback;
};
export const publicUrl = (value: unknown, fallback: string) => {
  try {
    const u = new URL(z.string().parse(value));
    return ['https:', 'http:'].includes(u.protocol) ? u.href : fallback;
  } catch {
    return fallback;
  }
};
