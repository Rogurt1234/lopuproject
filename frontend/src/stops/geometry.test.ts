import { describe, expect, it } from 'vitest';
import { boundsAround, walkingRadiusMeters, walkingRing } from './geometry';

describe('walking rings', () => {
  it('reach 4.8 km/h along streets: five minutes is about 308 m in a straight line', () => {
    expect(Math.round(walkingRadiusMeters(5))).toBe(308);
    expect(Math.round(walkingRadiusMeters(10))).toBe(615);
  });

  it('is a closed ring around the point at that distance', () => {
    const ring = walkingRing(59.437, 24.7536, 10);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    const north = ring[0] ?? [0, 0];
    // Northward: about 615 m is about 0.0055 degrees of latitude.
    expect(north[1] - 59.437).toBeCloseTo(0.00553, 4);
  });
});

describe('bounds', () => {
  it('pads a single stop to a street-level view and is empty without stops', () => {
    expect(boundsAround([{ lat: 59, lon: 24 }])).toEqual([23.996, 58.996, 24.004, 59.004]);
    expect(boundsAround([])).toBeNull();
  });
});
