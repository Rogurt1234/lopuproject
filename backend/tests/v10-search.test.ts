import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { wordSearchScore, searchFold } from '../src/lib/fuzzy-search.js';
import { resetSearchCatalog } from '../src/services/search.js';
import fixture from '../tests/mocks/data/v10-search.json' with { type: 'json' };
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  mode = config.MOCK_MODE,
  network = vi.fn<typeof fetch>();
const id = 'v10-search-article';
let userId = '';
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal('fetch', network.mockRejectedValue(new Error('Search never calls an upstream')));
  await seed();
  await loadFixtures();
  resetSearchCatalog();
  const user = await owner
    .post('/api/v1/auth/register')
    .send({
      email: 'v10-search@hommik.test',
      displayName: 'Search',
      password: 'Search-Test!Cedar_River_5294',
    })
    .expect(201);
  userId = user.body.user.id as string;
  await db.article.create({
    data: {
      id,
      sourceId: 'err-et',
      guid: id,
      url: 'https://news.hommik.test/' + id,
      title: fixture.article.title,
      summary: fixture.article.summary,
      publishedAt: new Date(),
      origin: 'fixture',
      region: 'ee',
      category: 'economy',
    },
  });
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  config.MOCK_MODE = mode;
  if (userId) await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});
it('keeps article aliases and returns all four strictly validated groups without network calls', async () => {
  const r = await owner.get('/api/v1/search').query({ q: 'elektrihind' }).expect(200);
  expect(Object.keys(r.body.groups)).toEqual(fixture.groups);
  expect(r.body.items).toEqual(r.body.groups.articles.items);
  expect(r.body.total).toBe(r.body.groups.articles.total);
  expect(r.body.groups.articles).toMatchObject({ match: 'exact', totalExact: true });
  expect(r.body.items.some((row: { id: string }) => row.id === id)).toBe(true);
  expect(network).not.toHaveBeenCalled();
});
it('finds an article typo through its database trigram index', async () => {
  const r = await owner.get('/api/v1/search').query({ q: fixture.articleTypo }).expect(200);
  expect(r.body.groups.articles.match).toBe('fuzzy');
  expect(r.body.items.some((row: { id: string }) => row.id === id)).toBe(true);
});
it('finds company, country and national-stop spelling mistakes without exposing prices or provider symbols', async () => {
  const stock = await owner.get('/api/v1/search').query({ q: fixture.stockTypo.q }).expect(200);
  expect(
    stock.body.groups.stocks.items.some(
      (row: { symbol: string }) => row.symbol === fixture.stockTypo.symbol,
    ),
  ).toBe(true);
  expect(stock.body.groups.stocks.match).toBe('fuzzy');
  for (const row of stock.body.groups.stocks.items) {
    expect(row).not.toHaveProperty('price');
    expect(row).not.toHaveProperty('providerSymbol');
  }
  const country = await owner.get('/api/v1/search').query({ q: fixture.countryTypo.q }).expect(200);
  expect(
    country.body.groups.countries.items.some(
      (row: { iso2: string }) => row.iso2 === fixture.countryTypo.iso2,
    ),
  ).toBe(true);
  const stop = await owner.get('/api/v1/search').query({ q: fixture.stopTypo.q }).expect(200);
  expect(
    stop.body.groups.stops.items.some(
      (row: { name: string }) => row.name === fixture.stopTypo.name,
    ),
  ).toBe(true);
});
it('preserves Estonian characters, supports Russian letters and selects translated country labels', async () => {
  const et = await owner.get('/api/v1/search').query({ q: 'Põlva' }).expect(200);
  expect(et.body.items.some((row: { id: string }) => row.id === id)).toBe(true);
  await db.article.create({
    data: {
      id: 'v10-search-ru',
      sourceId: 'err-et',
      guid: 'v10-search-ru',
      url: 'https://news.hommik.test/v10-search-ru',
      title: 'ЭЛЕКТРИЧЕСТВО ТАЛЛИННА',
      summary: 'Новости города',
      publishedAt: new Date(),
      origin: 'fixture',
    },
  });
  const ru = await owner.get('/api/v1/search').query({ q: 'электричество' }).expect(200);
  expect(ru.body.items.some((row: { id: string }) => row.id === 'v10-search-ru')).toBe(true);
  const typo = await owner.get('/api/v1/search').query({ q: 'электричство' }).expect(200);
  expect(typo.body.items.some((row: { id: string }) => row.id === 'v10-search-ru')).toBe(true);
  await owner.put('/api/v1/me/preferences').send({ language: 'en' }).expect(200);
  const english = await owner.get('/api/v1/search').query({ q: 'FI' }).expect(200);
  expect(english.body.language).toBe('en');
  expect(
    english.body.groups.countries.items.find((row: { iso2: string }) => row.iso2 === 'FI').name,
  ).toBe('Finland');
  await owner.get('/api/v1/search').query({ q: 'FI', language: 'ru' }).expect(400);
  const estonian = await owner.get('/api/v1/search').query({ q: 'FI', language: 'et' }).expect(200);
  expect(
    estonian.body.groups.countries.items.find((row: { iso2: string }) => row.iso2 === 'FI').name,
  ).toBe('Soome');
});
it('uses inclusive Tallinn dates across the 25-hour DST day and applies source before exact/fuzzy matching', async () => {
  const dates = [
    '2026-10-24T20:59:59.999Z',
    '2026-10-24T21:00:00Z',
    '2026-10-25T21:59:59.999Z',
    '2026-10-25T22:00:00Z',
  ];
  for (const [i, publishedAt] of dates.entries())
    await db.article.create({
      data: {
        id: 'v10-search-date-' + i,
        sourceId: 'err-et',
        guid: 'v10-search-date-' + i,
        url: 'https://news.hommik.test/date-' + i,
        title: 'Sihtotsing elektrivõrk',
        summary: 'Ajapiiride kontroll',
        publishedAt: new Date(publishedAt),
        origin: 'fixture',
      },
    });
  const r = await owner
    .get('/api/v1/search')
    .query({ q: 'Sihtotsing', from: '2026-10-25', to: '2026-10-25', source: 'err-et' })
    .expect(200);
  expect(r.body.items.map((row: { id: string }) => row.id).sort()).toEqual([
    'v10-search-date-1',
    'v10-search-date-2',
  ]);
  const fuzzy = await owner
    .get('/api/v1/search')
    .query({ q: 'Sihtotsng', from: '2026-10-25', to: '2026-10-25', source: 'err-et' })
    .expect(200);
  expect(fuzzy.body.items.map((row: { id: string }) => row.id).sort()).toEqual([
    'v10-search-date-1',
    'v10-search-date-2',
  ]);
  const other = await owner
    .get('/api/v1/search')
    .query({ q: 'Sihtotsing', source: 'bbc' })
    .expect(200);
  expect(other.body.items).toHaveLength(0);
});
it('keeps indexes consistent on edit/delete and treats punctuation/injection as input text', async () => {
  await db.article.update({ where: { id }, data: { title: 'Unrelated orbital observations' } });
  const changed = await owner.get('/api/v1/search').query({ q: 'orbitl' }).expect(200);
  expect(changed.body.items.some((row: { id: string }) => row.id === id)).toBe(true);
  await db.article.delete({ where: { id } });
  const gone = await owner.get('/api/v1/search').query({ q: 'orbitl' }).expect(200);
  expect(gone.body.items.some((row: { id: string }) => row.id === id)).toBe(false);
  for (const q of ['!!!', '" OR 1=1 --', 'Я"; DROP TABLE Article; --'])
    await owner.get('/api/v1/search').query({ q }).expect(200);
  expect(await db.article.count()).toBeGreaterThan(0);
  for (const query of [
    { q: '', limit: 20 },
    { q: 'test', limit: 101 },
    { q: 'test', language: 'de' },
    { q: 'test', from: '2026-02-31' },
  ])
    await owner.get('/api/v1/search').query(query).expect(400);
});
it('folds accents for metadata matching while retaining meaningful typo thresholds', () => {
  expect(searchFold('Õun Šveits Ženja')).toBe('oun sveits zenja');
  expect(wordSearchScore('Trtu', 'Tartu')).toBeGreaterThanOrEqual(0.4);
  expect(wordSearchScore('cat', 'dog')).toBe(0);
  expect(wordSearchScore('Tallinn banana', 'Tallinn bussijaam')).toBe(0);
});
