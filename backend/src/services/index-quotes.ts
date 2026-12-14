import { z } from 'zod';
import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { fetchJson } from '../lib/http.js';
import { cached } from './cache.js';
import { balticCapitalization, balticDaily, tallinnPreviousSession } from './baltic-data.js';
import {
  licensedMarketMode,
  marketEntitlementError,
  approvedMarketSamples,
  licensedCacheKey,
} from './market-policy.js';
import { marketProvider } from './market-provider.js';
import type { IndexReference } from './index-references.js';
import { assertFeatureRule } from './flags/index.js';
export type IndexObservation = {
  symbol: string;
  price: number | null;
  changePct: number | null;
  marketCap: number | null;
  observedAt: string | null;
  stale: boolean;
};
const nullable = z.number().finite().nullable();
const observation = z.object({
  symbol: z.string(),
  price: nullable,
  changePct: nullable,
  marketCap: nullable,
  observedAt: z.iso.datetime({ offset: true }).nullable(),
  stale: z.boolean(),
});
export function indexCacheTtl(id: string, at: DateTime = DateTime.utc()) {
  const local = at.setZone(
    id === 'sp500' ? 'America/New_York' : id === 'omxt' ? 'Europe/Tallinn' : 'Europe/Paris',
  );
  const minutes = local.hour * 60 + local.minute;
  const open = id === 'sp500' ? [570, 960] : id === 'omxt' ? [600, 960] : [540, 1050];
  return local.weekday <= 5 && minutes >= open[0]! && minutes < open[1]! ? 60000 : 900000;
}
function numeric(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !/[0-9]/.test(value)) return null;
  const result = Number(value.replace(/[$,%\s]/g, ''));
  return Number.isFinite(result) ? result : null;
}
export function parseNasdaqIndexQuotes(value: unknown): IndexObservation[] {
  const raw = z
    .object({
      data: z.object({
        rows: z.array(
          z.object({
            symbol: z.string(),
            lastsale: z.string(),
            pctchange: z.string(),
            marketCap: z.string().nullable(),
          }),
        ),
      }),
    })
    .parse(value);
  const observedAt = new Date().toISOString();
  return raw.data.rows
    .map((row) => ({
      symbol: row.symbol.replaceAll('/', '.'),
      price: numeric(row.lastsale),
      changePct: numeric(row.pctchange),
      marketCap: numeric(row.marketCap),
      observedAt,
      stale: false,
    }))
    .filter((row) => row.price !== null && row.price > 0);
}
export function parseNasdaqIndexCap(value: unknown) {
  const raw = z
      .object({
        data: z.object({ summaryData: z.record(z.string(), z.object({ value: z.string() })) }),
      })
      .parse(value),
    cap = numeric(raw.data.summaryData.MarketCap?.value);
  if (cap === null || cap <= 0) throw new Error('INDEX_CAP_UNAVAILABLE');
  return cap;
}
export function parseSparkIndexQuotes(value: unknown): IndexObservation[] {
  const raw = z
    .object({
      spark: z.object({
        result: z.array(
          z.object({
            symbol: z.string(),
            response: z.array(
              z.object({
                meta: z.object({
                  regularMarketPrice: z.number().positive(),
                  regularMarketTime: z.number(),
                  regularMarketChangePercent: z.number().optional(),
                  previousClose: z.number().optional(),
                  chartPreviousClose: z.number().optional(),
                  currency: z.string(),
                }),
              }),
            ),
          }),
        ),
      }),
    })
    .parse(value);
  return raw.spark.result.flatMap((row) => {
    const meta = row.response[0]?.meta;
    if (!meta || meta.currency !== 'EUR') return [];
    const previous = meta.previousClose ?? meta.chartPreviousClose;
    return [
      {
        symbol: row.symbol,
        price: meta.regularMarketPrice,
        changePct:
          meta.regularMarketChangePercent ??
          (previous ? (meta.regularMarketPrice / previous - 1) * 100 : null),
        marketCap: null,
        observedAt: new Date(meta.regularMarketTime * 1000).toISOString(),
        stale: false,
      },
    ];
  });
}
async function licensedObservations(reference: IndexReference) {
  await assertFeatureRule('integration.twelve-data');
  if (marketEntitlementError()) return [];
  const eligible = reference.constituents.filter((row) => !marketEntitlementError(row.symbol)),
    symbols = eligible.map((row) => row.symbol);
  const instruments = await db.instrument.findMany({
    where: { symbol: { in: symbols }, active: true },
  });
  const provider = marketProvider();
  if (provider.quotes)
    await provider.quotes(instruments, indexCacheTtl(reference.id)).catch(() => undefined);
  const samples = await approvedMarketSamples(symbols),
    profiles = await db.apiCache.findMany({
      where: {
        key: { in: symbols.map((symbol) => licensedCacheKey('profile', symbol)) },
        origin: 'real',
        fetchedAt: { gte: new Date(Date.now() - config.TWELVE_DATA_RETENTION_DAYS * 86400000) },
      },
    });
  const facts = new Map(
    profiles.map((row) => [row.key, z.object({ marketCap: nullable }).safeParse(row.payload)]),
  );
  return samples.flatMap((row) => {
    const parsed = z
      .object({ symbol: z.string(), price: z.number().positive(), changePct: z.number() })
      .safeParse(row.payload);
    if (!parsed.success) return [];
    const fact = facts.get(licensedCacheKey('profile', parsed.data.symbol));
    return [
      {
        ...parsed.data,
        marketCap: fact?.success ? fact.data.marketCap : null,
        observedAt: row.fetchedAt.toISOString(),
        stale: +row.expiresAt < Date.now(),
      },
    ];
  });
}
async function balticIndexObservations(previous: boolean) {
  const [prices, caps] = await Promise.all([
    previous
      ? tallinnPreviousSession().then(({ data, stale, updatedAt }) => ({
          rows: data.rows,
          stale,
          previousTradingDay: data.date,
          observedAt: updatedAt,
        }))
      : balticDaily().then(({ data, stale, updatedAt }) => ({
          rows: data,
          stale,
          previousTradingDay: undefined,
          observedAt: updatedAt,
        })),
    balticCapitalization().catch(() => null),
  ]);
  return {
    previousTradingDay: prices.previousTradingDay,
    observations: prices.rows.map((row) => ({
      symbol: row.symbol,
      price: row.price,
      changePct: row.changePct,
      marketCap: caps?.data.rows.find((cap) => cap.symbol === row.symbol)?.marketCap ?? null,
      observedAt: prices.observedAt,
      stale: prices.stale || Boolean(caps?.stale),
    })),
  };
}

