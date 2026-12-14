import { expect, it } from 'vitest';
import type { SourceQualitySample } from '@prisma/client';
import { sourceQuality, type QualityDescriptor } from '../src/services/quality/metrics.js';
import { assertPlausiblePrices, assertPlausibleWeather } from '../src/services/quality/policy.js';
import { parseFeedObserved } from '../src/services/news.js';
import { qualityEndpoints } from '../src/api/v13-quality.js';
import fixture from '../tests/mocks/data/v13-quality.json' with { type: 'json' };

const now = new Date('2026-12-04T00:00:00Z'),
  hour = 3600000;
const descriptor: QualityDescriptor = {
  id: 'rss-test',
  name: 'Test',
  kind: 'rss',
  available: true,
  paused: false,
  silentAfterHours: 3,
};
const sample = (
  ago: number,
  overrides: Partial<SourceQualitySample> = {},
): SourceQualitySample => ({
  id: 's' + ago,
  sourceId: descriptor.id,
  origin: 'real',
  observedAt: new Date(+now - ago * hour),
  itemCount: 2,
  inputCount: 20,
  invalidCount: 0,
  duplicateCount: 0,
  parseError: false,
  success: true,
  newestItemAt: new Date(+now - ago * hour),
  implausible: false,
  errorCode: null,
  ...overrides,
});
it('validates every exact response fixture', () => {
  for (const [index, value] of [fixture.summary, fixture.alerts, fixture.acknowledged].entries())
    qualityEndpoints[index]!.response!.parse(value);
});
it('requires history rather than inventing a baseline or parse denominator', () => {
  const report = sourceQuality(
    descriptor,
    [sample(0, { parseError: null, inputCount: null, invalidCount: null, duplicateCount: null })],
    24,
    now,
  );
  expect(report.metrics.baselineItemsPerHour).toBeNull();
  expect(report.metrics.parseErrorRate).toBeNull();
  expect(report.metrics.duplicateRate).toBeNull();
  expect(report.issues).toEqual([]);
});
it('compares a new-item flood with the seven-day mean including zero hours', () => {
  const rows = Array.from({ length: 28 }, (_, i) => sample(2 + i * 6, { itemCount: 6 }));
  const report = sourceQuality(descriptor, [...rows, sample(0, { itemCount: 30 })], 24, now);
  expect(report.issues).toContain('flood');
  expect(report.metrics.itemsLastHour).toBe(30);
  expect(report.metrics.baselineItemsPerHour).toBeCloseTo(168 / 163);
});
it('ignores future samples and does not include them in a backtest baseline', () => {
  expect(sourceQuality(descriptor, [sample(-1, { itemCount: 9999 })], 24, now).state).toBe(
    'unobserved',
  );
});
it('warns about a three-hour silence only after observing the source long enough', () => {
  expect(sourceQuality(descriptor, [sample(4)], 24, now).issues).toContain('silent');
  expect(sourceQuality(descriptor, [sample(2, { itemCount: 0 })], 24, now).issues).not.toContain(
    'silent',
  );
});
it('does not turn a deliberate pause or an on-demand/static source into a silence incident', () => {
  const rows = [sample(24, { itemCount: 0, implausible: true, success: false })];
  expect(sourceQuality({ ...descriptor, paused: true }, rows, 24, now)).toMatchObject({
    state: 'paused',
    issues: [],
  });
  expect(
    sourceQuality({ ...descriptor, silentAfterHours: null }, [sample(24)], 24, now).issues,
  ).not.toContain('silent');
});
it('uses response and entry denominators separately and flags actual within-response duplicates', () => {
  const rows = Array.from({ length: 5 }, (_, i) =>
    sample(i / 10, { parseError: i === 0, inputCount: 100, invalidCount: 10, duplicateCount: 81 }),
  );
  const report = sourceQuality(descriptor, rows, 24, now);
  expect(report.metrics).toMatchObject({
    parseErrorRate: 0.2,
    invalidItemRate: 0.1,
    duplicateRate: 0.9,
  });
  expect(report.issues).toEqual(expect.arrayContaining(['parse-errors', 'duplicates']));
});
it('keeps an implausible-value incident open through network failure and resolves it after valid data', () => {
  const rows = [sample(2, { implausible: true, success: false }), sample(1, { success: false })];
  expect(sourceQuality(descriptor, rows, 24, now).state).toBe('critical');
  expect(sourceQuality(descriptor, [...rows, sample(0)], 24, now).issues).not.toContain(
    'implausible',
  );
});
it.each([-1000, -600, -1, 0, 5000, 10000])(
  'preserves negative prices and spikes within the documented guard: %s',
  (price) => {
    expect(() => assertPlausiblePrices([price])).not.toThrow();
  },
);
it.each([-1001, 10001, Infinity, NaN])(
  'rejects an impossible price without clamping it: %s',
  (price) => {
    expect(() => assertPlausiblePrices([price])).toThrow(
      expect.objectContaining({ code: 'DATA_QUALITY_REJECTED' }),
    );
  },
);
const weather = () => ({
  current: {
    temperature_2m: -5,
    apparent_temperature: -9,
    wind_speed_10m: 5,
    wind_direction_10m: 180,
    precipitation: 0,
  },
  hourly: { time: [1], temperature_2m: [-5], precipitation_probability: [20], weather_code: [3] },
  daily: {
    time: [1],
    temperature_2m_min: [-10],
    temperature_2m_max: [0],
    precipitation_sum: [1],
    weather_code: [3],
    sunrise: [1],
    sunset: [2],
  },
});
it('accepts a realistic winter response', () =>
  expect(() => assertPlausibleWeather(weather())).not.toThrow());
it.each([
  'temperature',
  'wind',
  'direction',
  'rain',
  'probability',
  'inverted-range',
  'unequal-arrays',
] as const)('rejects implausible weather: %s', (kind) => {
  const data = weather();
  if (kind === 'temperature') data.current.temperature_2m = 200;
  if (kind === 'wind') data.current.wind_speed_10m = -1;
  if (kind === 'direction') data.current.wind_direction_10m = 400;
  if (kind === 'rain') data.current.precipitation = -1;
  if (kind === 'probability') data.hourly.precipitation_probability = [101];
  if (kind === 'inverted-range') data.daily.temperature_2m_min = [10];
  if (kind === 'unequal-arrays') data.hourly.weather_code = [];
  expect(() => assertPlausibleWeather(data)).toThrow(
    expect.objectContaining({ code: 'DATA_QUALITY_REJECTED' }),
  );
});
it('measures invalid entries and same-response repeats before deduplication', async () => {
  const item =
    '<item><title>A new scientific discovery</title><link>https://example.test/a</link><guid>one</guid></item>';
  const result = await parseFeedObserved(
    '<rss version="2.0"><channel><title>T</title>' +
      item +
      item +
      '<item><title>Invalid</title><link>javascript:x</link></item></channel></rss>',
    'test',
  );
  expect(result).toMatchObject({ inputCount: 3, invalidCount: 1, duplicateCount: 1 });
  expect(result.items).toHaveLength(1);
});
