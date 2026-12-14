import { describe, it, expect } from 'vitest';
import { DateTime } from 'luxon';
import { cheapestWindow, type PriceSlot } from '../src/services/electricity.js';
import { dayRange } from '../src/lib/time.js';
const slots = (prices: number[], minutes = 60, start = '2026-11-29T00:00:00Z'): PriceSlot[] =>
  prices.map((price, index) => ({
    from: new Date(Date.parse(start) + index * minutes * 60_000).toISOString(),
    to: new Date(Date.parse(start) + (index + 1) * minutes * 60_000).toISOString(),
    price,
  }));
describe('cheapest consecutive elapsed-hour window', () => {
  it('selects the cheapest three hours and keeps negative prices', () => {
    const data = slots([40, 20, -10, -20, -30, 50]);
    expect(cheapestWindow(data, 3)).toEqual({
      hours: 3,
      from: data[2]!.from,
      to: data[4]!.to,
      avgPrice: -20,
    });
  });
  it('supports quarter hours and resolves ties to the earliest window', () => {
    const data = slots(Array(16).fill(5) as number[], 15);
    expect(cheapestWindow(data, 3)).toEqual({
      hours: 3,
      from: data[0]!.from,
      to: data[11]!.to,
      avgPrice: 5,
    });
  });
  it('does not bridge missing or overlapping slots', () => {
    const data = slots([1, 1, 1, 1]);
    data.splice(1, 1);
    expect(cheapestWindow(data, 3)).toBeNull();
    const overlap = slots([1, 1]);
    overlap[1]!.from = overlap[0]!.from;
    expect(cheapestWindow(overlap, 2)).toBeNull();
  });
  it('rejects invalid durations and insufficient data', () => {
    for (const hours of [0, -1, NaN, Infinity])
      expect(cheapestWindow(slots([1]), hours)).toBeNull();
    expect(cheapestWindow([], 3)).toBeNull();
    expect(cheapestWindow(slots([1, 2]), 3)).toBeNull();
  });
  it('weights mixed slot durations by time', () => {
    const data = [...slots([10, 10], 15), ...slots([40], 60, '2026-11-29T00:30:00Z')];
    expect(cheapestWindow(data, 1.5)?.avgPrice).toBe(30);
  });
  it('uses Tallinn boundaries over spring and autumn DST changes', () => {
    const spring = dayRange(
      'today',
      DateTime.fromISO('2026-03-29T12:00:00', { zone: 'Europe/Tallinn' }),
    );
    const autumn = dayRange(
      'today',
      DateTime.fromISO('2026-10-25T12:00:00', { zone: 'Europe/Tallinn' }),
    );
    expect((spring.end.getTime() - spring.start.getTime()) / 3600_000).toBe(23);
    expect((autumn.end.getTime() - autumn.start.getTime()) / 3600_000).toBe(25);
    const data = slots(Array(100).fill(1) as number[], 15, autumn.start.toISOString());
    expect(
      Date.parse(cheapestWindow(data, 3)!.to) - Date.parse(cheapestWindow(data, 3)!.from),
    ).toBe(3 * 3600_000);
  });
  it('matches exhaustive search across deterministic price series', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const values = Array.from(
          { length: 96 },
          (_, index) => ((index * 7919 + seed * 31) % 199) - 99,
        ),
        data = slots(values, 15);
      for (const hours of [1, 3, 6, 24]) {
        const size = hours * 4;
        const minimum = Math.min(
          ...values
            .slice(0, 97 - size)
            .map((_, i) => values.slice(i, i + size).reduce((a, b) => a + b, 0) / size),
        );
        expect(cheapestWindow(data, hours)?.avgPrice).toBeCloseTo(minimum, 9);
      }
    }
  });
});
