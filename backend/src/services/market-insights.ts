import { balticCapitalization, balticDaily } from './baltic-data.js';
import { z } from 'zod';
import { db } from '../db/client.js';
import { cached } from './cache.js';
import { fetchJson } from '../lib/http.js';
import { config } from '../config.js';
import { loadChart, requireInstrument } from './market-candles.js';
import { getCurrency } from './currency.js';
import { serializeArticle } from './news.js';
import { matchesSuppression } from './news-ranking.js';
import { AppError } from '../lib/errors.js';
import { feedHealth } from './feed-health.js';
import { localizedSector, type SectorLanguage } from '../lib/market-sectors.js';
import { marketProvider } from './market-provider.js';
import { licensedMarketMode } from './market-policy.js';
export type Universe = 'baltic' | 'us' | 'eu';
const nullable = z.number().nullable();
const profileData = z.object({
  symbol: z.string(),
  name: z.string(),
  exchange: z.string(),
  currency: z.string(),
  sector: z.string().nullable(),
  marketCap: nullable,
  fiftyTwoWeekLow: nullable,
  fiftyTwoWeekHigh: nullable,
  peRatio: nullable,
  dividendYield: nullable,
  provider: z.string(),
  sourceStale: z.boolean().default(false),
  sourceUpdatedAt: z.iso.datetime({ offset: true }).optional(),
});
const factsSchema = z.object({
  symbol: z.string(),
  marketCap: nullable,
  sector: z.string().nullable(),
  peRatio: nullable,
  dividendYield: nullable,
});
const secondarySymbols: Record<string, string> = {
  'SAP.DE': 'SAP',
  'ASML.AS': 'ASML',
  'SIE.DE': 'SIEGY',
  'MC.PA': 'LVMUY',
};
const sectorReference: Record<string, string> = {
  TAL1T: 'Industrials',
  LHV1T: 'Financials',
  CPA1T: 'Financials',
  TSM1T: 'Industrials',
  TKM1T: 'Consumer Staples',
  MRK1T: 'Industrials',
  TVE1T: 'Utilities',
  HAE1T: 'Industrials',
  IGN1L: 'Utilities',
  TEL1L: 'Communication Services',
  ROE1L: 'Financials',
  DGR1R: 'Financials',
  AAPL: 'Technology',
  MSFT: 'Technology',
  NVDA: 'Technology',
  GOOGL: 'Communication Services',
  AMZN: 'Consumer Discretionary',
  META: 'Communication Services',
  TSLA: 'Consumer Discretionary',
  IBM: 'Technology',
  JPM: 'Financials',
  V: 'Financials',
  'SAP.DE': 'Technology',
  'ASML.AS': 'Technology',
  'SIE.DE': 'Industrials',
  'MC.PA': 'Consumer Discretionary',
};
export function numeric(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !/[0-9]/.test(value)) return null;
  const number = Number(value.replace(/[$€£,%\s]/g, ''));
  return Number.isFinite(number) ? number : null;
}
async function screenerFacts() {
  return cached('v3:fundamentals:screener', 6 * 3600_000, z.array(factsSchema).parse, async () => {
    const active = await db.instrument.findMany({ where: { kind: 'stock', active: true } }),
      symbols = new Set(active.map((row) => secondarySymbols[row.symbol] ?? row.symbol));
    const raw = z
      .object({
        data: z.object({
          rows: z.array(
            z.object({ symbol: z.string(), marketCap: z.string(), sector: z.string() }),
          ),
        }),
      })
      .parse(
        await fetchJson('https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true'),
      );
    return raw.data.rows
      .filter((row) => symbols.has(row.symbol))
      .map((row) => ({
        symbol: row.symbol,
        marketCap: (numeric(row.marketCap) ?? 0) > 0 ? numeric(row.marketCap) : null,
        sector: row.sector || null,
        peRatio: null,
        dividendYield: null,
      }));
  });
}
async function yahooFacts() {
  return cached(
    'v3:fundamentals:yahoo-screener',
    6 * 3600_000,
    z.array(factsSchema).parse,
    async () => {
      const raw = z
        .object({
          finance: z.object({
            result: z.array(
              z.object({
                quotes: z.array(
                  z.object({
                    symbol: z.string(),
                    marketCap: z.number().optional(),
                    trailingPE: z.number().optional(),
                    dividendYield: z.number().optional(),
                  }),
                ),
              }),
            ),
          }),
        })
        .parse(
          await fetchJson(
            'https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?scrIds=most_actives&count=250',
          ),
        );
      return (raw.finance.result[0]?.quotes ?? []).map((row) => ({
        symbol: row.symbol,
        marketCap: row.marketCap ?? null,
        sector: null,
        peRatio: row.trailingPE ?? null,
        dividendYield: row.dividendYield === undefined ? null : row.dividendYield / 100,
      }));
    },
  );
}
async function nasdaqSummary(symbol: string) {
  return cached(`v3:fundamentals:summary:${symbol}`, 6 * 3600_000, factsSchema.parse, async () => {
    const result = z
      .object({
        data: z.object({ summaryData: z.record(z.string(), z.object({ value: z.string() })) }),
      })
      .parse(
        await fetchJson(
          `https://api.nasdaq.com/api/quote/${encodeURIComponent(symbol)}/summary?assetclass=stocks`,
        ),
      ).data.summaryData;
    return {
      symbol,
      marketCap: numeric(result.MarketCap?.value),
      sector: result.Sector?.value ?? null,
      peRatio: numeric(result.PE?.value),
      dividendYield: result.Yield?.value?.includes('%')
        ? (numeric(result.Yield.value) ?? 0) / 100
        : null,
    };
  });
}
async function finnhubFacts(symbol: string) {
  await (await import('./flags/index.js')).assertFeatureRule('integration.finnhub');
  return cached(
    `v3:fundamentals:finnhub:${symbol}`,
    6 * 3600_000,
    factsSchema.extend({ currency: z.string() }).parse,
    async () => {
      const headers = { 'X-Finnhub-Token': config.FINNHUB_KEY };
      const raw = z
        .object({
          currency: z.string(),
          marketCapitalization: z.number().optional(),
          finnhubIndustry: z.string().optional(),
        })
        .parse(
          await fetchJson(
            `https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(symbol)}`,
            headers,
          ),
        );
      let peRatio: number | null = null,
        dividendYield: number | null = null;
      try {
        const metrics = z
          .object({ metric: z.record(z.string(), z.unknown()) })
          .parse(
            await fetchJson(
              `https://finnhub.io/api/v1/stock/metric?symbol=${encodeURIComponent(symbol)}&metric=all`,
              headers,
            ),
          ).metric;
        peRatio = numeric(metrics.peTTM);
        const yieldValue = numeric(metrics.dividendYieldIndicatedAnnual);
        dividendYield = yieldValue === null ? null : yieldValue / 100;
      } catch {
        /* Optional metrics may require a different provider plan. */
      }
      return {
        symbol,
        currency: raw.currency,
        marketCap: raw.marketCapitalization ? raw.marketCapitalization * 1e6 : null,
        sector: raw.finnhubIndustry ?? null,
        peRatio,
        dividendYield,
      };
    },
  );
}
export async function legacyMarketProfile(symbol: string) {
  if (licensedMarketMode())
    throw new AppError(503, 'MARKET_PROVIDER_DISABLED', 'The legacy market adapter is disabled.');
  const instrument = await requireInstrument(symbol);
  const key = await (
    await import('./flags/market-cache.js')
  ).legacyMarketCacheKey(`v3:profile:${symbol}`);
  const result = await cached(key, 6 * 3600_000, profileData.parse, async () => {
    const us = ['NASDAQ', 'NYSE'].includes(instrument.exchange) && instrument.kind === 'stock',
      secondary = secondarySymbols[symbol],
      listed = us || Boolean(secondary),
      baltic = ['TLN', 'RIG', 'VLN'].includes(instrument.exchange);
    const [chart, screen, yahoo, summary, keyed, capital, daily] = await Promise.allSettled([
      loadChart(symbol, '1D'),
      listed ? screenerFacts() : Promise.resolve(null),
      listed ? yahooFacts() : Promise.resolve(null),
      us ? nasdaqSummary(symbol) : Promise.resolve(null),
      config.FINNHUB_KEY && us ? finnhubFacts(symbol) : Promise.resolve(null),
      baltic ? balticCapitalization() : Promise.resolve(null),
      baltic ? balticDaily() : Promise.resolve(null),
    ]);
    const observations = [chart, screen, yahoo, summary, keyed, capital, daily].flatMap((result) =>
      result.status === 'fulfilled' && result.value
        ? [{ updatedAt: result.value.updatedAt, stale: result.value.stale }]
        : [],
    );
    const meta = chart.status === 'fulfilled' ? chart.value.data.meta : null,
      s =
        screen.status === 'fulfilled'
          ? screen.value?.data.find((row) => row.symbol === (secondary ?? symbol))
          : undefined,
      y =
        yahoo.status === 'fulfilled'
          ? yahoo.value?.data.find((row) => row.symbol === (secondary ?? symbol))
          : undefined,
      n = summary.status === 'fulfilled' ? summary.value?.data : undefined,
      f = keyed.status === 'fulfilled' ? keyed.value?.data : undefined;
    const b =
        capital.status === 'fulfilled'
          ? capital.value?.data.rows.find((row) => row.symbol === symbol)
          : undefined,
      d =
        daily.status === 'fulfilled'
          ? daily.value?.data.find((row) => row.symbol === symbol)
          : undefined;
    if (!meta && !s && !n && !f && !b && !d)
      throw new Error('No real issuer profile data available.');
    const currency = meta?.currency ?? instrument.currency;
    let marketCap =
      b?.marketCap ?? f?.marketCap ?? n?.marketCap ?? s?.marketCap ?? y?.marketCap ?? null;
    const capCurrency = b?.marketCap ? 'EUR' : f?.marketCap ? f.currency : 'USD';
    if (marketCap !== null && currency !== capCurrency) {
      try {
        const fx = await getCurrency(),
          rates = new Map([['EUR', 1], ...fx.rates.map((rate) => [rate.code, rate.rate] as const)]);
        observations.push({ updatedAt: fx.updatedAt, stale: fx.stale });
        const from = rates.get(capCurrency),
          to = rates.get(currency);
        marketCap = from && to ? (marketCap / from) * to : null;
      } catch {
        marketCap = null;
      }
    }
    return {
      symbol,
      name: meta?.longName ?? meta?.shortName ?? instrument.name,
      exchange: instrument.exchange,
      currency,
      sector: d?.sector ?? f?.sector ?? n?.sector ?? s?.sector ?? sectorReference[symbol] ?? null,
      marketCap,
      fiftyTwoWeekLow: meta?.fiftyTwoWeekLow ?? null,
      fiftyTwoWeekHigh: meta?.fiftyTwoWeekHigh ?? null,
      peRatio: f?.peRatio ?? n?.peRatio ?? y?.peRatio ?? null,
      dividendYield: f?.dividendYield ?? n?.dividendYield ?? y?.dividendYield ?? null,
      provider: baltic
        ? 'nasdaq-baltic+yahoo'
        : f
          ? 'finnhub+yahoo'
          : listed
            ? 'nasdaq+yahoo'
            : 'yahoo',
      sourceStale: observations.some((observation) => observation.stale),
      sourceUpdatedAt: observations.map((observation) => observation.updatedAt).sort()[0],
    };
  });
  const { sourceStale, sourceUpdatedAt, ...profile } = result.data;
  return {
    ...profile,
    updatedAt: sourceUpdatedAt ?? result.updatedAt,
    stale: result.stale || sourceStale,
  };
}
export async function universeInstruments(universe: Universe) {
  return db.instrument.findMany({
    where: {
      active: true,
      kind: 'stock',
      exchange: {
        in:
          universe === 'baltic'
            ? ['TLN', 'RIG', 'VLN']
            : universe === 'us'
              ? ['NASDAQ', 'NYSE']
              : ['XETRA', 'AMS', 'PAR'],
      },
    },
    orderBy: { symbol: 'asc' },
  });
}
export async function marketProfile(symbol: string, language: SectorLanguage = 'en') {
  const profile = await marketProvider().profile(await requireInstrument(symbol));
  return {
    ...profile,
    ...(profile.sector
      ? localizedSector(profile.sector, language)
      : { sector: null, sectorId: null, sectorNames: null }),
  };
}
async function universeQuotes(universe: Universe) {
  const instruments = await universeInstruments(universe),
    rows: {
      symbol: string;
      name: string;
      currency: string;
      sector: string;
      marketCap: number | null;
      price: number | null;
      changePct: number | null;
      volume: number | null;
      updatedAt: string;
      stale: boolean;
    }[] = [];
  for (let offset = 0; offset < instruments.length; offset += 4)
    await Promise.all(
      instruments.slice(offset, offset + 4).map(async (instrument) => {
        const [quote, profile, local] = await Promise.allSettled([
            loadChart(instrument.symbol, '1D'),
            marketProfile(instrument.symbol),
            universe === 'baltic' && !licensedMarketMode() ? balticDaily() : Promise.resolve(null),
          ]),
          data = quote.status === 'fulfilled' ? quote.value : null,
          facts = profile.status === 'fulfilled' ? profile.value : null,
          meta = data?.data.meta,
          last = data?.data.candles.at(-1),
          first = data?.data.candles[0];
        const localData = local.status === 'fulfilled' ? local.value : null,
          localQuote = localData?.data.find((row) => row.symbol === instrument.symbol);
        const price = meta?.regularMarketPrice ?? last?.close ?? localQuote?.price ?? null,
          previous =
            meta?.previousClose ??
            meta?.chartPreviousClose ??
            (licensedMarketMode() ? undefined : first?.open);
        rows.push({
          symbol: instrument.symbol,
          name: instrument.name,
          currency: meta?.currency ?? instrument.currency,
          sector: localizedSector(
            facts?.sector ?? sectorReference[instrument.symbol] ?? 'Unknown',
            'en',
          ).sector,
          marketCap: facts?.marketCap ?? null,
          price,
          changePct:
            meta?.regularMarketChangePercent ??
            localQuote?.changePct ??
            (price !== null && previous ? (price / previous - 1) * 100 : null),
          volume: meta?.regularMarketVolume ?? last?.volume ?? localQuote?.volume ?? null,
          updatedAt:
            [data?.updatedAt, facts?.updatedAt, localQuote ? localData?.updatedAt : undefined]
              .filter((stamp): stamp is string => Boolean(stamp))
              .sort()[0] ?? new Date().toISOString(),
          stale:
            (!data && !localQuote) ||
            Boolean(data?.stale) ||
            Boolean(facts?.stale) ||
            Boolean(localQuote && localData?.stale),
        });
      }),
    );
  if (rows.length && rows.every((row) => row.price === null))
    throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'No universe quotes available.');
  return {
    rows,
    updatedAt: rows.map((row) => row.updatedAt).sort()[0] ?? new Date().toISOString(),
    stale: rows.some((row) => row.stale),
  };
}
export async function marketHeatmap(universe: Universe, language: SectorLanguage = 'en') {
  const { rows, ...meta } = await universeQuotes(universe),
    sectors = [...new Set(rows.map((row) => row.sector))].sort().map((sector) => ({
      ...localizedSector(sector, language),
      symbols: rows
        .filter((row) => row.sector === sector)
        .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0) || a.symbol.localeCompare(b.symbol))
        .map(({ symbol, name, currency, price, changePct, marketCap }) => ({
          symbol,
          name,
          currency,
          price,
          changePct,
          marketCap,
        })),
    }));
  return { universe, sectors, ...meta };
}
export async function marketMovers(universe: Universe, limit: number) {
  const { rows, ...meta } = await universeQuotes(universe);
  const usable = rows.filter(
      (row): row is typeof row & { price: number; changePct: number } =>
        row.price !== null && row.changePct !== null,
    ),
    dto = ({ symbol, name, currency, price, changePct, volume }: (typeof usable)[number]) => ({
      symbol,
      name,
      currency,
      price,
      changePct,
      volume,
    });
  return {
    universe,
    gainers: usable
      .filter((row) => row.changePct > 0)
      .sort((a, b) => b.changePct - a.changePct)
      .slice(0, limit)
      .map(dto),
    losers: usable
      .filter((row) => row.changePct < 0)
      .sort((a, b) => a.changePct - b.changePct)
      .slice(0, limit)
      .map(dto),
    mostActive: usable
      .filter((row) => row.volume !== null)
      .sort((a, b) => b.volume! - a.volume!)
      .slice(0, limit)
      .map(dto),
    ...meta,
  };
}
const aliases: Record<string, string[]> = {
  AAPL: ['Apple', 'Apple Inc'],
  MSFT: ['Microsoft'],
  NVDA: ['Nvidia'],
  GOOGL: ['Google', 'Alphabet'],
  AMZN: ['Amazon', 'Amazon.com'],
  META: ['Meta', 'Facebook', 'Meta Platforms'],
  TSLA: ['Tesla'],
  IBM: ['IBM', 'International Business Machines'],
  JPM: ['JPMorgan', 'JPMorgan Chase'],
  V: ['Visa'],
  TAL1T: ['Tallink'],
  LHV1T: ['LHV', 'LHV Pank', 'LHV Group', 'Lõhmus Haavel Viisemann'],
  CPA1T: ['Coop Pank'],
  'SAP.DE': ['SAP'],
  'ASML.AS': ['ASML'],
  'SIE.DE': ['Siemens'],
  'MC.PA': ['LVMH', 'Louis Vuitton'],
};
const keyPeople: Record<string, { names: string[]; sourceUrl: string }> = {
  LHV1T: { names: ['Rain Lõhmus', 'Andres Viisemann'], sourceUrl: 'https://www.lhv.ee/en/about/' },
  NVDA: {
    names: ['Jensen Huang', 'Jen-Hsun Huang'],
    sourceUrl: 'https://nvidianews.nvidia.com/bios/jensen-huang',
  },
};
const segmenter = new Intl.Segmenter('et', { granularity: 'sentence' });
function hasTerm(text: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(text);
}
export function matchesCompany(title: string, summary: string, symbol: string, name: string) {
  const firstSentence = segmenter.segment(summary)[Symbol.iterator]().next().value?.segment ?? '';
  const text = title + ' ' + firstSentence,
    finance =
      /stock|share|nasdaq|nyse|ticker|earnings|revenue|profit|invest|aktsia|börs|kasum|käive|makse|payment|iphone|ipad|macbook|e commerce|cloud|pilveteenus|акци|выручк|прибыл|банк|платеж|платёж/i.test(
        text,
      );
  if (
    new RegExp(`\\$${symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(
      text,
    ) ||
    text.includes('(' + symbol + ')') ||
    new RegExp(
      `(?:NASDAQ|NYSE|TLN):\\s*${symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`,
      'iu',
    ).test(text)
  )
    return true;
  if (symbol.length >= 3 && hasTerm(text, symbol) && finance) return true;
  if (name.length >= 5 && hasTerm(text, name)) return true;
  if (keyPeople[symbol]?.names.some((person) => hasTerm(text, person))) return true;
  const short = name.replace(/\b(?:Inc|Corporation|Corp|Company|PLC|SE|AG|AS)\b\.?/gi, '').trim();
  return [...(aliases[symbol] ?? []), short]
    .filter((alias) => alias.length >= 3)
    .some(
      (alias) =>
        hasTerm(text, alias) &&
        (!['Apple', 'Amazon', 'Meta', 'Visa', 'Alphabet'].includes(alias) ||
          (finance &&
            !/apple (?:harvest|pie|orchard)|amazon (?:forest|rainforest)|visa (?:requirements|application|tourist|travel)|meta analysis/iu.test(
              text,
            )) ||
          hasTerm(text, alias + ' Inc')),
    );
}
export async function marketNews(symbol: string, limit: number, userId?: string) {
  const { visibleArticleWhere } = await import('./admin/curation.js');
  const instrument = await requireInstrument(symbol),
    filters = userId ? await db.newsFilter.findMany({ where: { userId } }) : [],
    rows = await db.article.findMany({
      where: { ...visibleArticleWhere(), source: { active: true } },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: 2000,
      include: {
        source: true,
        saved: { where: { userId: userId ?? '' }, select: { userId: true } },
      },
    }),
    items = rows
      .filter(
        (row) =>
          matchesCompany(row.title, row.summary, symbol, instrument.name) &&
          !matchesSuppression(row, filters),
      )
      .slice(0, limit);
  return {
    symbol,
    items: items.map(serializeArticle),
    updatedAt: items[0]?.fetchedAt.toISOString() ?? new Date().toISOString(),
    stale: (await feedHealth()).stale,
  };
}
