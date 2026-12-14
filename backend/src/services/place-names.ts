import { db } from '../db/client.js';
import { singleFlight } from './cache.js';
export type PlaceLanguage = 'et' | 'en';
type Place = { name: string; lat: number; lon: number };
let index: Awaited<ReturnType<typeof load>> | undefined;
async function load() {
  const [countries, cities] = await Promise.all([
    db.gazetteerCountry.findMany({ select: { nameEn: true, nameEt: true, lat: true, lon: true } }),
    db.gazetteerCity.findMany({ select: { name: true, nameEt: true, lat: true, lon: true } }),
  ]);
  const rows = [
    ...countries.map((c) => ({
      name: c.nameEn,
      nameEt: c.nameEt,
      lat: c.lat,
      lon: c.lon,
    })),
    ...cities,
  ];
  return new Map(rows.map((p) => [p.lat.toFixed(4) + ':' + p.lon.toFixed(4), p]));
}
export async function localizedPlace<T extends Place>(
  place: T,
  language: PlaceLanguage,
): Promise<T> {
  if (!index) index = await singleFlight('gazetteer:place-names', load);
  const match = index.get(place.lat.toFixed(4) + ':' + place.lon.toFixed(4));
  if (!match) return place;
  const name = language === 'et' ? match.nameEt : match.name;
  return { ...place, name: name || match.name };
}
