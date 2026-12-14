import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { localizedPlace } from '../src/services/place-names.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  mode = config.MOCK_MODE;
beforeAll(async () => {
  config.MOCK_MODE = true;
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  config.MOCK_MODE = mode;
  await db.$disconnect();
});
it('localizes country names from the gazetteer without moving coordinates', async () => {
  for (const [iso2, et] of [
    ['LB', 'Liibanon'],
    ['PH', 'Filipiinid'],
  ]) {
    const c = await db.gazetteerCountry.findUniqueOrThrow({ where: { iso2 } }),
      p = { name: c.nameEn, lat: c.lat, lon: c.lon };
    expect(await localizedPlace(p, 'et')).toEqual({ ...p, name: et });
    expect(await localizedPlace(p, 'en')).toEqual(p);
  }
});
it('returns explicit and default event languages with localized nested locations', async () => {
  const en = await viewerRequest(app).get('/api/v1/events?language=en').expect(200),
    et = await viewerRequest(app).get('/api/v1/events').expect(200),
    unsupported = await viewerRequest(app).get('/api/v1/events?language=ru').expect(400);
  const kyiv = en.body.events.find(
    (e: { location: { name: string } }) => e.location.name === 'Kyiv',
  );
  expect(kyiv).toBeTruthy();
  expect(et.body.events.find((e: { id: string }) => e.id === kyiv.id).location.name).toBe('Kiiev');
  expect(unsupported.body.error.code).toBe('VALIDATION_ERROR');
  await viewerRequest(app).get('/api/v1/events?language=de').expect(400);
  const script = await viewerRequest(app)
    .get('/api/v1/events/' + kyiv.id + '/briefing?language=et')
    .expect(200);
  expect(script.body.language).toBe('et');
  expect(script.body.steps[0].text).toContain('Kiiev');
  const ids = new Set((await db.article.findMany({ select: { id: true } })).map((a) => a.id));
  for (const step of script.body.steps)
    for (const id of step.articleIds) expect(ids.has(id)).toBe(true);
});
