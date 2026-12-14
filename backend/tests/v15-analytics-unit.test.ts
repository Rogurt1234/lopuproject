import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { normalizeAnalytics, numericCount } from '../src/services/analytics/policy.js';
import { analyticsRange } from '../src/services/analytics/report.js';
import { analyticsBatchSchema } from '../src/api/analytics-types.js';
import { analyticsEndpoints } from '../src/api/v15-analytics.js';
import raw from '../tests/mocks/data/v15-analytics.json' with { type: 'json' };

const batch = (events: unknown[]) => ({ batchId: randomUUID(), consented: true, events });
const event = (occurredAt: string, overrides: Record<string, unknown> = {}) => ({
  ...raw.input.events[0],
  occurredAt,
  ...overrides,
});
it('validates every exact endpoint mock', () => {
  for (const [index, response] of [
    raw.settings,
    raw.enabled,
    raw.deviceSettings,
    raw.accepted,
    raw.ignored,
    raw.trends,
  ].entries())
    analyticsEndpoints[index]!.response!.parse(response);
  analyticsBatchSchema.parse(raw.input);
});
it('reduces exact event times to local dates and merges category-identical observations', () => {
  const result = normalizeAnalytics(
    batch([event('2026-12-03T22:15:00Z'), event('2026-12-04T00:15:00Z', { count: 2 })]),
    new Date('2026-12-04T01:00:00Z'),
  );
  expect(result.buckets).toEqual([
    {
      day: '2026-12-04',
      kind: 'scene.view',
      feature: 'electricity',
      scene: 'electricity',
      count: 3,
    },
  ]);
  expect(result.units).toBe(3);
  expect(JSON.stringify(result.buckets)).not.toContain('T00:15');
});
it.each([
  ['2026-03-29T00:30:00Z', '2026-03-29T01:30:00Z', '2026-03-29'],
  ['2026-10-25T00:30:00Z', '2026-10-25T01:30:00Z', '2026-10-25'],
])('keeps the short/long DST dates as one local bucket: %s', (a, b, day) => {
  const result = normalizeAnalytics(batch([event(a), event(b)]), new Date(Date.parse(b) + 3600000));
  expect(result.buckets).toHaveLength(1);
  expect(result.buckets[0]).toMatchObject({ day, count: 2 });
});
it('rejects old or future event clocks rather than changing the day', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  for (const stamp of ['2026-12-02T10:00:00Z', '2026-12-04T12:06:00Z'])
    expect(() => normalizeAnalytics(batch([event(stamp)]), now)).toThrow(
      expect.objectContaining({ code: 'ANALYTICS_TIME_INVALID' }),
    );
});
it('rejects arbitrary identifying properties and non-enumerated dimensions', () => {
  const valid = event('2026-12-04T00:00:00Z');
  for (const extra of [
    { url: 'https://private.example' },
    { userId: 'person' },
    { title: 'Private calendar' },
    { scene: 'alice-bedroom' },
    { feature: 'AAPL' },
    { kind: 'keyword:health' },
  ])
    expect(analyticsBatchSchema.safeParse(batch([{ ...valid, ...extra }])).success).toBe(false);
  expect(analyticsBatchSchema.safeParse({ ...batch([valid]), deviceId: 'screen' }).success).toBe(
    false,
  );
});
it('bounds batch size, units and requires an explicit consent assertion', () => {
  const valid = event('2026-12-04T00:00:00Z');
  for (const value of [
    batch([]),
    batch(Array.from({ length: 101 }, () => valid)),
    batch(Array.from({ length: 11 }, () => ({ ...valid, count: 100 }))),
    { ...batch([valid]), consented: false },
  ])
    expect(analyticsBatchSchema.safeParse(value).success).toBe(false);
});
it('checks scene/feature relationships and retains non-scene fixed interactions', () => {
  const now = new Date('2026-12-04T01:00:00Z');
  expect(() =>
    normalizeAnalytics(batch([event('2026-12-04T00:00:00Z', { feature: 'markets' })]), now),
  ).toThrow(expect.objectContaining({ code: 'ANALYTICS_SCENE_INVALID' }));
  expect(
    normalizeAnalytics(batch([event('2026-12-04T00:00:00Z', { scene: 'electricity-week' })]), now)
      .units,
  ).toBe(1);
  expect(
    normalizeAnalytics(
      batch([
        event('2026-12-04T00:00:00Z', { kind: 'feature.use', scene: null, feature: 'settings' }),
      ]),
      now,
    ).buckets[0]!.scene,
  ).toBe('');
});
it('validates inclusive calendar ranges across DST and rejects unbounded/future windows', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  expect(analyticsRange('2026-03-28', '2026-03-30', now)).toEqual({
    from: '2026-03-28',
    to: '2026-03-30',
  });
  for (const [from, to] of [
    ['2026-12-05', '2026-12-05'],
    ['2026-12-04', '2026-12-03'],
    ['2024-01-01', '2026-12-04'],
  ])
    expect(() => analyticsRange(from, to, now)).toThrow(
      expect.objectContaining({ code: 'VALIDATION_ERROR' }),
    );
});
it('does not silently round a huge or negative database aggregate', () => {
  expect(numericCount(123n)).toBe(123);
  expect(numericCount(null)).toBe(0);
  for (const count of [-1n, BigInt(Number.MAX_SAFE_INTEGER) + 1n])
    expect(() => numericCount(count)).toThrow(
      expect.objectContaining({ code: 'ANALYTICS_CAPACITY_BOUND' }),
    );
});
