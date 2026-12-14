import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { countryPageSchema } from '../src/api/v4-schemas.js';
import { countryArticleIds, countryEventIds } from '../src/services/maps/country-records.js';
import { describeWeather } from '../src/services/weather.js';
import fixture from '../tests/mocks/data/v10-countries.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  mode = config.MOCK_MODE,
  network = vi.fn<typeof fetch>(),
  now = new Date(),
  prefix = 'v10-country-';
let ownerId = '';
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal(
    'fetch',
    network.mockRejectedValue(new Error('Country tests use explicit cache fixtures')),
  );
  await seed();
  await loadFixtures();
  ownerId = (
    await owner
      .post('/api/v1/auth/register')
      .send({
        email: 'v10-country@hommik.test',
        displayName: 'Country test',
        password: 'Country-Test!Cedar_River_5294',
      })
      .expect(201)
  ).body.user.id as string;
  await owner.put('/api/v1/me/preferences').send({ language: 'en' }).expect(200);
}, 60000);
afterAll(async () => {
  await db.article.deleteMany({ where: { id: { startsWith: prefix } } });
  await db.story.deleteMany({ where: { id: { startsWith: prefix } } });
  await db.user.deleteMany({ where: { id: ownerId } });
  await db.apiCache.deleteMany({ where: { key: 'device:feed-revision:user:' + ownerId } });
  config.MOCK_MODE = mode;
  vi.unstubAllGlobals();
  await db.$disconnect();
});
for (const language of ['et', 'en'] as const)
  it('returns localized country presentation in ' + language, async () => {
    const response = await viewerRequest(app)
        .get('/api/v1/countries/FI?language=' + language)
        .expect(200),
      page = countryPageSchema.parse(response.body),
      expected = fixture.presentations[language];
    expect(page).toMatchObject({
      name: expected.name,
      language,
      profile: { capital: expected.capital },
    });
    expect(page.profile.currencies.find((currency) => currency.code === 'EUR')!.name).toBe(
      expected.currency,
    );
    expect(page.profile.languages).toContain(expected.language);
    expect(page.weather.capital).toBe(expected.capital);
    expect(page.weather.description).toBe(expected.weather);
    expect(page.weather.description_en).toBe('Overcast');
    expect(page.indicators.items.find((item) => item.id === 'NY.GDP.MKTP.CD')!.name).toBe(
      expected.gdp,
    );
    expect(page.indicators.items.every((item) => item.values.length === 5)).toBe(true);
  });
