import { expect, it } from 'vitest';
import { settleSections } from '../src/services/sections.js';
import { AppError } from '../src/lib/errors.js';
it('isolates malformed non-JSON data from the other sections', async () => {
  const sections = await settleSections({
    invalid: async () => ({ value: BigInt(1) }),
    valid: async () => ({ value: 1 }),
  });
  expect(sections.invalid.status).toBe('error');
  expect(sections.valid.status).toBe('ok');
});
it('retains independent fresh and stale panels after a neighbour fails', async () => {
  const sections = await settleSections({
    fresh: async () => ({ items: [1], stale: false }),
    stale: async () => ({ items: [2], stale: true, updatedAt: '2026-12-03T00:00:00Z' }),
    broken: async () => {
      throw new AppError(503, 'NOT_CONFIGURED', 'Missing optional key');
    },
  });
  expect(sections.fresh).toEqual({ status: 'ok', data: { items: [1], stale: false } });
  expect(sections.stale.status).toBe('stale');
  expect(sections.broken).toEqual({
    status: 'error',
    error: { code: 'NOT_CONFIGURED', message: 'Missing optional key' },
  });
});
it('bounds a hanging section without delaying a successful neighbour indefinitely', async () => {
  const sections = await settleSections(
    { hung: () => new Promise<never>(() => {}), good: async () => ({ value: 3 }) },
    20,
  );
  expect(sections.hung.status).toBe('error');
  expect(sections.good.status).toBe('ok');
});
