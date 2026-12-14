/*
 * Catalogues available before sign-in: the supported
 * cities (`backend/src/db/seed.ts`) and the network tariffs (`backend/src/db/energy-seed.ts`). The registration smoke
 * test saves every entry through a registration draft and compares them with the account catalogues, so a copy that
 * drifts from the backend fails the build.
 */

export const CITIES = [
  { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
  { id: 'tartu', name: 'Tartu', lat: 58.378, lon: 26.729 },
  { id: 'parnu', name: 'Pärnu', lat: 58.3859, lon: 24.4971 },
  { id: 'narva', name: 'Narva', lat: 59.3772, lon: 28.1903 },
  { id: 'kuressaare', name: 'Kuressaare', lat: 58.2481, lon: 22.5039 },
  { id: 'viljandi', name: 'Viljandi', lat: 58.3639, lon: 25.59 },
  { id: 'rakvere', name: 'Rakvere', lat: 59.3464, lon: 26.3558 },
  { id: 'haapsalu', name: 'Haapsalu', lat: 58.9431, lon: 23.5414 },
  { id: 'voru', name: 'Võru', lat: 57.8339, lon: 27.0194 },
  { id: 'johvi', name: 'Jõhvi', lat: 59.3592, lon: 27.4211 },
  { id: 'paide', name: 'Paide', lat: 58.8856, lon: 25.5572 },
  { id: 'valga', name: 'Valga', lat: 57.7778, lon: 26.0473 },
  { id: 'kardla', name: 'Kärdla', lat: 58.9978, lon: 22.7492 },
  { id: 'rapla', name: 'Rapla', lat: 59.0072, lon: 24.7928 },
  { id: 'polva', name: 'Põlva', lat: 58.0603, lon: 27.0694 },
] as const;
export type City = (typeof CITIES)[number];
export type CityId = City['id'];

export const cityById = (id: string | null): City | null => CITIES.find((city) => city.id === id) ?? null;

/** Accent-free lower case: "Põlva" and "polva" match. */
export const fold = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();

/** Great-circle distance in kilometres. */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The supported city closest to a point (a located phone, or an address found by search). */
export function nearestCity(point: { lat: number; lon: number }): { city: City; km: number } {
  let best: { city: City; km: number } = { city: CITIES[0], km: distanceKm(point, CITIES[0]) };
  for (const city of CITIES) {
    const km = distanceKm(point, city);
    if (km < best.km) best = { city, km };
  }
  return best;
}

/** The backend's news categories (`backend/src/lib/news-categories.ts`) a person would pick, in the order shown; each has a label in `t.categories`. */
export const NEWS_TOPICS = [
  'politics',
  'economy',
  'tech',
  'science',
  'health',
  'culture',
  'sport',
  'climate',
  'crime',
  'accident',
  'conflict',
  'elections',
] as const;

/** How a package prices the day: one rate, cheaper nights and weekends, or dearer winter peak hours too. */
export type PackageKind = 'single' | 'daynight' | 'peak';

export const NETWORKS = [
  {
    id: 'elektrilevi',
    name: 'Elektrilevi',
    packages: [
      { id: 'vork-1', name: 'Võrk 1', kind: 'single' },
      { id: 'vork-2', name: 'Võrk 2', kind: 'daynight' },
      { id: 'vork-4', name: 'Võrk 4', kind: 'daynight' },
      { id: 'vork-5', name: 'Võrk 5', kind: 'peak' },
    ],
  },
  {
    id: 'imatra',
    name: 'Imatra Elekter',
    packages: [
      { id: 'partner-24', name: 'Partner 24', kind: 'single' },
      { id: 'partner-12-12', name: 'Partner 12/12', kind: 'daynight' },
      { id: 'partner-24-pluss', name: 'Partner 24 Pluss', kind: 'single' },
      { id: 'partner-12-12-pluss', name: 'Partner 12/12 Pluss', kind: 'daynight' },
    ],
  },
  {
    id: 'viru',
    name: 'Viru Elektrivõrgud',
    packages: [
      { id: 't1', name: 'T1', kind: 'single' },
      { id: 't2', name: 'T2', kind: 'daynight' },
      { id: 't3', name: 'T3', kind: 'single' },
      { id: 't4', name: 'T4', kind: 'daynight' },
    ],
  },
] as const satisfies readonly { id: string; name: string; packages: readonly { id: string; name: string; kind: PackageKind }[] }[];

export type Network = { operator: string; package: string };
/** The contract's default (v5): what "Ei tea" means. */
export const DEFAULT_NETWORK: Network = { operator: 'elektrilevi', package: 'vork-2' };

/** Typical monthly use; it only changes the monthly estimates, not the price per kWh. */
export const CONSUMPTION = [
  { key: 'flat', kwh: 150 },
  { key: 'house', kwh: 400 },
  { key: 'heated', kwh: 1200 },
] as const;

/** The full energy settings the draft needs: a spot contract on a 25 A three-phase connection, VAT shown. */
export const energySettings = (network: Network, monthlyConsumptionKwh: number | null) => ({
  operator: network.operator,
  package: network.package,
  fuseAmps: 25,
  phaseCount: 3 as const,
  contract: 'spot' as const,
  sellerMarginCentsKwh: 0,
  fixedPriceCentsKwh: null,
  monthlyConsumptionKwh,
  showVat: true as const,
});
