import { describe, expect, it } from 'vitest';
import { levelsOf, toCents } from './electricity';

describe('electricity levels', () => {
  it('converts EUR/MWh to cents per kWh', () => {
    expect(toCents(123.4)).toBeCloseTo(12.34);
  });

  it('colours each price relative to the day in thirds', () => {
    const day = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const level = levelsOf(day);
    expect(day.map(level)).toEqual(['cheap', 'cheap', 'cheap', 'mid', 'mid', 'mid', 'dear', 'dear', 'dear']);
  });
});
