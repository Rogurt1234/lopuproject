import { z } from 'zod';
import { DateTime } from 'luxon';
import { setTimeout as delay } from 'node:timers/promises';
import type { Instrument } from '@prisma/client';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { fetchJson, UpstreamError } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { cached } from './cache.js';
import { assertMarketEntitlement, licensedCacheKey, marketPolicyId } from './market-policy.js';
import type {
  MarketDataProvider,
  ProviderQuote,
  ProviderChart,
  ProviderProfile,
} from './market-provider.js';
import {
  aggregateCandles,
  type MarketRange,
  type CandleInterval,
  rangeDays,
} from './market-candles.js';
import { recordSource } from './maps/sources.js';
const number = z
  .union([z.string().min(1), z.number()])
  .transform(Number)
  .pipe(z.number().finite());
const optionalNumber = number.nullish();
const quoteSchema = z.object({
  symbol: z.string(),
  name: z.string(),
  exchange: z.string(),
  currency: z.string(),
  close: number.pipe(z.number().positive()),
  previous_close: number.pipe(z.number().positive()),
  change: optionalNumber,
  percent_change: optionalNumber,
  volume: optionalNumber,
  last_quote_at: optionalNumber,
  timestamp: optionalNumber,
  fifty_two_week: z.object({ low: optionalNumber, high: optionalNumber }).optional(),
});
const quoteData = z.object({
  symbol: z.string(),
  name: z.string(),
  exchange: z.string(),
  currency: z.string(),
  price: z.number().positive(),
  change: z.number(),
  changePct: z.number(),
  sparkline: z.array(z.number()),
});
const chartData = z.object({
  meta: z.object({
    currency: z.string(),
    regularMarketPrice: optionalNumber,
    regularMarketTime: optionalNumber,
    previousClose: optionalNumber,
    chartPreviousClose: optionalNumber,
    regularMarketChangePercent: optionalNumber,
    regularMarketVolume: optionalNumber,
    fiftyTwoWeekLow: optionalNumber,
    fiftyTwoWeekHigh: optionalNumber,
    longName: z.string().optional(),
    shortName: z.string().optional(),
  }),
  candles: z.array(
    z.object({
      time: z.string(),
      open: z.number(),
      high: z.number(),
      low: z.number(),
      close: z.number(),
      volume: z.number().nullable(),
    }),
  ),
  dividends: z.array(z.object({ time: z.string(), amount: z.number() })),
  dividendsAvailable: z.boolean(),
  splits: z.array(z.object({ time: z.string(), numerator: z.number(), denominator: z.number() })),
  provider: z.string(),
});
const profileData = z.object({
  symbol: z.string(),
  name: z.string(),
  exchange: z.string(),
  currency: z.string(),
  sector: z.string().nullable(),
  marketCap: z.number().nullable(),
  fiftyTwoWeekLow: z.number().nullable(),
  fiftyTwoWeekHigh: z.number().nullable(),
  peRatio: z.number().nullable(),
  dividendYield: z.number().nullable(),
  provider: z.string(),
});
let queue = Promise.resolve(),
  nextAt = 0;
