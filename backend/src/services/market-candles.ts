import { databaseWrite } from '../db/write.js';
import { z } from 'zod';
import { db } from '../db/client.js';
import { cached } from './cache.js';
import { fetchJson } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { config } from '../config.js';
import { marketProvider } from './market-provider.js';
import { licensedMarketMode, assertMarketEntitlement, marketPolicyId } from './market-policy.js';
import { marketCandleSchema, marketRangeSchema, candleIntervalSchema } from '../api/v3-schemas.js';
export type Candle = z.infer<typeof marketCandleSchema>;
export type MarketRange = z.infer<typeof marketRangeSchema>;
export type CandleInterval = z.infer<typeof candleIntervalSchema>;
const maybe = z.number().nullable().optional();
const providerResult = z.object({
  meta: z.object({
    currency: z.string(),
    regularMarketPrice: maybe,
    regularMarketTime: maybe,
    previousClose: maybe,
    chartPreviousClose: maybe,
    regularMarketChangePercent: maybe,
    regularMarketVolume: maybe,
    fiftyTwoWeekLow: maybe,
    fiftyTwoWeekHigh: maybe,
    longName: z.string().optional(),
    shortName: z.string().optional(),
  }),
  timestamp: z.array(z.number()).optional(),
  indicators: z.object({
    quote: z.array(
      z.object({
        open: z.array(z.number().nullable()),
        high: z.array(z.number().nullable()),
        low: z.array(z.number().nullable()),
        close: z.array(z.number().nullable()),
        volume: z.array(z.number().nullable()).optional(),
      }),
    ),
  }),
  events: z
    .object({
      dividends: z
        .record(z.string(), z.object({ date: z.number(), amount: z.number() }))
        .optional(),
      splits: z
        .record(
          z.string(),
          z.object({ date: z.number(), numerator: z.number(), denominator: z.number() }),
        )
        .optional(),
    })
    .optional(),
});
export const chartPayloadSchema = z.object({
  meta: providerResult.shape.meta,
  candles: z.array(marketCandleSchema),
  dividends: z.array(z.object({ time: z.string(), amount: z.number() })),
  dividendsAvailable: z.boolean(),
  splits: z.array(z.object({ time: z.string(), numerator: z.number(), denominator: z.number() })),
  provider: z.string(),
});
export async function requireInstrument(symbol: string) {
  const instrument = await db.instrument.findFirst({ where: { symbol, active: true } });
  if (!instrument) throw new AppError(404, 'INSTRUMENT_NOT_FOUND', 'Unknown instrument.');
  return instrument;
}
export function intervalFor(range: MarketRange, requested?: CandleInterval): CandleInterval {
  const interval = requested ?? (range === '1D' ? '5m' : range === '5D' ? '15m' : '1d');
  if (
    (['1D', '5D'].includes(range) && ['1wk', '1mo'].includes(interval)) ||
    (range === '1M' && interval === '1m') ||
    (['6M', '1Y', '5Y'].includes(range) && !['1d', '1wk', '1mo'].includes(interval))
  )
    throw new AppError(
      400,
      'INVALID_INTERVAL',
      'Interval is not supported for the requested range.',
    );
  return interval;
}
function bucket(time: number, interval: CandleInterval) {
  if (interval === '1mo') {
    const date = new Date(time);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
  }
  if (interval === '1wk') {
    const date = new Date(time);
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - ((date.getUTCDay() + 6) % 7),
    );
  }
  const size = {
    '1m': 60000,
    '5m': 300000,
    '15m': 900000,
    '30m': 1800000,
    '1h': 3600000,
    '1d': 86400000,
  }[interval];
  return Math.floor(time / size) * size;
}
export function aggregateCandles(candles: readonly Candle[], interval: CandleInterval) {
  const unique = [
    ...new Map(
      candles
        .filter(
          (row) =>
            Number.isFinite(Date.parse(row.time)) &&
            [row.open, row.high, row.low, row.close].every(
              (value) => Number.isFinite(value) && value > 0,
            ) &&
            row.high >= Math.max(row.open, row.close) &&
            row.low <= Math.min(row.open, row.close),
        )
        .map((row) => [row.time, row]),
    ).values(),
  ].sort((a, b) => a.time.localeCompare(b.time));
  const groups = new Map<number, Candle[]>();
  for (const row of unique) {
    const time = bucket(Date.parse(row.time), interval);
    groups.set(time, [...(groups.get(time) ?? []), row]);
  }
  return [...groups].map(([time, rows]) => ({
    time: new Date(time).toISOString(),
    open: rows[0]!.open,
    high: Math.max(...rows.map((row) => row.high)),
    low: Math.min(...rows.map((row) => row.low)),
    close: rows.at(-1)!.close,
    volume: rows.every((row) => row.volume !== null)
      ? rows.reduce((sum, row) => sum + row.volume!, 0)
      : null,
  }));
}
export const rangeDays: Record<MarketRange, number> = {
  '1D': 1,
  '5D': 8,
  '1M': 32,
  '6M': 184,
  '1Y': 367,
  '5Y': 1832,
};
export async function legacyLoadChart(
  symbol: string,
  range: MarketRange,
  requested?: CandleInterval,
  period?: { from: string; to: string },
) {
  if (licensedMarketMode())
    throw new AppError(503, 'MARKET_PROVIDER_DISABLED', 'The legacy market adapter is disabled.');
  const instrument = await requireInstrument(symbol),
    interval = intervalFor(range, requested),
    baseInterval = ['1wk', '1mo'].includes(interval) ? '1d' : interval;
  const key = period
    ? `v3:chart:${symbol}:${period.from}:${period.to}:${interval}`
    : `v3:chart:${symbol}:${range}:${interval}`;
  const ttl = ['1m', '5m', '15m', '30m', '1h'].includes(interval) ? 60000 : 6 * 3600_000;
  return cached(key, ttl, chartPayloadSchema.parse, async () => {
    const params = new URLSearchParams({ interval: baseInterval, events: 'div,splits' });
    if (period) {
      params.set('period1', String(Math.floor(Date.parse(period.from) / 1000)));
      params.set('period2', String(Math.floor(Date.parse(period.to) / 1000)));
    } else
      params.set(
        'range',
        { '1D': '1d', '5D': '5d', '1M': '1mo', '6M': '6mo', '1Y': '1y', '5Y': '5y' }[range],
      );
    const response = z
      .object({ chart: z.object({ result: z.array(providerResult).nullable() }) })
      .parse(
        await fetchJson(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(instrument.providerSymbol)}?${params}`,
        ),
      );
    const data = response.chart.result?.[0];
    if (!data) throw new Error('Provider has no chart for this symbol.');
    const quote = data.indicators.quote[0];
    if (!quote) throw new Error('Provider returned no OHLC data.');
    const raw: Candle[] = (data.timestamp ?? []).flatMap((time, index) => {
      const open = quote.open[index],
        high = quote.high[index],
        low = quote.low[index],
        close = quote.close[index];
      if (
        open == null ||
        high == null ||
        low == null ||
        close == null ||
        [open, high, low, close].some((value) => !Number.isFinite(value) || value <= 0) ||
        high < Math.max(open, close) ||
        low > Math.min(open, close)
      )
        return [];
      return [
        {
          time: new Date(time * 1000).toISOString(),
          open,
          high,
          low,
          close,
          volume: quote.volume?.[index] ?? null,
        },
      ];
    });
    const candles =
      baseInterval === interval
        ? [...new Map(raw.map((row) => [row.time, row])).values()].sort((a, b) =>
            a.time.localeCompare(b.time),
          )
        : aggregateCandles(raw, interval);
    if (!candles.length) throw new Error('Provider returned no usable OHLC bars.');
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
                currency: data.meta.currency,
                provider: 'yahoo',
                fetchedAt,
                origin: 'real',
              };
            return db.marketCandle.upsert({
              where: { symbol_interval_time: { symbol, interval, time } },
              create: { symbol, interval, time, ...values },
              update: values,
            });
          }),
        ),
      );
    return {
      meta: data.meta,
      candles,
      dividends: Object.values(data.events?.dividends ?? {}).map((row) => ({
        time: new Date(row.date * 1000).toISOString(),
        amount: row.amount,
      })),
      dividendsAvailable: data.events?.dividends !== undefined,
      splits: Object.values(data.events?.splits ?? {}).map((row) => ({
        time: new Date(row.date * 1000).toISOString(),
        numerator: row.numerator,
        denominator: row.denominator,
      })),
      provider: 'yahoo',
    };
  });
}
export async function loadChart(
  symbol: string,
  range: MarketRange,
  requested?: CandleInterval,
  period?: { from: string; to: string },
) {
  const instrument = await requireInstrument(symbol);
  return marketProvider().chart(instrument, range, intervalFor(range, requested), period);
}
export async function marketCandles(
  symbol: string,
  range: MarketRange,
  requested?: CandleInterval,
) {
  const instrument = await requireInstrument(symbol),
    interval = intervalFor(range, requested);
  try {
    const result = await loadChart(symbol, range, interval);
    return {
      symbol,
      currency: result.data.meta.currency,
      range,
      interval,
      candles: result.data.candles,
      provider: result.data.provider,
      updatedAt: result.updatedAt,
      stale: result.stale,
    };
  } catch {
    if (licensedMarketMode()) assertMarketEntitlement(symbol);
    const origin = config.NODE_ENV !== 'test' ? { origin: 'real' } : {};
    const entitlement = licensedMarketMode()
      ? {
          provider: 'twelvedata:' + marketPolicyId(),
          fetchedAt: { gte: new Date(Date.now() - config.TWELVE_DATA_RETENTION_DAYS * 86400000) },
        }
      : {};
    const latest =
      range === '1D'
        ? await db.marketCandle.findFirst({
            where: { symbol, interval, time: { lte: new Date() }, ...origin, ...entitlement },
            orderBy: { time: 'desc' },
          })
        : null;
    const cutoff = latest
      ? new Date(latest.time.toISOString().slice(0, 10))
      : new Date(Date.now() - rangeDays[range] * 86400_000);
    const rows = await db.marketCandle.findMany({
      where: {
        symbol,
        interval,
        time: { gte: cutoff, lte: new Date() },
        ...origin,
        ...entitlement,
      },
      orderBy: { time: 'asc' },
    });
    if (!rows.length)
      throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'No cached provider candles are available.');
    return {
      symbol,
      currency: rows[0]?.currency ?? instrument.currency,
      range,
      interval,
      candles: rows.map((row) => ({
        time: row.time.toISOString(),
        open: row.open,
        high: row.high,
        low: row.low,
        close: row.close,
        volume: row.volume,
      })),
      provider: rows[0]!.provider.split(':')[0]!,
      updatedAt: new Date(Math.max(...rows.map((row) => row.fetchedAt.getTime()))).toISOString(),
      stale: true,
    };
  }
}
export async function marketObservation(symbol: string) {
  try {
    const result = await loadChart(symbol, '1D');
    const meta = result.data.meta,
      last = result.data.candles.at(-1)!;
    return {
      symbol,
      price: meta.regularMarketPrice ?? last.close,
      currency: meta.currency,
      time: meta.regularMarketTime
        ? new Date(meta.regularMarketTime * 1000).toISOString()
        : last.time,
      live: false,
      provider: result.data.provider,
      updatedAt: result.updatedAt,
      stale: result.stale,
    };
  } catch (error) {
    const instrument = await requireInstrument(symbol);
    if (!licensedMarketMode() && ['TLN', 'RIG', 'VLN'].includes(instrument.exchange)) {
      const { balticObservation } = await import('./baltic-data.js');
      return balticObservation(symbol);
    }
    throw error;
  }
}
