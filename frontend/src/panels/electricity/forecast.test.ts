import { describe, expect, it } from 'vitest';
import { axisTicks, isNightTariff } from './axis';

describe('axisTicks', () => {
  it('uses round steps through zero instead of the raw minimum', () => {
    expect(axisTicks(-1.3, 14.2)).toEqual([-5, 0, 5, 10, 15]);
    expect(axisTicks(0, 9.4)).toEqual([0, 5, 10]);
  });
  it('covers a range that is all above zero from zero', () => {
    const ticks = axisTicks(3.2, 7.9);
    expect(ticks[0]).toBe(0);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(7.9);
  });
});

describe('isNightTariff', () => {
  it('is night 22–07 in winter time on weekdays', () => {
    expect(isNightTariff(Date.parse('2026-12-14T20:30:00Z'))).toBe(true); // Mon 22:30 EET
    expect(isNightTariff(Date.parse('2026-12-14T04:30:00Z'))).toBe(true); // Mon 06:30 EET
    expect(isNightTariff(Date.parse('2026-12-14T05:30:00Z'))).toBe(false); // Mon 07:30 EET
    expect(isNightTariff(Date.parse('2026-12-14T19:30:00Z'))).toBe(false); // Mon 21:30 EET
  });
  it('is night 23–08 in summer time on weekdays', () => {
    expect(isNightTariff(Date.parse('2026-06-15T19:30:00Z'))).toBe(false); // Mon 22:30 EEST
    expect(isNightTariff(Date.parse('2026-06-15T20:30:00Z'))).toBe(true); // Mon 23:30 EEST
    expect(isNightTariff(Date.parse('2026-06-15T04:30:00Z'))).toBe(true); // Mon 07:30 EEST
  });
  it('is night all weekend', () => {
    expect(isNightTariff(Date.parse('2026-12-12T10:00:00Z'))).toBe(true); // Sat noon
    expect(isNightTariff(Date.parse('2026-12-13T12:00:00Z'))).toBe(true); // Sun
  });
});
