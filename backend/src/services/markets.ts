import { databaseWrite } from '../db/write.js';
import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { fetchJson, fetchText } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { cached } from './cache.js';
import { textOnly } from './news.js';
import { evaluateFeature, assertFeatureRule } from './flags/index.js';
import { legacyMarketCacheKey } from './flags/market-cache.js';

export const quoteSchema = z.object({
  symbol: z.string(),
  name: z.string(),
  exchange: z.string(),
  price: z.number().positive(),
  currency: z.string(),
  change: z.number(),
  changePct: z.number(),
  sparkline: z.array(z.number()),
});
type Quote = z.infer<typeof quoteSchema>;
let queue = Promise.resolve();
let nextRequest = 0;
let providerBlockedUntil = 0;
async function paced<T>(load: () => Promise<T>): Promise<T> {
  let release!: () => void;
  const previous = queue;
  queue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    if (providerBlockedUntil > Date.now())
      throw new AppError(429, 'MARKET_DEFERRED', 'Market provider cooldown.');
    if (nextRequest - Date.now() > 500)
      throw new AppError(429, 'MARKET_DEFERRED', 'Market provider request deferred.');
    await delay(Math.max(0, nextRequest - Date.now()));
    nextRequest = Date.now() + config.MARKET_MIN_INTERVAL_MS;
    return await load();
  } catch (error) {
    if (!(error instanceof AppError && error.code === 'MARKET_DEFERRED'))
      providerBlockedUntil = Math.max(providerBlockedUntil, Date.now() + 60_000);
    throw error;
  } finally {
    release();
  }
}
const finnhub = z.object({
  c: z.number().positive(),
  d: z.number(),
  dp: z.number(),
  pc: z.number().positive(),
});
const profileSchema = z.object({
  name: z.string().optional(),
  exchange: z.string().optional(),
  currency: z.string().optional(),
});
const alpha = z.object({
  'Global Quote': z.object({
    '01. symbol': z.string(),
    '05. price': z.coerce.number().positive(),
    '09. change': z.coerce.number(),
    '10. change percent': z.string().regex(/^-?\d+(\.\d+)?%$/),
  }),
});
export function parseBalticShares(html: string): Quote[] {
  const quotes: Quote[] = [];
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1]!.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) =>
      textOnly(cell[1]!),
    );
    const symbol = cells[1];
    if (!symbol || !/^[A-Z0-9]+[TLR]$/.test(symbol)) continue;
    const price = Number(cells[2]),
      previousClose = Number(cells[10]);
    if (
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(previousClose) ||
      previousClose <= 0
    )
      continue;
    const change = price - previousClose;
    quotes.push({
      symbol,
      name: cells[0]!.replace(/\s+LP$/, ''),
      exchange: cells[13] ?? 'Nasdaq Baltic',
      price,
      currency: 'EUR',
      change,
      changePct: (change / previousClose) * 100,
      sparkline: [],
    });
  }
  if (!quotes.length) throw new Error('Nasdaq Baltic table format changed');
  return quotes;
}
async function globalQuote(symbol: string): Promise<Quote> {
  if (config.FINNHUB_KEY && (await evaluateFeature('integration.finnhub')).decision.enabled) {
    const { data, profile } = await paced(async () => {
      const data = finnhub.parse(
        await fetchJson(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}`, {
          'X-Finnhub-Token': config.FINNHUB_KEY,
        }),
      );
      const profile = await cached(
        `profile:${symbol}`,
        7 * 86400_000,
        profileSchema.parse,
        async () => {
          nextRequest += config.MARKET_MIN_INTERVAL_MS;
          return profileSchema.parse(
            await fetchJson(
              `https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(symbol)}`,
              { 'X-Finnhub-Token': config.FINNHUB_KEY },
            ),
          );
        },
      ).catch(() => null);
      return { data, profile };
    });
    return {
      symbol,
      name: profile?.data.name ?? symbol,
      exchange: profile?.data.exchange ?? 'Unknown',
      currency: profile?.data.currency ?? 'USD',
      price: data.c,
      change: data.d,
      changePct: data.dp,
      sparkline: [],
    };
  }
  if (
    config.ALPHAVANTAGE_KEY &&
    (await evaluateFeature('integration.alpha-vantage')).decision.enabled
  ) {
    const data = await paced(async () => {
      const payload = await fetchJson(
        `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(config.ALPHAVANTAGE_KEY)}`,
      );
      const notice = z
        .object({ Information: z.string().optional(), Note: z.string().optional() })
        .safeParse(payload);
      const message = notice.success
        ? [notice.data.Information, notice.data.Note].filter(Boolean).join(' ')
        : '';
      if (/(?:per day|daily)/i.test(message)) {
        const tomorrow = new Date();
        tomorrow.setUTCHours(24, 0, 0, 0);
        providerBlockedUntil = tomorrow.getTime();
        throw new Error('Alpha Vantage daily quota reached');
      }
      return alpha.parse(payload);
    });
    const quote = data['Global Quote'];
    return {
      symbol,
      name: symbol,
      exchange: 'Unknown',
      price: quote['05. price'],
      currency: 'USD',
      change: quote['09. change'],
      changePct: Number(quote['10. change percent'].slice(0, -1)),
      sparkline: [],
    };
  }
  throw new Error('Configure FINNHUB_KEY or ALPHAVANTAGE_KEY for global quotes');
}
async function getQuote(symbol: string) {
  await assertFeatureRule('data.markets');
  const key = /\d[TLR]$/.test(symbol)
    ? `quote:${symbol}`
    : await legacyMarketCacheKey(`quote:${symbol}`);
  return cached(key, 5 * 60_000, quoteSchema.parse, async () => {
    let quote: Quote;
    if (/\d[TLR]$/.test(symbol)) {
      const table = await cached(
        'markets:baltic',
        5 * 60_000,
        z.array(quoteSchema).parse,
        async () =>
          parseBalticShares(await fetchText('https://nasdaqbaltic.com/statistics/en/shares')),
      );
      if (table.stale) throw new Error('Nasdaq Baltic refresh failed');
      const found = table.data.find((item) => item.symbol === symbol);
      if (!found) throw new Error('Symbol is not listed on Nasdaq Baltic');
      quote = found;
    } else quote = await globalQuote(symbol);
    await databaseWrite(() => db.quoteObservation.create({ data: { symbol, price: quote.price } }));
    const history = await db.quoteObservation.findMany({
      where: { symbol },
      orderBy: { observedAt: 'desc' },
      take: 24,
    });
    return { ...quote, sparkline: history.reverse().map((item) => item.price) };
  });
}
export async function getMarkets(symbols: string[]) {
  if (config.MARKET_DATA_COMMERCIAL)
    throw new AppError(
      503,
      'MARKET_PROVIDER_DISABLED',
      'Legacy market data is disabled in commercial mode.',
    );
  if (!symbols.length) return { quotes: [], updatedAt: new Date().toISOString(), stale: false };
  const results = await Promise.allSettled(symbols.map(getQuote));
  const successful = results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : [],
  );
  if (!successful.length)
    throw new AppError(
      503,
      'UPSTREAM_UNAVAILABLE',
      'Market quotes are unavailable. Check provider credentials or retry later.',
    );
  return {
    quotes: successful.map((result) => result.data),
    updatedAt: successful.map((result) => result.updatedAt).sort()[0]!,
    stale: results.some((result) => result.status === 'rejected' || result.value.stale),
  };
}
