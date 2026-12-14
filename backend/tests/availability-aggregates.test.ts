import { beforeAll, afterEach, expect, it, vi } from 'vitest';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { getPreferences } from '../src/services/preferences.js';
import { onboardingPreview } from '../src/services/onboarding-preview.js';
import { featureCatalog } from '../src/services/catalogs.js';
import * as samples from '../src/services/sample-cache.js';
beforeAll(async () => {
  await seed();
  await loadFixtures();
}, 60000);
afterEach(() => vi.restoreAllMocks());
it('keeps currency usable after the onboarding weather cache read fails', async () => {
  const original = samples.sampleCache;
  vi.spyOn(samples, 'sampleCache').mockImplementation((...args) =>
    args[0].startsWith('weather:')
      ? Promise.reject(new Error('one cache read failed'))
      : original(...args),
  );
  const preview = await onboardingPreview(await getPreferences(), {
    features: { enabled: ['weather', 'currency'] },
  });
  expect(preview.weather).toBeNull();
  expect(preview.sections.weather.status).toBe('error');
  expect(preview.currency).not.toBeNull();
  expect(preview.sections.currency.status).toBe('ok');
});
it('keeps the catalog and its other samples after an individual sample read fails', async () => {
  const original = samples.sampleCache;
  vi.spyOn(samples, 'sampleCache').mockImplementation((...args) =>
    args[0].startsWith('weather:')
      ? Promise.reject(new Error('one cache read failed'))
      : original(...args),
  );
  const catalog = await featureCatalog();
  expect(catalog.features.length).toBeGreaterThan(5);
  expect(catalog.sections.weather!.status).toBe('error');
  expect(catalog.sections.currency!.status).toBe('ok');
});
