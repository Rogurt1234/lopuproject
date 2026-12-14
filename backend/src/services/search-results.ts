import type { Request, Response } from 'express';
import type { SearchInput } from '../db/search.js';
import type { UiLocale } from '../lib/ui-locale.js';
import { requestUiLocale, UI_LOCALES } from '../lib/ui-locale.js';
import { dataDisplayName } from '../lib/ui-data.js';
import { wordSearchScore } from '../lib/fuzzy-search.js';
import {
  searchResultSchema,
  unifiedSearchSchema,
  type SearchResult,
} from '../api/search-result-types.js';
import { groupedSearch, searchReferenceCatalogue } from './search.js';
import { settingsCatalogue } from './settings-schema.js';
import {
  householdSearchEntries,
  HOUSEHOLD_SCAN_LIMIT,
  searchMemberships,
} from './search-household.js';
import { searchIntents } from './search-intents.js';
import { searchResultPage } from './search-result-page.js';

const PER_TYPE_LIMIT = 100;
type Input = SearchInput & { language?: 'et' | 'en'; resultCursor?: string };
export function rankSearchEntries(
  entries: { hit: SearchResult; terms: string[] }[],
  query: string,
) {
  const counts = new Map<string, number>();
  return entries
    .map(({ hit, terms }) => ({
      hit,
      score: Math.max(
        wordSearchScore(query, hit.title) * 1.25,
        wordSearchScore(query, terms.join(' ')),
      ),
    }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || (a.hit.id < b.hit.id ? -1 : a.hit.id > b.hit.id ? 1 : 0))
    .filter(({ hit }) => {
      const count = counts.get(hit.type) ?? 0;
      counts.set(hit.type, count + 1);
      return count < PER_TYPE_LIMIT;
    })
    .map(({ hit }) => searchResultSchema.parse(hit));
}
function countryName(iso2: string, locale: UiLocale, fallback: string) {
  return dataDisplayName('region', iso2, locale) ?? fallback;
}
export async function unifiedSearch(req: Request, res: Response, input: Input) {
  const paging = searchResultPage(req, res, input.resultCursor),
    locale = requestUiLocale(req, res);
  const [legacy, references, settings, memberships] = await Promise.all([
    groupedSearch({ ...input, limit: PER_TYPE_LIMIT }, req.user?.id),
    searchReferenceCatalogue(),
    settingsCatalogue(),
    searchMemberships(req.user?.id),
  ]);
  const access = paging.accessHash(JSON.stringify(memberships));
  const entries = searchIntents(settings.items, locale);
  const add = (hit: SearchResult, terms: string[] = []) =>
    entries.push({ hit, terms: [hit.title, hit.description ?? '', ...terms] });
  const common = { capability: null, requiresLogin: false };
  for (const article of legacy.items)
    add({
      ...common,
      id: 'article:' + article.id,
      type: 'article',
      title: article.title.slice(0, 1000),
      description: article.summary.slice(0, 2000),
      capability: 'data.news',
      target: { kind: 'article', articleId: article.id, url: article.url },
    });
  for (const stock of legacy.groups.stocks.items)
    add({
      ...common,
      id: 'stock:' + stock.symbol,
      type: 'stock',
      title: stock.name.slice(0, 1000),
      description: stock.symbol,
      capability: 'data.markets',
      target: { kind: 'stock', symbol: stock.symbol },
    });
  for (const country of references.countries)
    add(
      {
        ...common,
        id: 'country:' + country.iso2,
        type: 'country',
        title: countryName(country.iso2, locale, country.nameEn),
        description: null,
        capability: 'data.countries',
        target: { kind: 'country', iso2: country.iso2 },
      },
      [
        country.iso2,
        country.nameEt,
        country.nameEn,
        country.nameRu ?? '',
        ...UI_LOCALES.map((lang) => countryName(country.iso2, lang, country.nameEn)),
      ],
    );
  for (const stop of legacy.groups.stops.items)
    add({
      ...common,
      id: 'stop:' + stop.id,
      type: 'stop',
      title: stop.name.slice(0, 1000),
      description: stop.code,
      capability: 'data.transport',
      target: { kind: 'stop', stopId: stop.id },
    });
  entries.push(...(await householdSearchEntries(memberships.map((row) => row.householdId))));
  const ranked = rankSearchEntries(entries, input.q);
  paging.verifyAccess(
    access,
    paging.accessHash(JSON.stringify(await searchMemberships(req.user?.id))),
  );
  const results = unifiedSearchSchema.parse({
    ...paging.finish(ranked, access, input.limit),
    locale,
    selection: {
      kind: 'current-view',
      size: ranked.length,
      perTypeLimit: PER_TYPE_LIMIT,
      householdScanLimit: HOUSEHOLD_SCAN_LIMIT,
    },
    privateScope: { available: Boolean(req.user), reason: req.user ? null : 'AUTH_REQUIRED' },
  });
  return {
    ...legacy,
    items: legacy.items.slice(0, input.limit),
    groups: {
      articles: {
        ...legacy.groups.articles,
        items: legacy.groups.articles.items.slice(0, input.limit),
      },
      stocks: { ...legacy.groups.stocks, items: legacy.groups.stocks.items.slice(0, input.limit) },
      countries: {
        ...legacy.groups.countries,
        items: legacy.groups.countries.items.slice(0, input.limit),
      },
      stops: { ...legacy.groups.stops, items: legacy.groups.stops.items.slice(0, input.limit) },
    },
    results,
    stale: legacy.stale || settings.stale,
    source: {
      id: 'hommik:search',
      type: 'derived',
      observedAt: legacy.updatedAt,
    },
  };
}
