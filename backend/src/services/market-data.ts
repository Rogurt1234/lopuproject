import { databaseWrite } from '../db/write.js';
import { localizedInstrument } from '../db/symbols.js';
import type { Language } from '../lib/localization.js';
import { z } from 'zod';
import { db } from '../db/client.js';
import { cached } from './cache.js';
import { getMarkets as primaryMarkets, quoteSchema } from './markets.js';
import { fetchJson } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { config } from '../config.js';
import { marketProvider } from './market-provider.js';
import { licensedMarketMode } from './market-policy.js';
import { legacyMarketCacheKey } from './flags/market-cache.js';

const candleSchema = z.object({
  time: z.string(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
  volume: z.number().nullable(),
});
export const rangeSchema = z.enum(['intraday', '1M', '6M', '1Y', '5Y']);
const chartSchema = z.object({
  chart: z.object({
    result: z
      .array(
        z.object({
          meta: z.object({
            regularMarketPrice: z.number().positive(),
            chartPreviousClose: z.number().optional(),
            previousClose: z.number().optional(),
            currency: z.string(),
            shortName: z.string().optional(),
            longName: z.string().optional(),
            exchangeName: z.string().optional(),
          }),
          timestamp: z.array(z.number()).optional(),
          indicators: z.object({
            quote: z.array(
              z.object({
                open: z.array(z.number().nullable()).optional(),
                high: z.array(z.number().nullable()).optional(),
                low: z.array(z.number().nullable()).optional(),
                close: z.array(z.number().nullable()),
                volume: z.array(z.number().nullable()).optional(),
              }),
            ),
          }),
        }),
      )
      .nullable(),
  }),
});
async function chart(symbol: string, range: z.infer<typeof rangeSchema>) {
  const ranges = { intraday: '1d', '1M': '1mo', '6M': '6mo', '1Y': '1y', '5Y': '5y' };
  const interval = range === 'intraday' ? '5m' : '1d';
  const data = chartSchema.parse(
    await fetchJson(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${ranges[range]}&interval=${interval}`,
    ),
  ).chart.result?.[0];
  if (!data) throw new Error('No Yahoo chart data');
  const quote = data.indicators.quote[0]!;
  const history = (data.timestamp ?? []).flatMap((time, index) => {
    const close = quote.close[index];
    if (close == null) return [];
    return [
      {
        time: new Date(time * 1000).toISOString(),
        open: quote.open?.[index] ?? close,
        high: quote.high?.[index] ?? close,
        low: quote.low?.[index] ?? close,
        close,
        volume: quote.volume?.[index] ?? null,
      },
    ];
  });
  return { meta: data.meta, history, interval };
}
async function cryptoQuotes() {
  return cached(
    'markets:crypto',
    5 * 60_000,
    z.record(z.string(), z.object({ eur: z.number().positive(), eur_24h_change: z.number() }))
      .parse,
    async () =>
      z
        .record(z.string(), z.object({ eur: z.number().positive(), eur_24h_change: z.number() }))
        .parse(
          await fetchJson(
            'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=eur&include_24hr_change=true',
          ),
        ),
  );
}
export async function instrumentSearch(q: string, language: Language = 'en') {
  const instruments = await db.instrument.findMany({ orderBy: { symbol: 'asc' } });
  return {
    instruments: instruments
      .filter((item) =>
        `${item.symbol} ${item.name} ${localizedInstrument(item, language).name}`
          .toLocaleLowerCase('et')
          .includes(q.toLocaleLowerCase('et')),
      )
      .slice(0, 50)
      .map((item) => localizedInstrument(item, language)),
    updatedAt: new Date().toISOString(),
    stale: false,
  };
}
export async function legacyQuoteFor(symbol: string) {
  if (licensedMarketMode())
    throw new AppError(503, 'MARKET_PROVIDER_DISABLED', 'The legacy market adapter is disabled.');
  const key = await legacyMarketCacheKey(`market:v2:${symbol}`);
  const result = await cached(key, 5 * 60_000, quoteSchema.parse, async () => {
    const instrument = await db.instrument.findUnique({ where: { symbol } });
    if (!instrument || !instrument.active) throw new Error('Instrument unavailable');
    if (instrument.kind === 'crypto') {
      try {
        const data = await cryptoQuotes();
        if (data.stale) throw new Error('Stale crypto data');
        const id = ({ BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana' } as Record<string, string>)[
            symbol
          ]!,
          quote = data.data[id];
        if (!quote) throw new Error('Crypto quote missing');
        return {
          symbol,
          name: instrument.name,
          exchange: instrument.exchange,
          price: quote.eur,
          currency: 'EUR',
          change: quote.eur - quote.eur / (1 + quote.eur_24h_change / 100),
          changePct: quote.eur_24h_change,
          sparkline: [quote.eur],
        };
      } catch {
        /* The verified Yahoo chart is the independent fallback below. */
      }
    } else if (
      ['TLN', 'RIG', 'VLN'].includes(instrument.exchange) ||
      config.FINNHUB_KEY ||
      config.ALPHAVANTAGE_KEY
    ) {
      try {
        const result = await primaryMarkets([symbol]);
        if (!result.stale && result.quotes[0]) return result.quotes[0];
      } catch {
        /* Continue with the independent chart provider. */
      }
    }
    const { meta, history } = await chart(instrument.providerSymbol, '1M');
    const previous = meta.previousClose ?? history.at(-2)?.close ?? meta.chartPreviousClose;
    if (!previous) throw new Error('Missing previous closing price');
    await databaseWrite(() =>
      db.quoteObservation.create({ data: { symbol, price: meta.regularMarketPrice } }),
    );
    return {
      symbol,
      name: meta.longName ?? meta.shortName ?? instrument.name,
      exchange: meta.exchangeName ?? instrument.exchange,
      price: meta.regularMarketPrice,
      currency: meta.currency,
      change: meta.regularMarketPrice - previous,
      changePct: (meta.regularMarketPrice / previous - 1) * 100,
      sparkline: history.slice(-24).map((item) => item.close),
    };
  });
  if (!result.stale) {
    const observed = Date.parse(result.updatedAt);
    for (const [interval, size] of [
      ['5m', 300000],
      ['1d', 86400000],
    ] as const) {
      const time = new Date(Math.floor(observed / size) * size),
        price = result.data.price;
      const row = await db.priceHistory.findUnique({
        where: { symbol_interval_time: { symbol, interval, time } },
      });
      await databaseWrite(() =>
        db.priceHistory.upsert({
          where: { symbol_interval_time: { symbol, interval, time } },
          create: { symbol, interval, time, open: price, high: price, low: price, close: price },
          update: {
            high: Math.max(row?.high ?? price, price),
            low: Math.min(row?.low ?? price, price),
            close: price,
          },
        }),
      );
    }
  }
  return result;
}
async function quoteFor(symbol: string) {
  const instrument = await db.instrument.findFirst({ where: { symbol, active: true } });
  if (!instrument) throw new AppError(404, 'INSTRUMENT_NOT_FOUND', 'Unknown instrument.');
  return marketProvider().quote(instrument);
}
export async function marketQuotes(symbols: string[], language: Language = 'en') {
  await (await import('./flags/index.js')).assertFeatureRule('data.markets');
  const results: Awaited<ReturnType<typeof quoteFor>>[] = [];
  let failed = false;
  for (let offset = 0; offset < symbols.length; offset += 4) {
    const batch = await Promise.allSettled(symbols.slice(offset, offset + 4).map(quoteFor));
    for (const item of batch)
      if (item.status === 'fulfilled') results.push(item.value);
      else failed = true;
  }
  if (symbols.length && !results.length)
    throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'No market quotes are currently available.');
  return {
    quotes: results.map((item) => localizedInstrument(item.data, language)),
    updatedAt: results.map((item) => item.updatedAt).sort()[0] ?? new Date().toISOString(),
    stale: failed || results.some((item) => item.stale),
  };
}
export async function marketDetail(
  symbol: string,
  range: z.infer<typeof rangeSchema>,
  language: Language = 'en',
) {
  const instrument = await db.instrument.findUnique({ where: { symbol } });
  if (!instrument) throw new AppError(404, 'INSTRUMENT_NOT_FOUND', 'Unknown instrument.');
  if (licensedMarketMode()) {
    const provider = marketProvider(),
      mappedRange = range === 'intraday' ? '1D' : range;
    const [quote, chart] = await Promise.all([
      provider.quote(instrument),
      provider.chart(instrument, mappedRange, range === 'intraday' ? '5m' : '1d'),
    ]);
    return {
      instrument: localizedInstrument(instrument, language),
      quote: localizedInstrument(quote.data, language),
      range,
      history: chart.data.candles,
      updatedAt: [quote.updatedAt, chart.updatedAt].sort()[0]!,
      stale: quote.stale || chart.stale,
    };
  }
  let quote: z.infer<typeof quoteSchema> | null = null,
    stale = false;
  try {
    const result = await marketQuotes([symbol], language);
    quote = result.quotes[0] ?? null;
    stale = result.stale;
  } catch {
    stale = true;
  }
  let updatedAt = new Date().toISOString();
  try {
    const result = await cached(
      `history:${symbol}:${range}`,
      range === 'intraday' ? 5 * 60_000 : 6 * 3600_000,
      z.array(candleSchema).parse,
      async () => {
        const data = await chart(instrument.providerSymbol, range);
        for (let offset = 0; offset < data.history.length; offset += 100)
          await databaseWrite(() =>
            db.$transaction(
              data.history.slice(offset, offset + 100).map((item) => {
                const time = new Date(item.time),
                  values = {
                    open: item.open,
                    high: item.high,
                    low: item.low,
                    close: item.close,
                    volume: item.volume,
                  };
                return db.priceHistory.upsert({
                  where: { symbol_interval_time: { symbol, interval: data.interval, time } },
                  create: { symbol, interval: data.interval, time, ...values },
                  update: values,
                });
              }),
            ),
          );
        return data.history;
      },
    );
    return {
      instrument: localizedInstrument(instrument, language),
      quote,
      range,
      history: result.data,
      updatedAt: result.updatedAt,
      stale: stale || result.stale,
    };
  } catch {
    stale = true;
  }
  const cutoff = new Date(
    Date.now() - { intraday: 1, '1M': 31, '6M': 183, '1Y': 366, '5Y': 1826 }[range] * 86400_000,
  );
  const rows = await db.priceHistory.findMany({
    where: { symbol, time: { gte: cutoff }, interval: range === 'intraday' ? '5m' : '1d' },
    orderBy: { time: 'asc' },
  });
  if (rows.length) updatedAt = rows.at(-1)!.time.toISOString();
  return {
    instrument: localizedInstrument(instrument, language),
    quote,
    range,
    history: rows.map((row) => ({
      time: row.time.toISOString(),
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: row.volume,
    })),
    updatedAt,
    stale,
  };
}
