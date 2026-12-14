import { it, expect } from 'vitest';
import type { Experiment } from '@prisma/client';
import { experimentEndpoints } from '../src/api/v18-experiments.js';
import { experimentInput, experimentEvent } from '../src/api/experiment-types.js';
import {
  assignVariant,
  experimentLedgerKey,
  wilsonMetric,
} from '../src/services/experiments/policy.js';
import { experimentRange } from '../src/services/experiments/results.js';
import raw from '../tests/mocks/data/v18-experiments.json' with { type: 'json' };
const row: Experiment = {
  ...raw.input,
  id: 'unit-example',
  origin: 'real',
  salt: 'unit-salt',
  status: 'running',
  revision: 2,
  startsAt: new Date(raw.input.startsAt),
  endsAt: new Date(raw.input.endsAt),
  createdAt: new Date(),
  updatedAt: new Date(),
};
it('validates exact fixtures for all eight endpoints and strict request examples', () => {
  [
    raw.list,
    raw.created,
    raw.patched,
    raw.results,
    raw.assignments,
    raw.receipt,
    raw.deviceAssignments,
    raw.receipt,
  ].forEach((value, i) => experimentEndpoints[i]!.response!.parse(value));
  experimentInput.parse(raw.input);
  experimentEvent.parse(raw.event);
  experimentEndpoints[2]!.body!.parse(raw.patch);
  for (const key of ['duplicateReceipt', 'ignoredReceipt'] as const)
    experimentEndpoints[5]!.response!.parse(raw[key]);
});
it.each([
  { variants: [raw.input.variants[0], raw.input.variants[0]] },
  { variants: raw.input.variants.map((v) => ({ ...v, weightBps: 4000 })) },
  { variants: raw.input.variants.map((v) => ({ ...v, sceneOrder: ['news', 'news'] })) },
  { variants: raw.input.variants.map((v) => ({ ...v, durationSec: 20 })) },
  { kind: 'scene_duration' },
  { endsAt: raw.input.startsAt },
  { endsAt: '2027-01-30T00:00:00Z' },
  { key: 'unsafe/key' },
  { title: { et: 'hello' } },
  { subject: 'some-user' },
])('rejects invalid experiment definition %j', (change) => {
  expect(experimentInput.safeParse({ ...raw.input, ...change }).success).toBe(false);
});
it('accepts bounded duration variants and rejects arbitrary event dimensions', () => {
  experimentInput.parse({
    ...raw.input,
    kind: 'scene_duration',
    variants: raw.input.variants.map((v) => ({ ...v, sceneOrder: null, durationSec: 20 })),
  });
  expect(experimentEvent.safeParse({ ...raw.event, variantId: 'a' }).success).toBe(false);
  expect(experimentEvent.safeParse({ ...raw.event, url: 'https://example.com' }).success).toBe(
    false,
  );
});
it('assigns reproducibly and approximately weights a large deterministic population', () => {
  let a = 0;
  for (let i = 0; i < 10000; i++) {
    const actor = { userId: 'participant-' + i },
      variant = assignVariant(row, actor);
    expect(assignVariant(row, actor)).toEqual(variant);
    if (variant.id === 'a') a++;
  }
  expect(a).toBeGreaterThan(4800);
  expect(a).toBeLessThan(5200);
  const uneven = {
    ...row,
    variants: raw.input.variants.map((v) => ({ ...v, weightBps: v.id === 'a' ? 1000 : 9000 })),
  };
  let small = 0;
  for (let i = 0; i < 5000; i++)
    if (assignVariant(uneven, { userId: 'participant-' + i }).id === 'a') small++;
  expect(small).toBeGreaterThan(400);
  expect(small).toBeLessThan(600);
});
it('isolates HMAC ledgers across days, experiments, origin, users and ownership generations', () => {
  const actor = { userId: 'private-person', device: { id: 'private-screen', generation: 1 } },
    day = '2026-12-04',
    key = experimentLedgerKey(row, actor, day);
  const keys = [
    key,
    experimentLedgerKey(row, actor, '2026-12-05'),
    experimentLedgerKey({ ...row, salt: 'new-experiment' }, actor, day),
    experimentLedgerKey({ ...row, origin: 'fixture' }, actor, day),
    experimentLedgerKey(row, { userId: 'other' }, day),
    experimentLedgerKey(row, { ...actor, device: { ...actor.device, generation: 2 } }, day),
  ];
  expect(new Set(keys).size).toBe(keys.length);
  expect(key).toMatch(/^[a-f0-9]{64}$/);
  expect(key).not.toContain('private');
  expect(assignVariant(row, actor)).toEqual(assignVariant(row, { ...actor, userId: 'new-owner' }));
});
it('matches hand-calculated Wilson95% bounds and handles zero/full successes', () => {
  const fifty = wilsonMetric('a', 100, 50);
  expect(fifty.conversionRate).toBe(0.5);
  expect(fifty.confidence95!.low).toBeCloseTo(0.40383153, 7);
  expect(fifty.confidence95!.high).toBeCloseTo(0.59616847, 7);
  expect(wilsonMetric('a', 0, 0)).toMatchObject({
    conversionRate: null,
    confidence95: null,
    sufficientSample: false,
  });
  expect(wilsonMetric('a', 10, 0).confidence95!.low).toBeCloseTo(0, 12);
  expect(wilsonMetric('b', 10, 10).confidence95!.high).toBeCloseTo(1, 12);
  expect(wilsonMetric('b', 30, 1).sufficientSample).toBe(true);
});
it.each([
  [-1, 0],
  [1, 2],
  [1, -1],
  [0.5, 0],
  [Number.MAX_SAFE_INTEGER + 1, 0],
])('rejects impossible sample counts %s/%s', (n, k) =>
  expect(() => wilsonMetric('a', n, k)).toThrow(),
);
it('uses UTC days across both DST transitions without inventing hourly denominators', () => {
  expect(experimentRange({}, new Date('2026-03-29T00:30:00Z')).to).toBe('2026-03-29');
  expect(experimentRange({}, new Date('2026-10-25T01:30:00Z')).to).toBe('2026-10-25');
  expect(experimentRange({ from: '2026-03-01', to: '2026-03-31' }, new Date('2026-04-01'))).toEqual(
    { from: '2026-03-01', to: '2026-03-31' },
  );
});
it.each([
  { from: '2020-01-01' },
  { from: '2026-12-05', to: '2026-12-04' },
  { from: '2026-10-01', to: '2026-12-04' },
  { to: '2027-01-01' },
  { from: '2026-02-30' },
])('rejects invalid/expired result ranges %j', (value) =>
  expect(() => experimentRange(value, new Date('2026-12-04'))).toThrow(),
);
