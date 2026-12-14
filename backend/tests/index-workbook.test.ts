import { afterEach, expect, it, vi } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { parseSpyReference } from '../src/services/index-workbook.js';
import { validateIndexReference } from '../src/services/index-references.js';
import { parseNasdaqIndexCap } from '../src/services/index-quotes.js';
import reference from '../prisma/data/market-indices.json' with { type: 'json' };
const previous = validateIndexReference(reference.indices.sp500, 'sp500');
function workbook(
  options: {
    date?: string;
    duplicate?: boolean;
    unsafe?: boolean;
    missingColumn?: boolean;
    oversized?: boolean;
  } = {},
) {
  const words = [
    'As of ' + (options.date ?? '03-Dec-2026'),
    'Name',
    'Ticker',
    'Identifier',
    'Sector',
    'Local Currency',
    'USD',
    '-',
    'Sample issuer',
    'AAPL',
  ];
  const headers = [
    'Name',
    'Ticker',
    'Identifier',
    options.missingColumn ? 'Unknown' : 'Sector',
    'Local Currency',
  ];
  for (const name of headers) if (!words.includes(name)) words.push(name);
  const shared = '<sst>' + words.map((word) => '<si><t>' + word + '</t></si>').join('') + '</sst>';
  const cell = (column: string, row: number, value: string) =>
    '<c r="' + column + row + '" t="s"><v>' + words.indexOf(value) + '</v></c>';
  let sheet =
    '<worksheet><sheetData><row>' +
    cell('A', 1, words[0]!) +
    '</row><row>' +
    headers.map((name, i) => cell(String.fromCharCode(65 + i), 2, name)).join('') +
    '</row>';
  for (let i = 0; i < 503; i++) {
    const ticker = options.duplicate ? 'AAPL' : previous.constituents[i]!.symbol;
    sheet +=
      '<row><c r="A' +
      (i + 3) +
      '" t="inlineStr"><is><t>Sample issuer</t></is></c><c r="B' +
      (i + 3) +
      '" t="inlineStr"><is><t>' +
      ticker +
      '</t></is></c>' +
      cell('C', i + 3, '-') +
      cell('D', i + 3, '-') +
      cell('E', i + 3, 'USD') +
      '</row>';
  }
  sheet += '</sheetData></worksheet>';
  if (options.unsafe) sheet = '<!DOCTYPE root [<!ENTITY x "bad">]>' + sheet;
  if (options.oversized) sheet += ' '.repeat(2100000);
  return zipSync({
    'xl/sharedStrings.xml': strToU8(shared),
    'xl/worksheets/sheet1.xml': strToU8(sheet),
  });
}
afterEach(() => vi.useRealTimers());
it('keeps all equity names with the source publication date and retained known sectors', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-05T08:00:00Z'));
  const value = parseSpyReference(workbook(), previous);
  expect(value.asOf).toBe('2026-12-03');
  expect(value.constituents).toHaveLength(503);
  expect(value.constituents[0]!.sector).toBe(previous.constituents[0]!.sector);
  expect(value.constituents.some((row) => row.symbol === 'SN')).toBe(true);
  expect(value.constituents.some((row) => row.symbol === 'AES')).toBe(false);
});
it.each([
  { date: '01-Jan-2020' },
  { date: '06-Dec-2026' },
  { duplicate: true },
  { unsafe: true },
  { missingColumn: true },
  { oversized: true },
])('rejects unusable holdings without publishing a partial list: %j', (options) => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-05T08:00:00Z'));
  expect(() => parseSpyReference(workbook(options), previous)).toThrow();
});
it('accepts a real issuer cap and refuses blank or nonnumeric summary cells', () => {
  const body = (value: string) => ({ data: { summaryData: { MarketCap: { value } } } });
  expect(parseNasdaqIndexCap(body('$12,345,678'))).toBe(12345678);
  for (const value of ['N/A', '', '-', '0', 'Infinity'])
    expect(() => parseNasdaqIndexCap(body(value))).toThrow();
});
