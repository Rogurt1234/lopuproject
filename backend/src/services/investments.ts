import { databaseWrite } from '../db/write.js';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { cached } from './cache.js';
import { fetchJson } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { localDate } from '../lib/time.js';
import { loadChart, requireInstrument } from './market-candles.js';
export async function historicalFx(currency: string, date: string) {
  if (currency === 'EUR')
    return { rate: 1, date, updatedAt: new Date().toISOString(), stale: false };
  if (date < '1999-01-04')
    throw new AppError(422, 'FX_UNAVAILABLE', 'ECB historical reference rates start in 1999.');
  const result = await cached(
    `v3:fx:${date}:${currency}`,
    24 * 3600_000,
    z.object({ rate: z.number().positive(), date: z.iso.date() }).parse,
    async () => {
      const response = z
        .object({
          base: z.literal('EUR'),
          date: z.iso.date(),
          rates: z.record(z.string(), z.number().positive()),
        })
        .parse(
          await fetchJson(
            `https://api.frankfurter.dev/v1/${date}?base=EUR&symbols=${encodeURIComponent(currency)}`,
          ),
        );
      const rate = response.rates[currency];
      if (
        !rate ||
        Date.parse(response.date) > Date.parse(date) ||
        Date.parse(date) - Date.parse(response.date) > 7 * 86400_000
      )
        throw new AppError(
          422,
          'FX_UNAVAILABLE',
          'No historical reference rate for the requested date.',
        );
      await databaseWrite(() =>
        db.currencyRate.upsert({
          where: { date_code: { date: response.date, code: currency } },
          create: { date: response.date, code: currency, rate },
          update: { rate },
        }),
      );
      return { rate, date: response.date };
    },
  );
  return { ...result.data, updatedAt: result.updatedAt, stale: result.stale };
}
export function investmentValue(
  amountEur: number,
  purchasePrice: number,
  currentPrice: number,
  initialFxRate: number,
  currentFxRate: number,
  dividends: { amount: number; fxRate: number }[] | null,
) {
  if (
    [amountEur, purchasePrice, currentPrice, initialFxRate, currentFxRate].some(
      (value) => !Number.isFinite(value) || value <= 0,
    )
  )
    throw new AppError(
      422,
      'HISTORY_UNAVAILABLE',
      'Investment inputs must be positive observations.',
    );
  const shares = (amountEur * initialFxRate) / purchasePrice,
    priceValueEur = (shares * currentPrice) / currentFxRate,
    dividendsEur =
      dividends === null
        ? null
        : dividends.reduce((sum, row) => sum + (shares * row.amount) / row.fxRate, 0),
    finalValueEur = priceValueEur + (dividendsEur ?? 0),
    gainEur = finalValueEur - amountEur;
  return {
    shares,
    priceValueEur,
    dividendsEur,
    finalValueEur,
    gainEur,
    returnPct: (gainEur / amountEur) * 100,
  };
}
export async function whatIf(symbol: string, amountEur: number, date: string) {
  const today = localDate();
  if (date > today || date < '1970-01-01')
    throw new AppError(400, 'INVALID_DATE', 'Investment date must be from 1970 through today.');
  const instrument = await requireInstrument(symbol),
    to = DateTime.fromISO(today).plus({ days: 1 }).toISODate()!;
  let data: {
    currency: string;
    candles: { time: string; close: number }[];
    dividends: { time: string; amount: number }[];
    dividendsAvailable: boolean;
    updatedAt: string;
    stale: boolean;
  };
  try {
    const chart = await loadChart(symbol, '5Y', '1d', { from: date, to });
    data = {
      currency: chart.data.meta.currency,
      candles: chart.data.candles,
      dividends: chart.data.dividends,
      dividendsAvailable: chart.data.dividendsAvailable,
      updatedAt: chart.updatedAt,
      stale: chart.stale,
    };
  } catch {
    const rows = await db.marketCandle.findMany({
      where: {
        symbol,
        interval: '1d',
        time: { gte: new Date(date), lt: new Date(to) },
        ...(config.NODE_ENV !== 'test' ? { origin: 'real' } : {}),
      },
      orderBy: { time: 'asc' },
    });
    if (!rows.length || rows[0]!.time.getTime() - Date.parse(date) > 7 * 86400_000)
      throw new AppError(
        503,
        'UPSTREAM_UNAVAILABLE',
        'Requested historical prices are not cached.',
      );
    data = {
      currency: rows[0]?.currency ?? instrument.currency,
      candles: rows.map((row) => ({ time: row.time.toISOString(), close: row.close })),
      dividends: [],
      dividendsAvailable: false,
      updatedAt: new Date(Math.max(...rows.map((row) => row.fetchedAt.getTime()))).toISOString(),
      stale: true,
    };
  }
  const eligible = data.candles.filter(
      (row) => row.time.slice(0, 10) >= date && row.time.slice(0, 10) <= today,
    ),
    first = eligible[0],
    last = eligible.at(-1);
  if (!first || !last || Date.parse(first.time.slice(0, 10)) - Date.parse(date) > 7 * 86400_000)
    throw new AppError(
      422,
      'HISTORY_UNAVAILABLE',
      'No trading close within seven days of the investment date.',
    );
  const purchaseDate = first.time.slice(0, 10),
    valuationDate = last.time.slice(0, 10),
    initial = await historicalFx(data.currency, purchaseDate),
    current = await historicalFx(data.currency, valuationDate);
  let stale = data.stale || initial.stale || current.stale;
  const dividends: { amount: number; fxRate: number }[] = [];
  if (data.dividendsAvailable)
    for (const row of data.dividends.filter(
      (row) => row.time > first.time && row.time <= last.time,
    )) {
      const fx = await historicalFx(data.currency, row.time.slice(0, 10));
      stale ||= fx.stale;
      dividends.push({ amount: row.amount, fxRate: fx.rate });
    }
  return {
    symbol,
    amountEur,
    requestedDate: date,
    purchaseDate,
    valuationDate,
    currency: data.currency,
    purchasePrice: first.close,
    currentPrice: last.close,
    initialFxRate: initial.rate,
    currentFxRate: current.rate,
    ...investmentValue(
      amountEur,
      first.close,
      last.close,
      initial.rate,
      current.rate,
      data.dividendsAvailable ? dividends : null,
    ),
    dividendsIncluded: data.dividendsAvailable,
    dividendMethod: data.dividendsAvailable
      ? ('cash-no-reinvestment' as const)
      : ('unavailable' as const),
    updatedAt: [data.updatedAt, initial.updatedAt, current.updatedAt].sort()[0]!,
    stale,
  };
}
