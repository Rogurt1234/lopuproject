import { z } from 'zod';
import { load } from 'cheerio';
import { parse } from 'csv-parse/sync';
import reference from '../../prisma/data/market-indices.json' with { type: 'json' };
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { fetchText, fetchBytes } from '../lib/http.js';
import { parseSpyReference, SPY_HOLDINGS_URL } from './index-workbook.js';
import { cached } from './cache.js';
import type { MarketIndex } from '../api/index-heatmap-types.js';
export const indexReferenceSchema = z.object({
  id: z.enum(['sp500', 'eurostoxx50', 'omxt']),
  asOf: z.iso.date(),
  observedAt: z.iso.datetime({ offset: true }),
  sources: z.array(z.object({ name: z.string(), url: z.url(), license: z.string() })),
  constituents: z.array(
    z.object({
      symbol: z.string().regex(/^[A-Z0-9.^=-]+$/),
      name: z.string().min(1),
      sector: z.string(),
      currency: z.enum(['USD', 'EUR']),
    }),
  ),
});
export type IndexReference = z.infer<typeof indexReferenceSchema>;
const sectorCodes: Record<string, string> = {
  FIN: 'Financials',
  TEC: 'Technology',
  IND: 'Industrials',
  UTI: 'Utilities',
  CON: 'Consumer Discretionary',
  CST: 'Consumer Staples',
  HEA: 'Health Care',
  TEL: 'Communication Services',
  BAS: 'Materials',
  OIL: 'Energy',
  ENE: 'Energy',
  REA: 'Real Estate',
};
const key = (id: MarketIndex) => 'index-reference:v38b:' + id;
export function validateIndexReference(value: unknown, id: MarketIndex) {
  const result = indexReferenceSchema.parse(value),
    rows = result.constituents;
  for (const row of rows) row.sector = sectorCodes[row.sector] ?? row.sector;
  const [min, max] = id === 'sp500' ? [490, 520] : id === 'eurostoxx50' ? [50, 50] : [15, 30];
  if (
    result.id !== id ||
    rows.length < min! ||
    rows.length > max! ||
    new Set(rows.map((r) => r.symbol)).size !== rows.length ||
    rows.some((r) => r.currency !== (id === 'sp500' ? 'USD' : 'EUR'))
  )
    throw new Error('INDEX_REFERENCE_INVALID');
  return result;
}
export async function seedIndexReferences() {
  for (const id of ['sp500', 'eurostoxx50', 'omxt'] as const) {
    const value = validateIndexReference(reference.indices[id], id);
    await databaseWrite(() =>
      db.apiCache.upsert({
        where: { key: key(id) },
        create: {
          key: key(id),
          payload: value,
          fetchedAt: new Date(value.observedAt),
          expiresAt: new Date(Date.parse(value.observedAt) + 31 * 86400000),
          origin: 'real',
        },
        update: {},
      }),
    );
  }
}
export async function indexReference(id: MarketIndex) {
  const row = await db.apiCache.findUnique({ where: { key: key(id) } });
  const parsed = row?.origin === 'real' ? indexReferenceSchema.safeParse(row.payload) : null;
  return parsed?.success
    ? validateIndexReference(parsed.data, id)
    : validateIndexReference(reference.indices[id], id);
}
export function parseIndexComposition(
  id: MarketIndex,
  body: string,
  previous: IndexReference,
): IndexReference {
  let constituents: IndexReference['constituents'] = [];
  if (id === 'sp500') {
    const rows = parse(body, { columns: true, skip_empty_lines: true }) as Record<string, string>[];
    constituents = rows.map((row) => ({
      symbol: row.Symbol!,
      name: row.Security!,
      sector: row['GICS Sector']!,
      currency: 'USD',
    }));
  } else if (id === 'eurostoxx50') {
    const $ = load(body);
    $('table').each((_, table) => {
      const headers = $(table)
        .find('tr')
        .first()
        .find('th')
        .map((_, cell) => $(cell).text().trim())
        .get();
      const symbol = headers.indexOf('Ticker'),
        name = headers.indexOf('Name'),
        sector = headers.indexOf('Sector');
      if (symbol < 0 || name < 0 || sector < 0) return;
      $(table)
        .find('tr')
        .slice(1)
        .each((_, row) => {
          const cells = $(row)
            .find('td')
            .map((_, cell) =>
              $(cell)
                .text()
                .replace(/\[\d+\]/g, '')
                .trim(),
            )
            .get();
          if (/\.(DE|AS|PA|MI|MC|HE|BR|IR)$/.test(cells[symbol] ?? ''))
            constituents.push({
              symbol: cells[symbol]!,
              name: cells[name]!,
              sector: cells[sector]!,
              currency: 'EUR',
            });
        });
    });
  } else {
    const $ = load(body);
    const known = new Set(previous.constituents.map((row) => row.symbol));
    $('tr').each((_, row) => {
      const cells = $(row).find('td'),
        symbol = cells.eq(1).text().trim();
      if (cells.eq(13).text().trim() !== 'TLN' || symbol === 'EFT1T' || !/[0-9]T$/.test(symbol))
        return;
      if (!known.has(symbol)) throw new Error('INDEX_MEMBERSHIP_REVIEW_REQUIRED');
      constituents.push({
        symbol,
        name: cells.eq(0).find('a').first().text().trim(),
        sector: sectorCodes[cells.eq(11).text().trim()] ?? 'Other',
        currency: 'EUR',
      });
    });
    // Listing alone does not establish index eligibility (e.g. controlling ownership).
    if (constituents.length !== known.size) throw new Error('INDEX_MEMBERSHIP_REVIEW_REQUIRED');
  }
  const observedAt = new Date().toISOString();
  return validateIndexReference(
    { ...previous, observedAt, asOf: observedAt.slice(0, 10), constituents },
    id,
  );
}
export async function refreshIndexReferences() {
  await seedIndexReferences();
  for (const id of ['sp500', 'eurostoxx50', 'omxt'] as const) {
    const previous = await indexReference(id);
    const url = previous.sources[0]!.url;
    if (previous.observedAt.slice(0, 7) !== new Date().toISOString().slice(0, 7))
      await databaseWrite(() =>
        db.apiCache.updateMany({ where: { key: key(id) }, data: { expiresAt: new Date(0) } }),
      );
    await cached(
      key(id),
      31 * 86400000,
      (input) => validateIndexReference(input, id),
      async () =>
        id === 'sp500'
          ? validateIndexReference(
              parseSpyReference(await fetchBytes(SPY_HOLDINGS_URL), previous),
              id,
            )
          : parseIndexComposition(id, await fetchText(url), previous),
      { strictOrigin: true },
    );
  }
}
