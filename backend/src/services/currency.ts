import { z } from 'zod';
import { DateTime } from 'luxon';
import { fetchJson } from '../lib/http.js';
import { cached } from './cache.js';
import { db } from '../db/client.js';

const CODES = ['USD', 'GBP', 'SEK', 'NOK', 'PLN'] as const;
const upstream = z.object({
  base: z.literal('EUR'),
  date: z.string(),
  rates: z.object({
    USD: z.number().positive(),
    GBP: z.number().positive(),
    SEK: z.number().positive(),
    NOK: z.number().positive(),
    PLN: z.number().positive(),
  }),
});
export const currencyDataSchema = z.object({
  base: z.literal('EUR'),
  date: z.string(),
  rates: z.array(z.object({ code: z.string(), rate: z.number(), changePct: z.number() })),
});
export async function getCurrency() {
  await (await import('./flags/index.js')).assertFeatureRule('data.currency');
  const result = await cached(
    'currency:EUR',
    6 * 60 * 60_000,
    currencyDataSchema.parse,
    async () => {
      const suffix = '?base=EUR&symbols=' + CODES.join(',');
      const latest = upstream.parse(
        await fetchJson('https://api.frankfurter.dev/v1/latest' + suffix),
      );
      const previousDate = DateTime.fromISO(latest.date).minus({ days: 1 }).toISODate();
      const previous = upstream.parse(
        await fetchJson(`https://api.frankfurter.dev/v1/${previousDate}${suffix}`),
      );
      await db.$transaction(
        [latest, previous].flatMap((day) =>
          CODES.map((code) =>
            db.currencyRate.upsert({
              where: { date_code: { date: day.date, code } },
              create: { date: day.date, code, rate: day.rates[code] },
              update: { rate: day.rates[code] },
            }),
          ),
        ),
      );
      if (previous.date >= latest.date)
        throw new Error('Currency provider returned no previous business day');
      return {
        base: 'EUR' as const,
        date: latest.date,
        rates: CODES.map((code) => ({
          code,
          rate: latest.rates[code],
          changePct: (latest.rates[code] / previous.rates[code] - 1) * 100,
        })),
      };
    },
  );
  return { ...result.data, updatedAt: result.updatedAt, stale: result.stale };
}
