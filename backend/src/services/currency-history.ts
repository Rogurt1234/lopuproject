import { z } from 'zod';
import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { cached } from './cache.js';
import { getCurrency } from './currency.js';
import { fetchJson } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { localDate } from '../lib/time.js';
export const currencyCodeSchema = z.enum(['EUR', 'USD', 'GBP', 'SEK', 'NOK', 'PLN']);
export async function exchangeRates() {
  const data = await getCurrency();
  return {
    ...data,
    byCode: Object.fromEntries([
      ['EUR', 1],
      ...data.rates.map((rate) => [rate.code, rate.rate]),
    ]) as Record<string, number>,
  };
}
export function convertAmount(amount: number, fromRate: number, toRate: number) {
  if (fromRate <= 0 || toRate <= 0)
    throw new AppError(503, 'FX_UNAVAILABLE', 'Currency reference is unavailable.');
  return { rate: toRate / fromRate, convertedAmount: (amount / fromRate) * toRate };
}
export async function convertCurrency(from: string, to: string, amount: number) {
  const data = await exchangeRates(),
    fromRate = data.byCode[from],
    toRate = data.byCode[to];
  if (!fromRate || !toRate)
    throw new AppError(400, 'UNSUPPORTED_CURRENCY', 'Unsupported currency.');
  return {
    from,
    to,
    amount,
    ...convertAmount(amount, fromRate, toRate),
    date: data.date,
    updatedAt: data.updatedAt,
    stale: data.stale,
  };
}
export async function currencyHistory(
  code: string,
  days: number,
): Promise<{
  base: 'EUR';
  code: string;
  history: { date: string; rate: number }[];
  updatedAt: string;
  stale: boolean;
}> {
  const end = localDate(),
    start = DateTime.fromISO(end)
      .minus({ days: days - 1 })
      .toISODate()!;
  const payload = z.object({
    rates: z.record(z.string(), z.record(z.string(), z.number().positive())),
  });
  let stale = false,
    updatedAt = new Date().toISOString();
  if (code === 'EUR') {
    const reference = await currencyHistory('USD', days);
    return {
      ...reference,
      code,
      history: reference.history.map((row) => ({ date: row.date, rate: 1 })),
    };
  }
  try {
    const result = await cached(
      `currency:history:${code}:${days}:${end}`,
      6 * 3600_000,
      payload.parse,
      async () => {
        const response = payload.parse(
          await fetchJson(
            `https://api.frankfurter.dev/v1/${start}..${end}?base=EUR&symbols=${code}`,
          ),
        );
        const rows = Object.entries(response.rates).flatMap(([date, rates]) =>
          rates[code] ? [{ date, code, rate: rates[code]! }] : [],
        );
        for (let offset = 0; offset < rows.length; offset += 100)
          await db.$transaction(
            rows.slice(offset, offset + 100).map((row) =>
              db.currencyRate.upsert({
                where: { date_code: { date: row.date, code } },
                create: row,
                update: { rate: row.rate },
              }),
            ),
          );
        return response;
      },
    );
    stale = result.stale;
    updatedAt = result.updatedAt;
  } catch {
    stale = true;
  }
  const rows = await db.currencyRate.findMany({
    where: { code, date: { gte: start, lte: end } },
    orderBy: { date: 'asc' },
  });
  return {
    base: 'EUR' as const,
    code,
    history: rows.map(({ date, rate }) => ({ date, rate })),
    updatedAt,
    stale,
  };
}
