import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { localizedSector, SECTORS } from '../src/lib/market-sectors.js';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { config } from '../src/config.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  mode = config.MOCK_MODE,
  network = vi.fn<typeof fetch>();
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal('fetch', network.mockRejectedValue(new Error('Cached translation must not fetch')));
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  config.MOCK_MODE = mode;
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('provides all sector translations, stable IDs, aliases and an explicit other label', () => {
  for (const [id, names] of Object.entries(SECTORS))
    for (const language of ['et', 'en'] as const) {
      const result = localizedSector(names.en, language);
      expect(result.sectorId).toBe(id);
      expect(result.sector).toBe(names[language]);
    }
  expect(localizedSector('Banks', 'et').sector).toBe('Finantssektor');
  expect(localizedSector('New unknown industry', 'en').sector).toBe('Other');
});
it('localizes profile and heatmap labels without changing grouping identity or fetching again', async () => {
  for (const language of ['et', 'en'] as const) {
    const profile = await viewerRequest(app)
      .get('/api/v1/markets/LHV1T/profile?language=' + language)
      .expect(200);
    expect(profile.body.sector).toBe(profile.body.sectorNames[language]);
    expect(profile.body.sectorId).toBeTypeOf('string');
    const map = await viewerRequest(app)
      .get('/api/v1/markets/heatmap?universe=us&language=' + language)
      .expect(200);
    for (const group of map.body.sectors) {
      expect(group.sector).toBe(group.sectorNames[language]);
      expect(group.sectorId).toBeTypeOf('string');
    }
  }
  await viewerRequest(app).get('/api/v1/markets/LHV1T/profile?language=de').expect(400);
  expect(network).not.toHaveBeenCalled();
});
