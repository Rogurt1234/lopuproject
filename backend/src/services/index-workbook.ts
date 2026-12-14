import { unzipSync, strFromU8 } from 'fflate';
import { XMLParser } from 'fast-xml-parser';
import { decodeXML } from 'entities';
import { DateTime } from 'luxon';
import { z } from 'zod';
import type { IndexReference } from './index-references.js';
export const SPY_HOLDINGS_URL =
  'https://www.ssga.com/library-content/products/fund-data/etfs/us/holdings-daily-us-en-spy.xlsx';
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const list = (value: unknown): unknown[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
function text(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number')
    return decodeXML(String(value)).trim();
  if (!object(value)) return '';
  if (value['#text'] !== undefined) return text(value['#text']);
  if (value.t !== undefined) return text(value.t);
  if (value.r !== undefined) return list(value.r).map(text).join('');
  return '';
}
const cell = z
  .object({
    '@_r': z.string(),
    '@_t': z.string().optional(),
    v: z.union([z.string(), z.number()]).optional(),
    is: z.unknown().optional(),
  })
  .passthrough();
export function parseSpyReference(bytes: Uint8Array, previous: IndexReference): IndexReference {
  if (bytes.length > 2000000) throw new Error('INDEX_WORKBOOK_TOO_LARGE');
  const allowed = new Set(['xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml']);
  const files = unzipSync(bytes, {
    filter: (file) => allowed.has(file.name) && file.originalSize <= 2000000,
  });
  const parse = (name: string): unknown => {
    if (!files[name]) throw new Error('INDEX_WORKBOOK_MISSING_SHEET');
    const xml = strFromU8(files[name]);
    if (/<!DOCTYPE|<!ENTITY|\uFFFD/i.test(xml)) throw new Error('INDEX_WORKBOOK_UNSAFE_XML');
    return new XMLParser({
      ignoreAttributes: false,
      parseTagValue: false,
      processEntities: false,
    }).parse(xml) as unknown;
  };
  const stringsRoot = z
    .object({ sst: z.object({ si: z.unknown() }) })
    .parse(parse('xl/sharedStrings.xml'));
  const strings = list(stringsRoot.sst.si).map(text);
  if (strings.length > 20000) throw new Error('INDEX_WORKBOOK_TOO_MANY_STRINGS');
  const root = z
    .object({ worksheet: z.object({ sheetData: z.object({ row: z.unknown() }) }) })
    .parse(parse('xl/worksheets/sheet1.xml'));
  const rows = list(root.worksheet.sheetData.row).map((row) => {
    const fields: Record<string, string> = {};
    for (const entry of list(object(row) ? row.c : undefined)) {
      const value = cell.parse(entry),
        column = value['@_r'].replace(/\d/g, '');
      const contents =
        value['@_t'] === 's' ? (strings[Number(value.v)] ?? '') : text(value.v ?? value.is);
      if (contents.length > 4096) throw new Error('INDEX_WORKBOOK_TEXT_TOO_LONG');
      fields[column] = contents;
    }
    return fields;
  });
  const headerIndex = rows.findIndex(
    (row) => Object.values(row).includes('Ticker') && Object.values(row).includes('Name'),
  );
  if (headerIndex < 0) throw new Error('INDEX_WORKBOOK_HEADERS_CHANGED');
  const headers = rows[headerIndex]!,
    column = (name: string) => {
      const entry = Object.entries(headers).find(([, value]) => value === name);
      if (!entry) throw new Error('INDEX_WORKBOOK_HEADERS_CHANGED');
      return entry[0];
    };
  const ticker = column('Ticker'),
    name = column('Name'),
    currency = column('Local Currency'),
    sector = column('Sector');
  column('Identifier');
  const dateText = rows
    .slice(0, headerIndex)
    .flatMap((row) => Object.values(row))
    .find((value) => /^As of /.test(value));
  const date = DateTime.fromFormat(dateText?.replace(/^As of /, '') ?? '', 'dd-LLL-yyyy', {
      locale: 'en',
      zone: 'UTC',
    }),
    today = DateTime.utc().startOf('day');
  if (!date.isValid || +date > +today || today.diff(date, 'days').days > 14)
    throw new Error('INDEX_WORKBOOK_DATE_INVALID');
  const known = new Map(previous.constituents.map((row) => [row.symbol, row]));
  const constituents = rows
    .slice(headerIndex + 1)
    .filter((row) => /^[A-Z][A-Z.-]*$/.test(row[ticker] ?? '') && row[currency] === 'USD')
    .map((row) => ({
      symbol: row[ticker]!,
      name: known.get(row[ticker]!)?.name ?? row[name]!,
      sector:
        row[sector] && row[sector] !== '-'
          ? row[sector]!
          : (known.get(row[ticker]!)?.sector ?? 'Other'),
      currency: 'USD' as const,
    }));
  if (
    constituents.length < 490 ||
    constituents.length > 520 ||
    new Set(constituents.map((row) => row.symbol)).size !== constituents.length ||
    constituents.some((row) => !row.name)
  )
    throw new Error('INDEX_REFERENCE_INVALID');
  return {
    ...previous,
    asOf: date.toISODate()!,
    observedAt: new Date().toISOString(),
    constituents,
  };
}