export function tallinnPreviousSessionObservations() {
  return balticIndexObservations(true);
}

export async function indexObservations(reference: IndexReference) {
  if (licensedMarketMode()) return licensedObservations(reference);
  const ttl = indexCacheTtl(reference.id);
  if (reference.id === 'sp500') {
    const result = await cached(
      'index-batch:nasdaq:v38',
      ttl,
      z.array(observation).parse,
      () =>
        fetchJson('https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true').then(
          parseNasdaqIndexQuotes,
        ),
      { strictOrigin: true },
    );
    const observations = result.data.map((row) => ({ ...row, stale: row.stale || result.stale }));
    const bySymbol = new Map(observations.map((row) => [row.symbol, row]));
    const missing = reference.constituents
      .filter((row) => !(bySymbol.get(row.symbol)?.marketCap! > 0))
      .slice(0, 3);
    await Promise.all(
      missing.map(async (row) => {
        try {
          const cap = await cached(
            'index-cap:nasdaq:v38b:' + row.symbol,
            21600000,
            z.number().positive().parse,
            () =>
              fetchJson(
                'https://api.nasdaq.com/api/quote/' +
                  encodeURIComponent(row.symbol) +
                  '/summary?assetclass=stocks',
              ).then(parseNasdaqIndexCap),
            { strictOrigin: true },
          );
          const quote = bySymbol.get(row.symbol);
          if (quote) {
            quote.marketCap = cap.data;
            quote.stale ||= cap.stale;
          } else
            observations.push({
              symbol: row.symbol,
              price: null,
              changePct: null,
              marketCap: cap.data,
              observedAt: cap.updatedAt,
              stale: cap.stale,
            });
        } catch {
          /* Missing supplemental data remains explicit in the coverage counts. */
        }
      }),
    );
    return observations;
  }
  if (reference.id === 'omxt') {
    return (await balticIndexObservations(false)).observations;
  }
  const facts = await db.apiCache.findMany({
    where: {
      key: { in: reference.constituents.map((row) => 'v3:profile:' + row.symbol) },
      origin: 'real',
    },
  });
  const factMap = new Map(
    facts.map((row) => [
      row.key,
      z.object({ currency: z.string(), marketCap: nullable }).safeParse(row.payload),
    ]),
  );
  const result: IndexObservation[] = [];
  for (let offset = 0; offset < reference.constituents.length; offset += 20) {
    const symbols = reference.constituents.slice(offset, offset + 20).map((row) => row.symbol),
      cacheKey = 'index-batch:spark:v38:' + symbols.join(',');
    const batch = await cached(
      cacheKey,
      ttl,
      z.array(observation).parse,
      () =>
        fetchJson(
          'https://query1.finance.yahoo.com/v7/finance/spark?' +
            new URLSearchParams({ symbols: symbols.join(','), range: '1d', interval: '1d' }),
        ).then(parseSparkIndexQuotes),
      { strictOrigin: true },
    );
    result.push(
      ...batch.data.map((row) => {
        const fact = factMap.get('v3:profile:' + row.symbol);
        return {
          ...row,
          marketCap: fact?.success && fact.data.currency === 'EUR' ? fact.data.marketCap : null,
          stale: row.stale || batch.stale,
        };
      }),
    );
  }
  return result;
}
