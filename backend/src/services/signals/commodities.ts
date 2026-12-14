import { z } from 'zod';
import type { Language } from '../../lib/localization.js';
import { provider, sourceJson } from '../maps/provider.js';
import { currencyHistory } from '../currency-history.js';
import { sourceConfigured } from '../maps/sources.js';
const definitions = [
  {
    id: 'brent' as const,
    symbol: 'BZ=F',
    name_et: 'Brenti toornafta futuur',
    name_en: 'Brent crude futures',
    currency: 'USD',
    unit: 'USD/barrel',
  },
  {
    id: 'ttf' as const,
    symbol: 'TTF=F',
    name_et: 'TTF maagaasi futuur',
    name_en: 'Dutch TTF natural gas futures',
    currency: 'EUR',
    unit: 'EUR/MWh',
  },
  {
    id: 'gold' as const,
    symbol: 'GC=F',
    name_et: 'Kulla futuur',
    name_en: 'Gold futures',
    currency: 'USD',
    unit: 'USD/troy ounce',
  },
  {
    id: 'wheat' as const,
    symbol: 'ZW=F',
    name_et: 'Nisu futuur',
    name_en: 'Wheat futures',
    currency: 'USD',
    unit: 'US cents/bushel',
  },
];
const quoteSchema = z.object({
  price: z.number().positive(),
  currency: z.string(),
  changePct: z.number().nullable(),
  observedAt: z.string(),
});
const seriesSchema = quoteSchema.extend({
  history: z.array(z.object({ date: z.iso.date(), price: z.number().finite() })).max(100),
});
export function parseCommoditySeries(value: unknown) {
  const quote = parseCommodity(value);
  const chart = z
    .object({
      chart: z.object({
        result: z
          .array(
            z.object({
              timestamp: z.array(z.number().finite()).optional(),
              indicators: z
                .object({
                  quote: z.array(z.object({ close: z.array(z.number().finite().nullable()) })),
                })
                .optional(),
            }),
          )
          .nullable(),
      }),
    })
    .parse(value).chart.result?.[0];
  const history = new Map<string, { date: string; price: number }>(),
    closes = chart?.indicators?.quote[0]?.close ?? [];
  for (const [index, time] of (chart?.timestamp ?? []).entries()) {
    const price = closes[index],
      date = new Date(time * 1000);
    if (price === null || price === undefined || !Number.isFinite(+date)) continue;
    const iso = date.toISOString().slice(0, 10);
    if (!z.iso.date().safeParse(iso).success) continue;
    history.set(iso, { date: iso, price });
  }
  return {
    ...quote,
    history: [...history.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-100),
  };
}
export function commodityEuroPrice(
  id: string,
  currency: string,
  price: number,
  date: string,
  rates: { date: string; rate: number }[],
) {
  const scaled = id === 'wheat' ? price / 100 : price;
  if (currency === 'EUR') return { priceEur: scaled, fxDate: null };
  if (!['USD', 'USX', 'USC'].includes(currency)) return { priceEur: null, fxDate: null };
  const row = rates
    .filter((row) => row.date <= date && Number.isFinite(row.rate) && row.rate > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  if (!row || Date.parse(date) - Date.parse(row.date) > 7 * 86400000)
    return { priceEur: null, fxDate: null };
  return { priceEur: scaled / row.rate, fxDate: row.date };
}
const commodityCopy = {
  brent: {
    et: 'Nafta hind mõjutab mootorikütuse ja transpordi kulusid.',
    en: 'Oil prices affect road-fuel and transport costs.',
  },
  ttf: {
    et: 'Maagaasi hind mõjutab gaasielektrijaamade kulusid ja elektrihinda.',
    en: 'Natural gas prices affect gas-fired generation costs and electricity prices.',
  },
  gold: {
    et: 'Kulla hind näitab nõudlust väärismetalli järele ja reageerib intressidele ning riskidele.',
    en: 'Gold prices reflect demand for the metal and respond to interest rates and risk.',
  },
  wheat: {
    et: 'Nisu hind mõjutab toidu tootmise kulusid.',
    en: 'Wheat prices affect food production costs.',
  },
};
export function parseCommodity(value: unknown) {
  const raw = z
    .object({
      chart: z.object({
        result: z
          .array(
            z.object({
              meta: z.object({
                regularMarketPrice: z.number().positive(),
                regularMarketTime: z.number(),
                currency: z.string(),
                regularMarketChangePercent: z.number().optional(),
                previousClose: z.number().optional(),
                chartPreviousClose: z.number().optional(),
              }),
            }),
          )
          .nullable(),
      }),
    })
    .parse(value).chart.result?.[0]?.meta;
  if (!raw) throw new Error('NO_COMMODITY_QUOTE');
  const previous = raw.previousClose ?? raw.chartPreviousClose;
  return {
    price: raw.regularMarketPrice,
    currency: raw.currency,
    changePct:
      raw.regularMarketChangePercent ??
      (previous ? (raw.regularMarketPrice / previous - 1) * 100 : null),
    observedAt: new Date(raw.regularMarketTime * 1000).toISOString(),
  };
}
export async function commodities(language: Language = 'et') {
  await (await import('../flags/index.js')).assertFeatureRule('data.signals');
  const fx = sourceConfigured('commodities')
    ? await currencyHistory('USD', 110)
    : { history: [], stale: false };
  const items = await Promise.all(
    definitions.map(async (definition) => {
      const result = await provider(
        'commodities',
        `commodity:${definition.id}:v38`,
        300000,
        seriesSchema.parse,
        () =>
          sourceJson(
            `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(definition.symbol)}?range=3mo&interval=1d`,
          ).then((value) => {
            const parsed = parseCommoditySeries(value);
            const allowed = definition.currency === 'EUR' ? ['EUR'] : ['USD', 'USX', 'USC'];
            if (!allowed.includes(parsed.currency)) throw new Error('COMMODITY_CURRENCY_MISMATCH');
            return parsed;
          }),
      );
      const current = result.data
        ? commodityEuroPrice(
            definition.id,
            result.data.currency,
            result.data.price,
            result.data.observedAt.slice(0, 10),
            fx.history,
          )
        : { priceEur: null, fxDate: null };
      return {
        ...definition,
        ...current,
        eurUnit:
          definition.id === 'brent'
            ? 'EUR/barrel'
            : definition.id === 'ttf'
              ? 'EUR/MWh'
              : definition.id === 'gold'
                ? 'EUR/troy ounce'
                : 'EUR/bushel',
        history: (result.data?.history ?? []).map((row) => ({
          ...row,
          ...commodityEuroPrice(
            definition.id,
            result.data!.currency,
            row.price,
            row.date,
            fx.history,
          ),
        })),
        whyItMatters: commodityCopy[definition.id],
        price: result.data?.price ?? null,
        currency: result.data?.currency ?? definition.currency,
        changePct: result.data?.changePct ?? null,
        observedAt: result.data?.observedAt ?? null,
        source: 'Yahoo Finance',
        sourceUrl: `https://finance.yahoo.com/quote/${encodeURIComponent(definition.symbol)}/`,
        attribution: language === 'et' ? 'Allikas: Yahoo Finance' : 'Source: Yahoo Finance',
        available: result.available,
        updatedAt: result.updatedAt,
        stale: result.stale || Boolean(result.data && result.data.currency !== 'EUR' && fx.stale),
      };
    }),
  );
  return {
    items,
    available: items.some((item) => item.available),
    updatedAt: items.map((item) => item.updatedAt).sort()[0]!,
    stale: items.some((item) => item.stale),
  };
}