async function request(
  endpoint: string,
  instrument: Instrument,
  parameters: Record<string, string> = {},
  credits = 1,
) {
  assertMarketEntitlement(instrument.symbol);
  const mic = (
    { TLN: 'XTAL', RIG: 'XRIS', VLN: 'XLIT', XETRA: 'XETR', AMS: 'XAMS', PAR: 'XPAR' } as Record<
      string,
      string
    >
  )[instrument.exchange];
  if (!['stock', 'etf', 'index'].includes(instrument.kind))
    throw new AppError(
      503,
      'MARKET_MAPPING_UNAVAILABLE',
      'No verified provider mapping exists for this instrument.',
    );
  const symbol = mic ? instrument.symbol.replace(/\.(?:DE|AS|PA)$/, '') : instrument.symbol;
  const url = new URL('https://api.twelvedata.com/' + endpoint);
  url.search = new URLSearchParams({
    symbol,
    ...(mic ? { mic_code: mic } : {}),
    ...parameters,
  }).toString();
  let release!: () => void;
  const before = queue;
  queue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await before;
  try {
    if (nextAt - Date.now() > 2000)
      throw new AppError(429, 'MARKET_DEFERRED', 'Market provider rate budget is busy.');
    await delay(Math.max(0, nextAt - Date.now()));
    nextAt = Date.now() + config.TWELVE_DATA_MIN_INTERVAL_MS * credits;
    const body = await fetchJson(
      url.toString(),
      {
        Authorization: 'apikey ' + config.TWELVE_DATA_KEY,
      },
      {
        minRetryDelayMs: Math.max(1000, config.TWELVE_DATA_MIN_INTERVAL_MS),
        maxRetryWaitMs: 2000,
        retry429: false,
      },
    );
    const error = z
      .object({ status: z.literal('error'), code: z.number().optional() })
      .safeParse(body);
    if (error.success) {
      if (error.data.code === 429) nextAt = Date.now() + 60000;
      throw new AppError(
        error.data.code === 429 ? 429 : 503,
        'MARKET_PROVIDER_UNAVAILABLE',
        'The approved provider could not supply this dataset.',
      );
    }
    await recordSource('market-data', true);
    return body;
  } catch (error) {
    if (error instanceof UpstreamError && (error.status === 429 || error.retryAt))
      nextAt = Math.max(Date.now() + 60000, error.retryAt ?? 0);
    await recordSource(
      'market-data',
      false,
      error instanceof AppError ? error.code : 'UPSTREAM_UNAVAILABLE',
    );
    throw error;
  } finally {
    release();
  }
}
async function boundedCache<T>(
  kind: string,
  suffix: string,
  ttl: number,
  schema: z.ZodType<T>,
  load: () => Promise<T>,
) {
  await (await import('./flags/index.js')).assertFeatureRule('integration.twelve-data');
  const key = licensedCacheKey(kind, suffix),
    cutoff = new Date(Date.now() - config.TWELVE_DATA_RETENTION_DAYS * 86400000);
  await databaseWrite(() => db.apiCache.deleteMany({ where: { key, fetchedAt: { lt: cutoff } } }));
  return cached(
    key,
    Math.min(ttl, config.TWELVE_DATA_RETENTION_DAYS * 86400000),
    schema.parse,
    load,
  );
}
export class TwelveDataProvider implements MarketDataProvider {
  readonly id = 'twelvedata';
  readonly commercialDisplay = true;
  async quotes(instruments: Instrument[], ttlMs: number) {
    await (await import('./flags/index.js')).assertFeatureRule('integration.twelve-data');
    for (const instrument of instruments) assertMarketEntitlement(instrument.symbol);
    const stored = await db.apiCache.findMany({
        where: {
          key: { in: instruments.map((i) => licensedCacheKey('quote', i.symbol)) },
          origin: 'real',
        },
      }),
      byKey = new Map(stored.map((row) => [row.key, row]));
    const candidates = instruments
      .filter(
        (i) =>
          !byKey.has(licensedCacheKey('quote', i.symbol)) ||
          byKey.get(licensedCacheKey('quote', i.symbol))!.expiresAt.getTime() <= Date.now(),
      )
      .sort(
        (a, b) =>
          (byKey.get(licensedCacheKey('quote', a.symbol))?.fetchedAt.getTime() ?? 0) -
            (byKey.get(licensedCacheKey('quote', b.symbol))?.fetchedAt.getTime() ?? 0) ||
          a.symbol.localeCompare(b.symbol),
      );
    const budget = Math.min(
      120,
      Math.max(1, Math.floor(60000 / config.TWELVE_DATA_MIN_INTERVAL_MS)),
    );
    const first = candidates[0];
    if (!first) return;
    const batch = candidates.filter((i) => i.exchange === first.exchange).slice(0, budget);
    const providerSymbol = (i: Instrument) => i.symbol.replace(/\.(?:DE|AS|PA)$/, '');
    const body = await request(
      'quote',
      first,
      { symbol: batch.map(providerSymbol).join(',') },
      batch.length,
    );
    const record = z.record(z.string(), z.unknown()).safeParse(body);
    for (const instrument of batch) {
      const raw = quoteSchema.safeParse(
        batch.length === 1 ? body : record.success ? record.data[providerSymbol(instrument)] : null,
      );
      if (!raw.success) continue;
      const value = raw.data;
      await (
        await import('./cache.js')
      ).writeCache(
        licensedCacheKey('quote', instrument.symbol),
        {
          symbol: instrument.symbol,
          name: value.name,
          exchange: instrument.exchange,
          currency: value.currency,
          price: value.close,
          change: value.change ?? value.close - value.previous_close,
          changePct: value.percent_change ?? (value.close / value.previous_close - 1) * 100,
          sparkline: [],
        },
        Math.min(ttlMs, config.TWELVE_DATA_RETENTION_DAYS * 86400000),
        'real',
      );
    }
  }
  async quote(instrument: Instrument) {
    assertMarketEntitlement(instrument.symbol);
    return boundedCache<ProviderQuote>('quote', instrument.symbol, 300000, quoteData, async () => {
      const raw = quoteSchema.parse(await request('quote', instrument)),
        price = raw.close;
      const previous = await db.apiCache.findUnique({
          where: { key: licensedCacheKey('quote', instrument.symbol) },
        }),
        prior = quoteData.safeParse(previous?.payload);
      return {
        symbol: instrument.symbol,
        name: raw.name,
        exchange: raw.exchange,
        currency: raw.currency,
        price,
        change: raw.change ?? price - raw.previous_close,
        changePct: raw.percent_change ?? (price / raw.previous_close - 1) * 100,
        sparkline: [...(prior.success ? prior.data.sparkline.slice(-23) : []), price],
      };
    });
  }
  async chart(
    instrument: Instrument,
    range: MarketRange,
    interval: CandleInterval,
    period?: { from: string; to: string },
  ) {
    assertMarketEntitlement(instrument.symbol);
    return boundedCache<ProviderChart>(
      'chart',
      [instrument.symbol, range, interval, period?.from ?? '', period?.to ?? ''].join(':'),
      ['1d', '1wk', '1mo'].includes(interval) ? 21600000 : 60000,
      chartData,
      async () => {
        const rawInterval = (
          {
            '1m': '1min',
            '5m': '5min',
            '15m': '15min',
            '30m': '30min',
            '1h': '1h',
            '1d': '1day',
            '1wk': '1day',
            '1mo': '1day',
          } as const
        )[interval];
        const start = period
          ? DateTime.fromISO(period.from, { zone: 'UTC' })
          : DateTime.utc().minus({ days: range === '1D' ? 4 : rangeDays[range] });
        const end = period ? DateTime.fromISO(period.to, { zone: 'UTC' }) : DateTime.utc();
        const raw = z
          .object({
            meta: z.object({ currency: z.string(), exchange_timezone: z.string().optional() }),
            values: z.array(
              z.object({
                datetime: z.string(),
                open: number,
                high: number,
                low: number,
                close: number,
                volume: optionalNumber,
              }),
            ),
          })
          .parse(
            await request('time_series', instrument, {
              interval: rawInterval,
              outputsize: '5000',
              timezone: 'UTC',
              start_date: start.toFormat('yyyy-LL-dd HH:mm:ss'),
              end_date: end.toFormat('yyyy-LL-dd HH:mm:ss'),
            }),
          );
        let candles = raw.values.map((row) => ({
          time: DateTime.fromISO(row.datetime.replace(' ', 'T'), { zone: 'UTC' }).toISO() ?? '',
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
          volume: row.volume ?? null,
        }));
        candles = aggregateCandles(
          candles.filter(
            (c) =>
              Date.parse(c.time) >= start.startOf('day').toMillis() &&
              Date.parse(c.time) <= end.toMillis(),
          ),
          interval,
        );
        if (range === '1D' && !period && candles.length) {
          const latest = candles.at(-1)!.time.slice(0, 10);
          candles = candles.filter((c) => c.time.startsWith(latest));
        }
        if (!candles.length)
          throw new AppError(
            503,
            'MARKET_PROVIDER_UNAVAILABLE',
            'No approved provider candles are available.',
          );
        const fetchedAt = new Date();
        for (let offset = 0; offset < candles.length; offset += 100)
          await databaseWrite(() =>
            db.$transaction(
              candles.slice(offset, offset + 100).map((row) => {
                const time = new Date(row.time),
                  values = {
                    open: row.open,
                    high: row.high,
                    low: row.low,
                    close: row.close,
                    volume: row.volume,
                    currency: raw.meta.currency,
                    provider: 'twelvedata:' + marketPolicyId(),
                    fetchedAt,
                    origin: 'real',
                  };
                return db.marketCandle.upsert({
                  where: { symbol_interval_time: { symbol: instrument.symbol, interval, time } },
                  create: { symbol: instrument.symbol, interval, time, ...values },
                  update: values,
                });
              }),
            ),
          );
        const quote = await this.quote(instrument).catch(() => null),
          last = candles.at(-1)!;
        return {
          meta: {
            currency: raw.meta.currency,
            regularMarketPrice: quote?.data.price ?? last.close,
            regularMarketTime: Date.parse(last.time) / 1000,
            previousClose: quote ? quote.data.price - quote.data.change : undefined,
            regularMarketChangePercent: quote?.data.changePct,
            regularMarketVolume: last.volume,
            longName: quote?.data.name ?? instrument.name,
          },
          candles,
          dividends: [],
          dividendsAvailable: false,
          splits: [],
          provider: this.id,
        };
      },
    );
  }
  async profile(instrument: Instrument): Promise<ProviderProfile> {
    assertMarketEntitlement(instrument.symbol);
    const result = await boundedCache(
      'profile',
      instrument.symbol,
      21600000,
      profileData,
      async () => {
        const results = await Promise.allSettled([
          this.quote(instrument),
          request('profile', instrument),
          request('statistics', instrument),
        ]);
        const quote = results[0]!.status === 'fulfilled' ? results[0].value : null;
        const profile =
          results[1]!.status === 'fulfilled'
            ? z
                .object({ name: z.string(), sector: z.string().nullish() })
                .safeParse(results[1].value)
            : null;
        const stats =
          results[2]!.status === 'fulfilled'
            ? z
                .object({
                  statistics: z.object({
                    valuations_metrics: z
                      .object({
                        market_capitalization: optionalNumber,
                        trailing_pe: optionalNumber,
                      })
                      .optional(),
                    stock_price_summary: z
                      .object({
                        fifty_two_week_low: optionalNumber,
                        fifty_two_week_high: optionalNumber,
                      })
                      .optional(),
                    dividends_and_splits: z
                      .object({ forward_annual_dividend_yield: optionalNumber })
                      .optional(),
                  }),
                })
                .safeParse(results[2].value)
            : null;
        if (!quote && !profile?.success)
          throw new AppError(
            503,
            'MARKET_PROVIDER_UNAVAILABLE',
            'No approved company profile is available.',
          );
        const facts = stats?.success ? stats.data.statistics : null;
        return {
          symbol: instrument.symbol,
          name: profile?.success ? profile.data.name : quote!.data.name,
          exchange: quote?.data.exchange ?? instrument.exchange,
          currency: quote?.data.currency ?? instrument.currency,
          sector: profile?.success ? (profile.data.sector ?? null) : null,
          marketCap: facts?.valuations_metrics?.market_capitalization ?? null,
          fiftyTwoWeekLow: facts?.stock_price_summary?.fifty_two_week_low ?? null,
          fiftyTwoWeekHigh: facts?.stock_price_summary?.fifty_two_week_high ?? null,
          peRatio: facts?.valuations_metrics?.trailing_pe ?? null,
          dividendYield: facts?.dividends_and_splits?.forward_annual_dividend_yield ?? null,
          provider: this.id,
        };
      },
    );
    return { ...result.data, updatedAt: result.updatedAt, stale: result.stale };
  }
}
