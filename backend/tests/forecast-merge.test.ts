import { it, expect, beforeAll } from 'vitest';
import { seedEnergy } from '../src/db/energy-seed.js';
import { tariffCatalog, calculateFinal } from '../src/services/energy.js';
import { defaultEnergy } from '../src/api/energy-types.js';
import { forecastRange } from '../src/services/forecast/read.js';
import { mergeOfficialPrices, completeRange } from '../src/services/forecast/merge.js';
const estimate = {
  from: '2026-12-02T00:00:00.000Z',
  to: '2026-12-02T01:00:00.000Z',
  p10: -40,
  p50: -10,
  p90: 50,
  confidence: 'low' as const,
  modelVersion: 'candidate',
  engine: 'lightgbm' as const,
};
beforeAll(async () => {
  await seedEnergy();
});
it('converts negative forecast spot EUR/MWh into the same dated final tariff and VAT as official prices', async () => {
  const from = '2026-11-30T08:00:00.000Z',
    catalog = await tariffCatalog(new Date(from)),
    network = catalog.networks.find(
      (row) => row.operator === 'elektrilevi' && row.package === 'vork-2',
    )!,
    slot = { from, to: '2026-11-30T09:00:00.000Z', price: -50 };
  const result = calculateFinal(slot, defaultEnergy, network, catalog.components);
  expect(result.finalCentsKwh).toBeCloseTo(4.03124, 8);
  expect(result.breakdown.energy).toBe(-5);
  expect(result.finalCentsKwh).toBeGreaterThan(0);
  const fixed = calculateFinal(
    slot,
    { ...defaultEnergy, contract: 'fixed', fixedPriceCentsKwh: 7 },
    network,
    catalog.components,
  );
  expect(fixed.finalCentsKwh - result.finalCentsKwh).toBeCloseTo(12 * 1.24, 8);
});
it('always overlays official corrections and preserves negative forecast quantiles in the uncovered quarters', () => {
  const rows = mergeOfficialPrices(
    [estimate],
    [{ from: estimate.from, to: '2026-12-02T00:15:00.000Z', price: 12 }],
    new Date(estimate.from),
    new Date(estimate.to),
  );
  expect(rows).toHaveLength(4);
  expect(rows[0]).toMatchObject({
    source: 'official',
    p10: 12,
    p50: 12,
    p90: 12,
    confidence: 'high',
    modelVersion: null,
  });
  expect(
    rows.slice(1).every((row) => row.source === 'forecast' && row.p10 === -40 && row.p50 === -10),
  ).toBe(true);
  expect(completeRange(rows, new Date(estimate.from), new Date(estimate.to))).toBe(true);
});
it('omits invalid model intervals and rejects overlapping market publications', () => {
  const from = new Date(estimate.from),
    to = new Date(estimate.to);
  expect(mergeOfficialPrices([{ ...estimate, p10: 100 }], [], from, to)).toEqual([]);
  expect(() =>
    mergeOfficialPrices(
      [],
      [
        { from: estimate.from, to: estimate.to, price: 1 },
        { from: '2026-12-02T00:15:00.000Z', to: '2026-12-02T00:30:00.000Z', price: 2 },
      ],
      from,
      to,
    ),
  ).toThrow('OVERLAPPING');
});
it('uses Tallinn calendar days rather than assuming a 24-hour forecast day', () => {
  for (const [now, hours] of [
    ['2026-03-28T08:00:00Z', 23],
    ['2026-10-24T08:00:00Z', 25],
  ] as const) {
    const { start, end } = forecastRange(1, new Date(now));
    expect((+end - +start) / 3600000).toBe(hours);
  }
  expect(
    completeRange(
      [
        { from: '2026-12-02T00:00:00Z', to: '2026-12-02T01:00:00Z' },
        { from: '2026-12-02T02:00:00Z', to: '2026-12-02T03:00:00Z' },
      ],
      new Date('2026-12-02T00:00:00Z'),
      new Date('2026-12-02T03:00:00Z'),
    ),
  ).toBe(false);
});
