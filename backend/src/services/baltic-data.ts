import { z } from 'zod';
import { DateTime } from 'luxon';
import { cached } from './cache.js';
import { fetchText } from '../lib/http.js';
import { textOnly } from './news.js';
export function parseCapitalization(html: string) {
  const rows: { symbol: string; marketCap: number }[] = [];
  for (const match of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...match[1]!.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) =>
      textOnly(cell[1]!),
    );
    const symbol = /\b([A-Z0-9]+[TLR])$/.exec(cells[0] ?? '')?.[1],
      marketCap = Number(cells[3]?.replace(/[,\s]/g, ''));
    if (symbol && Number.isFinite(marketCap) && marketCap > 0) rows.push({ symbol, marketCap });
  }
  if (!rows.length) throw new Error('Baltic capitalization table is unavailable');
  return rows;
}
const industries: Record<string, string> = {
  TEC: 'Technology',
  FIN: 'Financials',
  CON: 'Consumer Discretionary',
  CST: 'Consumer Staples',
  UTI: 'Utilities',
  HEA: 'Health Care',
  TEL: 'Communication Services',
  IND: 'Industrials',
  BAS: 'Materials',
  OIL: 'Energy',
  ENE: 'Energy',
  REA: 'Real Estate',
};
function shareRows(html: string) {
  return Array.from(html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), (match) =>
    Array.from(match[1]!.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), (cell) => textOnly(cell[1]!)),
  );
}

export function parseBalticDaily(html: string) {
  const rows: {
    symbol: string;
    price: number;
    changePct: number;
    volume: number | null;
    sector: string | null;
  }[] = [];
  for (const cells of shareRows(html)) {
    const symbol = cells[1],
      price = Number(cells[2]?.replaceAll(',', '')),
      previous = Number(cells[10]?.replaceAll(',', '')),
      volume = cells[8] ? Number(cells[8].replaceAll(',', '')) : null;
    if (!symbol || !/^[A-Z0-9]+[TLR]$/.test(symbol) || !(price > 0) || !(previous > 0)) continue;
    rows.push({
      symbol,
      price,
      changePct: (price / previous - 1) * 100,
      volume: volume !== null && Number.isFinite(volume) ? volume : null,
      sector: industries[cells[11] ?? ''] ?? null,
    });
  }
  if (!rows.length) throw new Error('Baltic quote table is unavailable');
  return rows;
}
export async function balticCapitalization() {
  return cached(
    'v3:baltic:capitalization',
    6 * 3600_000,
    z.object({
      date: z.iso.date(),
      rows: z.array(z.object({ symbol: z.string(), marketCap: z.number().positive() })),
    }).parse,
    async () => {
      const html = await fetchText('https://nasdaqbaltic.com/statistics/en/capitalization'),
        dates = [...html.matchAll(/(\d{4}-\d{2}-\d{2})\s*CAP\./g)].map((match) => match[1]!);
      const date = dates.sort().at(-1);
      if (!date) throw new Error('Capitalization date missing');
      return { date, rows: parseCapitalization(html) };
    },
  );
}
export async function balticDaily() {
  return cached(
    'v3:baltic:daily',
    60000,
    z.array(
      z.object({
        symbol: z.string(),
        price: z.number().positive(),
        changePct: z.number(),
        volume: z.number().nullable(),
        sector: z.string().nullable(),
      }),
    ).parse,
    async () => parseBalticDaily(await fetchText('https://nasdaqbaltic.com/statistics/en/shares')),
  );
}

const tallinnSessionSchema = z.object({
  date: z.iso.date(),
  rows: z.array(
    z.object({
      symbol: z.string(),
      price: z.number().positive(),
      changePct: z.number().nullable(),
    }),
  ),
});

export function parseTallinnSession(html: string, date: string) {
  if (/<input\b[^>]*\bname="date"[^>]*\bdata-value="([^"]+)"/i.exec(html)?.[1] !== date)
    return null;
  const rows = shareRows(html).flatMap((cells) => {
    const symbol = cells[1],
      price = Number(cells[2]?.replaceAll(',', '')),
      reportedChange = cells[4]?.replaceAll(',', '').replace('−', '-'),
      changePct = reportedChange ? Number(reportedChange) : NaN;
    if (!symbol || !/^[A-Z0-9]+T$/.test(symbol) || !(price > 0)) return [];
    return [{ symbol, price, changePct: Number.isFinite(changePct) ? changePct : null }];
  });
  return rows.some((row) => row.changePct !== null) ? { date, rows } : null;
}

export async function tallinnPreviousSession(at = DateTime.utc()) {
  const today = at.setZone('Europe/Tallinn').startOf('day');
  return cached(
    'baltic:tallinn:previous-session',
    15 * 60_000,
    tallinnSessionSchema.parse,
    async () => {
      for (let days = 1; days <= 10; days++) {
        const day = today.minus({ days });
        if (day.weekday > 5) continue;
        const date = day.toISODate()!;
        const html = await fetchText('https://nasdaqbaltic.com/statistics/en/shares?date=' + date);
        const session = parseTallinnSession(html, date);
        if (session) return session;
      }
      throw new Error('Nasdaq Tallinn previous session unavailable');
    },
    { strictOrigin: true },
  );
}

export async function balticObservation(symbol: string) {
  const [quotes, cap] = await Promise.all([balticDaily(), balticCapitalization()]),
    quote = quotes.data.find((row) => row.symbol === symbol);
  if (!quote) throw new Error('Baltic quote unavailable');
  return {
    symbol,
    price: quote.price,
    currency: 'EUR',
    time: cap.data.date + 'T00:00:00.000Z',
    live: false,
    provider: 'nasdaq-baltic-daily',
    updatedAt: quotes.updatedAt,
    stale: quotes.stale || cap.stale,
  };
}
