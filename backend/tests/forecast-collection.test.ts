import { describe, it, expect } from 'vitest';
import { DateTime } from 'luxon';
import { collectionChunks, finnishHolidays } from '../src/services/forecast/collection.js';
import {
  parseEleringPrices,
  parseSystem,
  parseEntsoePrices,
  pricePublication,
  observedIntervals,
} from '../src/services/forecast/collectors.js';
import { observationId } from '../src/services/forecast/observations.js';
describe('forecast collection provenance and time boundaries', () => {
  it('derives changing market resolution and observed sampling intervals from timestamps', () => {
    const from = new Date('2025-09-30T21:00:00Z'),
      to = new Date('2025-09-30T22:30:00Z'),
      ts = +from / 1000;
    const data = Object.fromEntries(
      ['ee', 'fi', 'lv', 'lt'].map((area) => [
        area,
        [
          { timestamp: ts, price: 1 },
          { timestamp: ts + 3600, price: 2 },
          { timestamp: ts + 4500, price: 3 },
          { timestamp: ts + 5400, price: 4 },
        ],
      ]),
    );
    expect(
      parseEleringPrices({ success: true, data }, from, to)
        .slice(0, 3)
        .map((row) => +row.to - +row.validAt),
    ).toEqual([3600000, 900000, 900000]);
    expect(
      observedIntervals(
        [{ timestamp: ts }, { timestamp: ts + 300 }, { timestamp: ts + 600 }],
        from,
        new Date(+from + 600000),
      ).map((row) => +row.to - +row.validAt),
    ).toEqual([300000, 300000]);
  });
  it('uses the preceding Tallinn calendar day at a conservative 14 UTC publication cutoff', () => {
    expect(pricePublication(new Date('2026-12-01T22:00:00Z')).toISOString()).toBe(
      '2026-12-01T14:00:00.000Z',
    );
    expect(pricePublication(new Date('2026-06-01T21:00:00Z')).toISOString()).toBe(
      '2026-06-01T14:00:00.000Z',
    );
  });
  it('keeps publication metadata stable for received future prices, avoiding hourly duplicate datasets', () => {
    const from = new Date(Date.UTC(new Date().getUTCFullYear() + 2, 0, 2)),
      to = new Date(+from + 3600000),
      ts = +from / 1000;
    const data = Object.fromEntries(
      ['ee', 'fi', 'lv', 'lt'].map((area) => [
        area,
        [
          { timestamp: ts, price: 1 },
          { timestamp: ts + 3600, price: 2 },
        ],
      ]),
    );
    const rows = parseEleringPrices({ success: true, data }, from, to);
    expect(rows[0]!.availableAt).toEqual(pricePublication(from));
    expect(+rows[0]!.availableAt).toBeGreaterThan(Date.now());
  });
  it('deduplicates boundary-inclusive provider prices, keeps negatives and all real areas', () => {
    const from = new Date('2023-12-01T00:00:00Z'),
      to = new Date(+from + 3600000),
      ts = +from / 1000;
    const data = Object.fromEntries(
      ['ee', 'fi', 'lv', 'lt'].map((area) => [
        area,
        [
          { timestamp: ts, price: -15 },
          { timestamp: ts, price: -13 },
          { timestamp: ts + 3600, price: 80 },
        ],
      ]),
    );
    const rows = parseEleringPrices({ success: true, data }, from, to);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.values.price === -13)).toBe(true);
    expect(rows[0]!.to).toEqual(to);
    expect(rows[0]!.provenance).toBe('historical-final');
    expect(observationId(rows[0]!)).toBe(observationId({ ...rows[0]!, values: { price: 1 } }));
    expect(observationId(rows[0]!)).not.toBe(observationId({ ...rows[0]!, issuedAt: new Date() }));
  });
  it('does not relabel renewable output as wind or residual production as oil shale', () => {
    const from = new Date('2023-12-01'),
      to = new Date('2023-12-02'),
      rows = parseSystem(
        {
          success: true,
          data: {
            real: [
              {
                timestamp: +from / 1000,
                production: 100,
                consumption: 130,
                system_balance: -30,
                production_renewable: 40,
                solar_energy_production: null,
              },
            ],
          },
        },
        from,
        to,
      );
    expect(rows[0]!.values).toMatchObject({
      renewable: 40,
      solar: null,
      wind: null,
      oilShale: null,
      hydro: null,
    });
    expect(+rows[0]!.availableAt).toBeGreaterThan(+rows[0]!.validAt);
  });
  it('parses ENTSO-E quarter-hours and rejects XML entities and invalid positions', () => {
    const xml =
      '<Publication_MarketDocument><TimeSeries><Period><timeInterval><start>2026-12-01T00:00Z</start><end>2026-12-01T01:00Z</end></timeInterval><resolution>PT15M</resolution><Point><position>1</position><price.amount>-5.2</price.amount></Point></Period></TimeSeries></Publication_MarketDocument>';
    const row = parseEntsoePrices(xml, 'SE1')[0]!;
    expect(row.values.price).toBe(-5.2);
    expect(+row.to - +row.validAt).toBe(900000);
    expect(() => parseEntsoePrices('<!DOCTYPE x>' + xml, 'SE1')).toThrow('UNSAFE_XML');
    expect(() => parseEntsoePrices(xml.replace('<position>1', '<position>5'), 'SE1')).toThrow(
      'ENTSOE_POSITION',
    );
  });
  it('covers leap/DST days with contiguous resumable UTC chunks', () => {
    const chunks = collectionChunks(new Date('2024-02-01'), new Date('2024-04-02'));
    expect(chunks).toHaveLength(3);
    expect(chunks[0]!.to).toEqual(chunks[1]!.from);
    expect(chunks.at(-1)!.to.toISOString()).toBe('2024-04-02T00:00:00.000Z');
    const holidays = finnishHolidays(2026);
    expect(holidays.has('2026-12-06')).toBe(true);
    expect(holidays.has('2026-06-20')).toBe(true);
    expect(holidays.has('2026-06-23')).toBe(false);
    const spring = DateTime.fromISO('2026-03-29', { zone: 'Europe/Tallinn' });
    expect(spring.plus({ days: 1 }).diff(spring, 'hours').hours).toBe(23);
  });
});
