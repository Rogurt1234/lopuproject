import { expect, it } from 'vitest';
import { screenSchema, screenQuerySchema } from '../src/api/screen-types.js';
import { screenSectionIds, screenUpdatedSchema } from '../src/api/screen-stream-types.js';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import fixture from '../tests/mocks/data/v38-screen.json' with { type: 'json' };
it.each(['desktop', 'portrait', 'landscape', 'mobile'])(
  'validates the %s layout with all ten typed sections',
  (layout) => {
    const response = screenSchema.parse({ ...fixture.response, layout });
    expect(Object.keys(response.sections).sort()).toEqual([...screenSectionIds].sort());
  },
);
it('validates the exact canonical snapshot and private invalidation event', () => {
  const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/screen')!,
    model = canonicalModel(endpoint);
  expect(model.schema.parse(fixture.canonicalResponse).data).toEqual(
    model.convert(fixture.response),
  );
  expect(screenUpdatedSchema.parse(fixture.event).sectionIds).toContain('electricity');
});
it('rejects unknown layouts and untyped section bodies', () => {
  expect(screenQuerySchema.safeParse({ layout: 'television' }).success).toBe(false);
  const value = structuredClone(fixture.response);
  Object.assign(value.sections.weather, { data: { invented: 1 } });
  expect(screenSchema.safeParse(value).success).toBe(false);
});
