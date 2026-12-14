import { describe, it, expect } from 'vitest';
import cases from './fixtures/geotag-cases.json' with { type: 'json' };
import countries from '../prisma/data/gazetteer-countries.json' with { type: 'json' };
import cities from '../prisma/data/gazetteer-cities.json' with { type: 'json' };
import { createGeotagger } from '../src/services/geotagging.js';
import { importanceScore, isBreakingEvent } from '../src/services/events.js';
import { aggregateCandles, intervalFor } from '../src/services/market-candles.js';
import { investmentValue } from '../src/services/investments.js';
import { matchesCompany, numeric } from '../src/services/market-insights.js';
const tag = createGeotagger(countries, cities);
describe('gazetteer disambiguation and bilingual matches', () => {
  it.each(cases)('$title', (item) => {
    const result = tag(item.title, item.summary ?? ''),
      codes = result.countries.map((country) => country.iso2);
    for (const code of item.yes) expect(codes).toContain(code);
    for (const code of item.no ?? []) expect(codes).not.toContain(code);
    if (item.location) expect(result.location?.name).toBe(item.location);
    if (item.primary) expect(codes[0]).toBe(item.primary);
    for (const country of result.countries) expect(country.confidence).toBeGreaterThan(0);
  });
  it('contains all countries and at least 500 globally populated cities', () => {
    expect(countries.length).toBeGreaterThanOrEqual(249);
    expect(cities.length).toBeGreaterThanOrEqual(500);
    expect(countries.find((country) => country.iso2 === 'UA')!.demonymsEt).toContain('ukrainlane');
  });
});
describe('event importance and breaking criteria', () => {
  it('rewards distinct coverage, growth, outlet-country diversity and serious categories', () => {
    const base = { outlets: 2, newOutlets2h: 0, outletCountries: 1, category: 'lifestyle' },
      value = importanceScore(base);
    expect(importanceScore({ ...base, outlets: 6 })).toBeGreaterThan(value);
    expect(importanceScore({ ...base, newOutlets2h: 3 })).toBeGreaterThan(value);
    expect(importanceScore({ ...base, outletCountries: 3 })).toBeGreaterThan(value);
    expect(importanceScore({ ...base, category: 'disaster' })).toBeGreaterThan(value);
    expect(
      importanceScore({
        outlets: 1000,
        newOutlets2h: 1000,
        outletCountries: 1000,
        category: 'conflict',
      }),
    ).toBe(100);
    expect(
      importanceScore({ outlets: 0, newOutlets2h: 0, outletCountries: 0, category: 'lifestyle' }),
    ).toBe(0);
    expect(isBreakingEvent(95, 2, new Date())).toBe(false);
    expect(isBreakingEvent(65, 5, new Date())).toBe(false);
    expect(isBreakingEvent(80, 3, new Date())).toBe(true);
  });
});
describe('candle aggregation and investment arithmetic', () => {
  const row = (
    time: string,
    open: number,
    high: number,
    low: number,
    close: number,
    volume: number | null,
  ) => ({ time, open, high, low, close, volume });
  it('sorts, deduplicates, aggregates OHLC/volume and does not fabricate empty bars', () => {
    const bars = [
      row('2026-11-27T10:04:00Z', 12, 16, 11, 15, 20),
      row('2026-11-27T10:01:00Z', 10, 13, 9, 12, 10),
      row('2026-11-27T10:10:00Z', 15, 18, 14, 17, null),
    ];
    expect(aggregateCandles(bars, '5m')).toEqual([
      { time: '2026-11-27T10:00:00.000Z', open: 10, high: 16, low: 9, close: 15, volume: 30 },
      { time: '2026-11-27T10:10:00.000Z', open: 15, high: 18, low: 14, close: 17, volume: null },
    ]);
    expect(aggregateCandles([bars[0]!, { ...bars[0]!, close: 14 }], '5m')).toHaveLength(1);
    expect(
      aggregateCandles([row('bad', 1, 2, 0, 1, 1), row('2026-11-27', 10, 1, 2, 3, 1)], '1d'),
    ).toEqual([]);
  });
  it('uses real calendar weeks/months and preserves unknown aggregate volume', () => {
    const bars = [
      row('2026-01-31T10:00:00Z', 10, 11, 9, 10, null),
      row('2026-02-01T10:00:00Z', 10, 12, 8, 11, 100),
    ];
    expect(aggregateCandles(bars, '1mo')).toHaveLength(2);
    expect(aggregateCandles(bars, '1wk')[0]).toMatchObject({
      time: '2026-01-26T00:00:00.000Z',
      volume: null,
    });
    expect(intervalFor('1D')).toBe('5m');
    expect(() => intervalFor('5Y', '1m')).toThrow();
    expect(() => intervalFor('1M', '1m')).toThrow();
    expect(() => intervalFor('1D', '1wk')).toThrow();
    expect(() => intervalFor('5D', '1mo')).toThrow();
  });
  it('combines historical FX, split-adjusted share units and cash dividends once', () => {
    expect(investmentValue(1000, 100, 110, 2, 1, [{ amount: 2, fxRate: 1 }])).toMatchObject({
      shares: 20,
      priceValueEur: 2200,
      dividendsEur: 40,
      finalValueEur: 2240,
      gainEur: 1240,
      returnPct: 124,
    });
    expect(investmentValue(1000, 25, 100, 1, 1, null)).toMatchObject({
      shares: 40,
      finalValueEur: 4000,
      dividendsEur: null,
    });
    expect(() => investmentValue(1, 0, 1, 1, 1, null)).toThrow();
  });
});
describe('company matching and provider numeric values', () => {
  it('distinguishes companies/tickers from words, travel requirements and fruit', () => {
    expect(matchesCompany('Apple harvest is excellent', '', 'AAPL', 'Apple Inc.')).toBe(false);
    expect(matchesCompany('Apple reports higher iPhone revenue', '', 'AAPL', 'Apple Inc.')).toBe(
      true,
    );
    expect(matchesCompany('Analysts upgrade $AAPL', '', 'AAPL', 'Apple Inc.')).toBe(true);
    expect(matchesCompany('Analysts discuss $AAPLB', '', 'AAPL', 'Apple Inc.')).toBe(false);
    expect(matchesCompany('Visa requirements change for visitors', '', 'V', 'Visa Inc.')).toBe(
      false,
    );
    expect(matchesCompany('Visa payment revenue grows', '', 'V', 'Visa Inc.')).toBe(true);
    expect(matchesCompany('Amazon forest restoration', '', 'AMZN', 'Amazon.com Inc.')).toBe(false);
    expect(matchesCompany('Amazon shares rise after earnings', '', 'AMZN', 'Amazon.com Inc.')).toBe(
      true,
    );
    expect(numeric('N/A')).toBeNull();
    expect(numeric('$1,234.50')).toBe(1234.5);
    expect(numeric(Number.NaN)).toBeNull();
  });
});