it('uses account language unless explicitly overridden and shares upstream cache entries', async () => {
  const before = await db.apiCache.findMany({
    where: { key: { startsWith: 'country:' } },
    select: { key: true, fetchedAt: true },
    orderBy: { key: 'asc' },
  });
  expect((await viewerRequest(app).get('/api/v1/countries/FI').expect(200)).body.language).toBe(
    'et',
  );
  expect((await owner.get('/api/v1/countries/FI').expect(200)).body.language).toBe('en');
  await owner.get('/api/v1/countries/FI?language=ru').expect(400);
  expect(
    await db.apiCache.findMany({
      where: { key: { startsWith: 'country:' } },
      select: { key: true, fetchedAt: true },
      orderBy: { key: 'asc' },
    }),
  ).toEqual(before);
  expect(network).not.toHaveBeenCalled();
  await viewerRequest(app).get('/api/v1/countries/FI?language=de').expect(400);
  await viewerRequest(app).get('/api/v1/countries/FI/timeline?language=de').expect(400);
});
it('filters country before an event ranking cap, retaining secondary-country matches', async () => {
  const ids = Array.from({ length: 202 }, (_, i) => prefix + 'event-' + i),
    capital = await db.gazetteerCity.findFirstOrThrow({
      where: { countryIso2: 'FI', isCapital: true },
    }),
    articles = await db.article.findMany({
      where: { sourceId: { in: ['err-en', 'bbc'] } },
      take: 2,
      select: { id: true },
    });
  await db.story.createMany({
    data: ids.map((id) => ({ id, title: 'Synthetic country-filter fixture' })),
  });
  await db.worldEvent.createMany({
    data: ids.map((id, i) => ({
      id,
      storyId: id,
      title: 'Synthetic country-filter fixture',
      category: 'politics',
      importance: i === 201 ? 1 : 100,
      isBreaking: false,
      location:
        i === 201
          ? { name: capital.name, lat: capital.lat, lon: capital.lon }
          : { name: 'Synthetic country-filter location', lat: 0, lon: 0 },
      countries:
        i === 201
          ? [
              { iso2: 'EE', confidence: 1 },
              { iso2: 'FI', confidence: 0.8 },
            ]
          : [{ iso2: 'US', confidence: 1 }],
      articleIds: i === 201 ? articles.map((row) => row.id) : [],
      outletCount: 2,
      startedAt: now,
      updatedAt: now,
      signature: id,
    })),
  });
  const matching = await countryEventIds('FI', {
    since: new Date(+now - 60000),
    limit: 10,
    order: 'importance',
  });
  expect(matching.map((row) => row.id)).toContain(ids[201]);
  const page = countryPageSchema.parse(
    (await viewerRequest(app).get('/api/v1/countries/FI?language=en').expect(200)).body,
  );
  expect(page.events.map((event) => event.id)).toContain(ids[201]);
  expect(page.events.find((event) => event.id === ids[201])!.location.name).toBe('Helsinki');
  expect(await countryEventIds("FI' OR 1=1 --", { limit: 10, order: 'importance' })).toEqual([]);
});
it('queries half-open UTC ranges correctly through a DST day and localizes timeline article locations', async () => {
  const from = new Date('2026-10-25T00:00:00Z'),
    to = new Date('2026-10-25T03:00:00Z'),
    capital = await db.gazetteerCity.findFirstOrThrow({
      where: { countryIso2: 'FI', isCapital: true },
    }),
    values = [
      {
        suffix: 'first',
        at: '2026-10-25T00:00:00Z',
        countries: [
          { iso2: 'EE', confidence: 1 },
          { iso2: 'FI', confidence: 0.8 },
        ],
      },
      { suffix: 'second', at: '2026-10-25T02:00:00Z', countries: [{ iso2: 'FI', confidence: 1 }] },
      { suffix: 'end-excluded', at: to.toISOString(), countries: [{ iso2: 'FI', confidence: 1 }] },
      {
        suffix: 'other-country',
        at: '2026-10-25T02:30:00Z',
        countries: [{ iso2: 'SE', confidence: 1 }],
      },
    ];
  await db.article.createMany({
    data: values.map((value) => ({
      id: prefix + value.suffix,
      sourceId: 'err-en',
      guid: prefix + value.suffix,
      url: 'https://example.test/' + prefix + value.suffix,
      title: 'Synthetic country timeline fixture',
      summary: 'Explicit integration-test data.',
      publishedAt: new Date(value.at),
      countries: value.countries,
      location: { name: capital.name, lat: capital.lat, lon: capital.lon },
      primaryCountry: value.countries[0]!.iso2,
    })),
  });
  expect((await countryArticleIds('FI', from, to, 10)).map((row) => row.id)).toEqual([
    prefix + 'second',
    prefix + 'first',
  ]);
  const response = await viewerRequest(app)
    .get(
      `/api/v1/countries/FI/timeline?from=${from.toISOString()}&to=${to.toISOString()}&language=en&limit=1`,
    )
    .expect(200);
  expect(response.body).toMatchObject({
    language: 'en',
    truncated: true,
    news: [{ id: prefix + 'second', location: { name: 'Helsinki' } }],
  });
  expect(response.body.news).toHaveLength(1);
  expect(await countryArticleIds("FI' OR 1=1 --", from, to, 10)).toEqual([]);
});
it('provides English text for every supported WMO code and an honest unknown-code label', () => {
  for (const code of [
    0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
    95, 96, 99,
  ])
    expect(describeWeather(code, 'en')).toMatch(/[A-Za-z]/u);
  expect(describeWeather(1000, 'en')).toBe('Unknown');
  expect(describeWeather(0, 'en')).toBe('Clear sky');
  expect(describeWeather(95, 'en')).toBe('Thunderstorm');
});
