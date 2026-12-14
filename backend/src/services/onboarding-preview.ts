import { db } from '../db/client.js';
import { normalizePreferences, type getPreferences } from './preferences.js';
import { getNews } from './news.js';
import { priceFinal } from './energy.js';
import { sampleCache } from './sample-cache.js';
import { weatherDataSchema } from './weather.js';
import { currencyDataSchema } from './currency.js';
import { config } from '../config.js';
import { licensedMarketMode, approvedMarketSamples, licensedCacheKey } from './market-policy.js';
import { snapshotSection } from './sections.js';
export async function onboardingPreview(
  base: Awaited<ReturnType<typeof getPreferences>>,
  patch: Record<string, unknown>,
) {
  const preferences = await normalizePreferences(base, patch),
    enabled = preferences.features.enabled,
    now = new Date();
  const results = await Promise.allSettled([
    enabled.includes('news')
      ? getNews({ limit: 5, sort: 'top' }, undefined, {
          cacheOnly: true,
          candidateLimit: 200,
          preferences,
        })
      : null,
    enabled.includes('weather')
      ? sampleCache(`weather:${preferences.city.id}`, false, weatherDataSchema)
      : null,
    enabled.includes('electricity')
      ? db.electricityPrice.findFirst({
          where: { area: 'ee', from: { lte: now }, to: { gt: now } },
        })
      : null,
    enabled.includes('markets')
      ? licensedMarketMode()
        ? approvedMarketSamples(preferences.watchlist)
        : db.apiCache.findMany({
            where: {
              key: { in: preferences.watchlist.flatMap((s) => [`market:v2:${s}`, `quote:${s}`]) },
              ...(config.NODE_ENV !== 'test' ? { origin: 'real' } : {}),
            },
          })
      : [],
    enabled.includes('currency') ? sampleCache('currency:EUR', false, currencyDataSchema) : null,
  ]);
  const news = results[0].status === 'fulfilled' ? results[0].value : null;
  const weather = results[1].status === 'fulfilled' ? results[1].value : null;
  const slot = results[2].status === 'fulfilled' ? results[2].value : null;
  const markets = results[3].status === 'fulfilled' ? results[3].value : [];
  const currency = results[4].status === 'fulfilled' ? results[4].value : null;
  let electricity = null;
  if (slot) {
    const { paysForElectricity: _, ...settings } = preferences.energy;
    try {
      electricity =
        (
          await priceFinal(
            [{ from: slot.from.toISOString(), to: slot.to.toISOString(), price: slot.priceEurMwh }],
            settings,
            slot.from,
          )
        ).prices[0] ?? null;
    } catch {
      electricity = null;
    }
  }
  const response = {
    news: { items: news?.items ?? [], available: Boolean(news?.items.length) },
    weather: weather?.payload ?? null,
    currency: currency?.payload ?? null,
    electricity,
    markets: markets.length
      ? preferences.watchlist.flatMap((symbol) => {
          const quote =
            markets.find(
              (row) => licensedMarketMode() && row.key === licensedCacheKey('quote', symbol),
            ) ??
            markets.find((row) => row.key === `market:v2:${symbol}`) ??
            markets.find((row) => row.key === `quote:${symbol}`);
          return quote ? [quote.payload] : [];
        })
      : null,
    enabled,
    updatedAt:
      [
        weather?.fetchedAt.toISOString(),
        currency?.fetchedAt.toISOString(),
        news?.updatedAt,
        slot?.from.toISOString(),
      ]
        .filter((x): x is string => Boolean(x))
        .sort()[0] ?? now.toISOString(),
    stale: Boolean(
      (weather && +weather.expiresAt < +now) ||
        (currency && +currency.expiresAt < +now) ||
        markets.some((m) => +m.expiresAt < +now) ||
        news?.stale,
    ),
    cacheOnly: true as const,
  };
  const sections = {
    news: snapshotSection(response.news, Boolean(news?.stale)),
    weather: snapshotSection(response.weather, Boolean(weather && +weather.expiresAt < +now)),
    electricity: snapshotSection(response.electricity),
    markets: snapshotSection(
      response.markets,
      markets.some((row) => +row.expiresAt < +now),
    ),
    currency: snapshotSection(response.currency, Boolean(currency && +currency.expiresAt < +now)),
  };
  return {
    ...response,
    sections,
    stale:
      response.stale ||
      Object.entries(sections).some(
        ([key, section]) =>
          enabled.includes(key as keyof typeof sections) && section.status !== 'ok',
      ),
  };
}
