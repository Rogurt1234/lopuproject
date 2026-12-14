import { expect, it } from 'vitest';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { indexHeatmapQuerySchema, indexHeatmapSchema } from '../src/api/index-heatmap-types.js';
import { featureSchema } from '../src/api/v4-types.js';
import fixture from '../tests/mocks/data/v38-index-heatmaps.json' with { type: 'json' };
import aggregate from '../tests/mocks/data/v38-map-aggregate.json' with { type: 'json' };
it.each(Object.entries(fixture.variants))(
  'validates every constituent in the %s mock snapshot',
  (_, value) => {
    const parsed = indexHeatmapSchema.parse(value);
    expect(parsed.sectors.flatMap((sector) => sector.symbols)).toHaveLength(
      parsed.constituentCount,
    );
    if (parsed.index === 'sp500')
      expect(
        parsed.sectors.flatMap((sector) => sector.symbols).filter((symbol) => symbol.isTop100),
      ).toHaveLength(100);
  },
);
it('provides an exact canonical index example', () => {
  const endpoint = endpoints.find(
      (row) => row.method === 'get' && row.path === '/markets/heatmap',
    )!,
    model = canonicalModel(endpoint);
  expect(model.schema.parse(fixture.canonicalResponse).data).toEqual(
    model.convert(fixture.response),
  );
});
it('rejects conflicting selectors and unknown indices', () => {
  expect(indexHeatmapQuerySchema.safeParse({ index: 'sp500', universe: 'us' }).success).toBe(false);
  expect(indexHeatmapQuerySchema.safeParse({ index: 'dow' }).success).toBe(false);
});
it('keeps low-zoom aggregates as valid count points', () => {
  expect(featureSchema.parse(aggregate).geometry.type).toBe('Point');
  expect(aggregate.properties.data.count).toBe(2);
});
