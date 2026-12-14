import { db } from '../db/client.js';
import { searchArticles, type SearchInput } from '../db/search.js';
import { matchCatalog } from '../lib/fuzzy-search.js';
import { getPreferences } from './preferences.js';
import { singleFlight } from './cache.js';
import { AppError } from '../lib/errors.js';
import { activePassengerStops } from './daily/national-transit.js';
type Language = 'et' | 'en';
let cached: Awaited<ReturnType<typeof load>> | undefined,
  cachedAt = 0;
async function load() {
  const [instruments, countries, cities, stops] = await Promise.all([
    db.instrument.findMany({
      where: { active: true },
      select: { symbol: true, name: true, exchange: true, currency: true, kind: true },
      orderBy: { symbol: 'asc' },
    }),
    db.gazetteerCountry.findMany({ orderBy: { iso2: 'asc' } }),
    db.gazetteerCity.findMany(),
    db.transportStop.findMany({ orderBy: { id: 'asc' } }),
  ]);
  const passengerStops = await activePassengerStops();
  return {
    instruments,
    countries,
    cities,
    stops: stops.filter((stop) => !stop.id.startsWith('gtfs:') || passengerStops.has(stop.id)),
  };
}
export function resetSearchCatalog() {
  cached = undefined;
  cachedAt = 0;
}
export async function searchReferenceCatalogue() {
  if (!cached || Date.now() - cachedAt > 30000) {
    cached = await singleFlight('search:catalog', load);
    cachedAt = Date.now();
  }
  return cached;
}
export async function groupedSearch(input: SearchInput & { language?: Language }, userId?: string) {
  const language = input.language ?? (userId ? (await getPreferences(userId)).language : 'et'),
    [articles, data] = await Promise.all([
      searchArticles(input, userId).catch((error: unknown) => {
        if (
          error instanceof AppError &&
          ['FEATURE_DISABLED', 'FEATURE_FLAGS_UNAVAILABLE'].includes(error.code)
        )
          return {
            items: [],
            total: 0,
            totalExact: true,
            match: 'none' as const,
            updatedAt: new Date().toISOString(),
            stale: error.code === 'FEATURE_FLAGS_UNAVAILABLE',
          };
        throw error;
      }),
      searchReferenceCatalogue(),
    ]);
  const countries = data.countries.map((country) => {
    const capital = data.cities.find(
      (city) =>
        city.countryIso2 === country.iso2 &&
        city.name.toLocaleLowerCase('en') === country.capital?.toLocaleLowerCase('en'),
    );
    return {
      iso2: country.iso2,
      name: language === 'et' ? country.nameEt : country.nameEn,
      name_et: country.nameEt,
      name_en: country.nameEn,
      capital: capital ? (language === 'et' ? capital.nameEt : capital.name) : country.capital,
      lat: country.lat,
      lon: country.lon,
    };
  });
  const { updatedAt, stale, ...articleGroup } = articles;
  return {
    items: articles.items,
    total: articles.total,
    query: input.q,
    language,
    groups: {
      articles: articleGroup,
      stocks: matchCatalog(
        data.instruments,
        input.q,
        input.limit,
        (row) => `${row.symbol} ${row.name}`,
      ),
      countries: matchCatalog(
        countries,
        input.q,
        input.limit,
        (row) => `${row.iso2} ${row.name_et} ${row.name_en} ${row.capital ?? ''}`,
      ),
      stops: matchCatalog(
        data.stops,
        input.q,
        input.limit,
        (row) => `${row.name} ${row.code ?? ''}`,
      ),
    },
    updatedAt,
    stale,
  };
}
