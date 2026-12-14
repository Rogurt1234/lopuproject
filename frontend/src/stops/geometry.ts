/** Walking speed and the factor from a straight line to real streets (contract v44). */
const WALK_KMH = 4.8;
const STREET_FACTOR = 1.3;
const EARTH_M = 6_371_000;

/** Straight-line radius reached in `minutes` of walking. */
export const walkingRadiusMeters = (minutes: number) => ((WALK_KMH * 1000) / 60) * minutes / STREET_FACTOR;

/** A ring of `minutes` walking around a point, as a closed GeoJSON ring of [lon, lat]. */
export function walkingRing(lat: number, lon: number, minutes: number, steps = 64): [number, number][] {
  const radius = walkingRadiusMeters(minutes) / EARTH_M;
  const latRad = (lat * Math.PI) / 180;
  const ring: [number, number][] = [];
  for (let step = 0; step <= steps; step += 1) {
    const angle = (step / steps) * 2 * Math.PI;
    const dLat = radius * Math.cos(angle);
    const dLon = (radius * Math.sin(angle)) / Math.cos(latRad);
    ring.push([lon + (dLon * 180) / Math.PI, lat + (dLat * 180) / Math.PI]);
  }
  return ring;
}

/** [west, south, east, north] around points, padded so single points get a street-level view. */
export function boundsAround(points: { lat: number; lon: number }[], pad = 0.004): [number, number, number, number] | null {
  if (points.length === 0) return null;
  const lats = points.map((point) => point.lat);
  const lons = points.map((point) => point.lon);
  return [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad];
}

