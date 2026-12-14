import { db } from '../db/client.js';
import type { Language } from '../lib/localization.js';
import { bankData, localizedBankData } from './signals/central-banks.js';
import { visibleArticleWhere, visibleEventWhere } from './admin/curation.js';
import { panelSchema } from '../validation.js';
import { tariffCatalog, priceFinal, energySettings } from './energy.js';
import type { EnergySettings } from '../api/energy-types.js';
import { listLayers } from './maps/layers.js';
import { mapPresets } from './maps/presets.js';
import { INSTRUMENTS, localizedInstrument } from '../db/symbols.js';
import { quoteSchema } from './markets.js';
import { NEWS_CATEGORIES, CATEGORY_LABELS } from '../lib/news-categories.js';
import { muteSuggestions } from '../lib/mute-suggestions.js';
import gazetteerCountries from '../../prisma/data/gazetteer-countries.json' with { type: 'json' };
import gazetteerCities from '../../prisma/data/gazetteer-cities.json' with { type: 'json' };
import { getPreferences } from './preferences.js';
import { sampleCache } from './sample-cache.js';
import { weatherDataSchema } from './weather.js';
import { currencyDataSchema } from './currency.js';
import { licensedMarketMode, approvedMarketSamples, marketSafeDigest } from './market-policy.js';
const suggestionEntities = [
  ...gazetteerCountries.flatMap((c) => [c.nameEn, c.nameEt]),
  ...gazetteerCities.flatMap((c) => [c.name, c.nameEt]),
  ...INSTRUMENTS.map((i) => i.name),
  ...Object.values(CATEGORY_LABELS).flat(),
];
const meta = () => ({ updatedAt: new Date().toISOString(), stale: false as const });
export const marketPresets = [
  {
    id: 'tallinn',
    name_et: 'Tallinna börs',
    name_en: 'Tallinn exchange',
    symbols: ['TAL1T', 'LHV1T', 'MRK1T', 'TSM1T'],
  },
  {
    id: 'baltic',
    name_et: 'Baltikumi börsid',
    name_en: 'Baltic exchanges',
    symbols: ['TAL1T', 'IGN1L', 'DGR1T'],
  },
  {
    id: 'us-tech',
    name_et: 'USA tehnoloogia',
    name_en: 'US technology',
    symbols: ['AAPL', 'MSFT', 'NVDA', 'GOOGL'],
  },
  {
    id: 'eu-large',
    name_et: 'Euroopa suurettevõtted',
    name_en: 'European large caps',
    symbols: ['SAP.DE', 'ASML.AS', 'SIE.DE', 'MC.PA'],
  },
  { id: 'indices', name_et: 'Indeksid', name_en: 'Indices', symbols: ['^GSPC', '^NDX', '^GDAXI'] },
  { id: 'crypto', name_et: 'Krüptovara', name_en: 'Crypto', symbols: ['BTC', 'ETH'] },
  {
    id: 'commodities',
    name_et: 'Toorained',
    name_en: 'Commodities',
    symbols: INSTRUMENTS.filter((i) => i.kind === 'commodity').map((i) => i.symbol),
  },
].map((preset) => ({ ...preset }));
const labels = [
  [
    'Uudised',
    'News',
    'Olulised lood sinu valitud allikatest',
    'Important stories from your selected outlets',
  ],
  ['Ilm', 'Weather', 'Kohalik ilm ja prognoos', 'Local conditions and forecast'],
  ['Elekter', 'Electricity', 'Lõpphind ja soodsaim aeg', 'Final prices and cheapest windows'],
  ['Turud', 'Markets', 'Sinu jälgitavad väärtpaberid', 'Your watched instruments'],
  ['Valuutad', 'Currency', 'Euro võrdluskursid', 'Euro reference rates'],
  ['Maailmakaart', 'World map', 'Sündmused kaardil', 'Mapped events'],
  ['Läänemeri', 'Baltic Sea', 'Energia ja ühendused', 'Energy and connections'],
  ['Signaalid', 'Signals', 'Majandusnäitajad', 'Economic indicators'],
  ['Transport', 'Transport', 'Valitud peatuste väljumised', 'Selected stop departures'],
  ['Kalender', 'Calendar', 'Sinu kalendrisündmused', 'Your calendar events'],
  ['Hommikukokkuvõte', 'Morning digest', 'Päeva alguse ülevaade', 'A briefing to start your day'],
];
function sampleValue<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === 'fulfilled' ? result.value : null;
}
export async function featureCatalog(userId?: string, guest?: EnergySettings, locale?: Language) {
  const preferences = await getPreferences(userId);
  const language = locale ?? preferences.language;
  const results = await Promise.allSettled([
    db.article.findFirst({
      where: { ...visibleArticleWhere(), source: { active: true } },
      orderBy: { publishedAt: 'desc' },
      include: { source: true },
    }),
    db.electricityPrice.findFirst({
      where: { area: 'ee', from: { lte: new Date() }, to: { gt: new Date() } },
    }),
    db.worldEvent.findFirst({ where: visibleEventWhere(), orderBy: { updatedAt: 'desc' } }),
    sampleCache('weather:' + preferences.city.id, false, weatherDataSchema),
    licensedMarketMode()
      ? approvedMarketSamples(preferences.watchlist).then((rows) => rows[0] ?? null)
      : sampleCache('market:v2:', true),
    sampleCache('currency:EUR', false, currencyDataSchema),
    sampleCache('v4:baltic:system'),
    sampleCache('v4:central-bank:', true),
    sampleCache('transport:departures:', true),
    userId ? db.digest.findFirst({ where: { userId }, orderBy: { date: 'desc' } }) : null,
  ]);
  const article = sampleValue(results[0]),
    prices = sampleValue(results[1]),
    event = sampleValue(results[2]),
    weather = sampleValue(results[3]),
    markets = sampleValue(results[4]),
    currency = sampleValue(results[5]),
    baltic = sampleValue(results[6]),
    signals = sampleValue(results[7]),
    transport = sampleValue(results[8]),
    digest = sampleValue(results[9]);
  const bank = bankData.safeParse(signals?.payload);
  const quote = quoteSchema.safeParse(markets?.payload);
  const samples: Record<string, unknown> = {
    news: article
      ? {
          title: article.title,
          summary: article.summary,
          source: article.source.name,
          url: article.url,
          publishedAt: article.publishedAt.toISOString(),
        }
      : null,
    weather: weather?.payload ?? null,
    electricity: prices
      ? ((
          await Promise.resolve()
            .then(async () =>
              priceFinal(
                [
                  {
                    from: prices.from.toISOString(),
                    to: prices.to.toISOString(),
                    price: prices.priceEurMwh,
                  },
                ],
                await energySettings(userId, guest),
                prices.from,
              ),
            )
            .catch(() => ({ prices: [] }))
        ).prices[0] ?? null)
      : null,
    markets: quote.success ? localizedInstrument(quote.data, language) : (markets?.payload ?? null),
    currency: currency?.payload ?? null,
    map: event
      ? { title: event.title, location: event.location, importance: event.importance }
      : null,
    baltic: baltic?.payload ?? null,
    signals: bank.success ? localizedBankData(bank.data, language) : null,
    transport: transport?.payload ?? null,
    digest: digest ? marketSafeDigest(digest.content, digest.marketPolicy) : null,
  };
  const { snapshotSection } = await import('./sections.js');
  const expiries: Record<string, Date | undefined> = {
    weather: weather?.expiresAt,
    markets: markets?.expiresAt,
    currency: currency?.expiresAt,
    baltic: baltic?.expiresAt,
    signals: signals?.expiresAt,
    transport: transport?.expiresAt,
  };
  return {
    sections: Object.fromEntries(
      panelSchema.options.map((id) => [
        id,
        snapshotSection(
          samples[id],
          Boolean(expiries[id] && +expiries[id]! < Date.now()),
          language,
        ),
      ]),
    ),
    features: panelSchema.options.map((id, i) => ({
      id,
      name_et: labels[i]![0]!,
      name_en: labels[i]![1]!,
      description_et: labels[i]![2]!,
      description_en: labels[i]![3]!,
      requirements:
        id === 'transport' ? ['favouriteStops'] : id === 'electricity' ? ['energy-settings'] : [],
      sample: samples[id] ?? null,
    })),
    ...meta(),
    stale: [weather, markets, currency, baltic, signals, transport].some(
      (row) => row && +row.expiresAt < Date.now(),
    ),
  };
}
export async function newsCatalog() {
  const sources = await db.newsSource.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    }),
    counts = await db.article.groupBy({
      by: ['sourceId'],
      where: { firstSeenAt: { gte: new Date(Date.now() - 86400000) } },
      _count: true,
    }),
    headlines = await db.article.findMany({
      where: { ...visibleArticleWhere(), publishedAt: { gte: new Date(Date.now() - 86400000) } },
      select: { title: true },
      take: 2000,
      orderBy: { publishedAt: 'desc' },
    });
  const categories = NEWS_CATEGORIES.map((id) => [id, ...CATEGORY_LABELS[id]]);
  return {
    categories: categories.map(([id, name_et, name_en]) => ({
      id: id!,
      name_et: name_et!,
      name_en: name_en!,
    })),
    sources: sources.map((s) => ({
      id: s.id,
      name: s.name,
      region: s.region,
      language: s.language,
      initials: s.name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join('')
        .toUpperCase(),
      logoUrl: null,
      articlesPerDay: counts.find((c) => c.sourceId === s.id)?._count ?? 0,
    })),
    suggestedMutedTopics: muteSuggestions(
      headlines.map((a) => a.title),
      suggestionEntities,
    ),
    ...meta(),
  };
}
export async function energyCatalog() {
  const t = await tariffCatalog();
  return {
    operators: [...new Set(t.networks.map((n) => n.operator))].map((id) => ({
      id,
      name: t.networks.find((n) => n.operator === id)!.operatorName,
      billHint_et:
        id === 'imatra'
          ? 'Arve päises: Imatra Elekter. Väikese tarbimise korral võib kehtida miinimumarve.'
          : 'Leia võrguettevõtja ja pakett oma võrguarvelt.',
      billHint_en:
        id === 'imatra'
          ? 'Imatra Elekter on your network invoice. A minimum invoice may apply at low consumption.'
          : 'Find the operator and package on your network invoice.',
      packages: t.networks.filter((n) => n.operator === id),
    })),
    components: t.components,
    updatedAt: t.updatedAt,
    stale: t.stale,
  };
}
export async function mapCatalog() {
  const l = await listLayers();
  return { layers: l.layers, presets: mapPresets, updatedAt: l.updatedAt, stale: l.stale };
}
