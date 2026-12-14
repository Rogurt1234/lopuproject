export type WorldRegion = 'europe' | 'middle-east' | 'asia' | 'africa' | 'americas' | 'oceania';
export const WORLD_REGIONS: WorldRegion[] = ['europe', 'middle-east', 'asia', 'africa', 'americas', 'oceania'];

/**
 * A coarse region from an event's coordinates, for filtering the list. Boxes are deliberately
 * simple (Europe includes Turkey's west and the Caucasus' north); an event's own country page
 * carries the precise place.
 */
export function regionOf(lat: number, lon: number): WorldRegion {
  if (lon < -25) return 'americas';
  if (lat < -10 && lon > 110) return 'oceania';
  if (lat >= 35 && lon >= -25 && lon < 45) return 'europe';
  if (lat >= 12 && lat < 42 && lon >= 25 && lon < 63) return 'middle-east';
  if (lat < 37 && lon >= -25 && lon < 52) return 'africa';
  return 'asia';
}
