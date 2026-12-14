import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import countries from '../prisma/data/gazetteer-countries.json' with { type: 'json' };
import cities from '../prisma/data/gazetteer-cities.json' with { type: 'json' };
import { createGeotagger, GEOTAG_VERSION } from '../src/services/geotagging.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { outletId } from '../src/services/news-ranking.js';
const tag = createGeotagger(countries, cities);
const cases: readonly [string, string | null][] = [
  ['Эстония закрыла границу с Россией', 'EE'],
  ['Россия заявила о санкциях против Эстонии', 'RU'],
  ['Украина подписала соглашение с Финляндией', 'UA'],
  ['Москва заявила о переговорах с Эстонией', 'RU'],
  ['Таллин объявил об открытии границы с Россией', 'EE'],
  ['Грузия подписала соглашение с Турцией', 'GE'],
  ['В Иордании прошли выборы', 'JO'],
  ['Майкл Джордан представил кроссовки', null],
  ['Джордж Вашингтон: новая биография', null],
  ['Дензел Вашингтон получил награду', null],
  ['В Киеве открылся новый музей', 'UA'],
  ['В Таллине открылся новый музей', 'EE'],
  ['В Таллинне открылся новый музей', 'EE'],
  ['В Хельсинки прошёл саммит', 'FI'],
  ['В Финляндии прошли выборы', 'FI'],
  ['В Латвии прошли выборы', 'LV'],
  ['В Литве прошли выборы', 'LT'],
  ['В Германии прошли выборы', 'DE'],
  ['Во Франции прошли выборы', 'FR'],
  ['В Японии начались учения', 'JP'],
  ['В Китае начались учения', 'CN'],
  ['На Филиппинах начался тайфун', 'PH'],
  ['В Нидерландах прошли выборы', 'NL'],
  ['США объявили новые санкции', 'US'],
  ['В ОАЭ начались переговоры', 'AE'],
  ['В Турции произошло землетрясение', 'TR'],
  ['В Чаде прошли выборы', 'TD'],
  ['Чад Мюррей получил роль', null],
  ['В Израиле прошли выборы', 'IL'],
  ['В Палестине открыли больницу', 'PS'],
  ['Великобритания отвергла предложение России', 'GB'],
  ['Украинские учёные представили исследование', 'UA'],
  ['Эстонские учёные представили исследование', 'EE'],
  ['Российская делегация прибыла на переговоры', 'RU'],
  ['В Канаде прошли выборы', 'CA'],
  ['В Бразилии прошли выборы', 'BR'],
];
for (const [title, iso2] of cases)
  it('Russian primary geography: ' + title, () => expect(tag(title, '').primaryCountry).toBe(iso2));
it('retains the actor and secondary country and capital metonyms', () => {
  const result = tag(cases[0]![0], 'Москва сообщила о решении России.');
  expect(result.primaryCountry).toBe('EE');
  expect(result.mentionedCountries.map((c) => c.iso2)).toContain('RU');
  expect(tag('Москва заявила о санкциях', '').location!.name).toBe('Russia');
  expect(GEOTAG_VERSION).toBe(3);
  expect(['err-et', 'err-en', 'err-ru'].map(outletId)).toEqual(['err', 'err', 'err']);
  expect(outletId('postimees-ru')).toBe('postimees');
  expect(outletId('delfi-ru')).toBe('delfi');
});
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173');
let userId = '';
const mode = config.MOCK_MODE;
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('No external request in language tests')),
  );
  await seed();
  await loadFixtures();
  const r = await owner
    .post('/api/v1/auth/register')
    .send({
      email: 'v10-russian@hommik.test',
      displayName: 'Русский',
      password: 'Russian!Test_River_Cedar_8426',
    })
    .expect(201);
  userId = r.body.user.id as string;
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  config.MOCK_MODE = mode;
  if (userId) await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});
it('rejects retired interface selectors while retaining disabled source rows and raw geography', async () => {
  await owner.put('/api/v1/me/preferences').send({ language: 'ru' }).expect(400);
  await owner.get('/api/v1/cities?language=ru').expect(400);
  await owner.get('/api/v1/events?language=ru').expect(400);
  const rows = await db.newsSource.findMany({ where: { language: 'ru' } });
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((row) => !row.active)).toBe(true);
  for (const sort of ['top', 'latest']) {
    const response = await owner.get('/api/v1/news?sort=' + sort + '&limit=100').expect(200);
    expect(response.body.items.length).toBeGreaterThan(0);
    expect(
      response.body.items.every(
        (a: { source: string }) => !rows.some((row) => row.id === a.source),
      ),
    ).toBe(true);
  }
});
it('invalidates a cached public ranking when an outlet becomes unavailable', async () => {
  const first = await owner.get('/api/v1/news?sort=top&limit=1').expect(200),
    source = first.body.items[0].source as string;
  await db.newsSource.update({ where: { id: source }, data: { active: false } });
  try {
    const next = await owner.get('/api/v1/news?sort=top&limit=100').expect(200);
    expect(next.body.items.every((article: { source: string }) => article.source !== source)).toBe(
      true,
    );
    if (first.body.nextCursor)
      await owner.get('/api/v1/news').query({ cursor: first.body.nextCursor }).expect(400);
  } finally {
    await db.newsSource.update({ where: { id: source }, data: { active: true } });
  }
});
it('falls back to Estonian for retired Accept-Language values and honors an explicit English selector', async () => {
  const anonymous = await request(app)
    .get('/api/v1/auth/me')
    .set('Accept-Language', 'ru')
    .expect(401);
  expect(anonymous.body.error.code).toBe('AUTH_REQUIRED');
  const en = await owner
    .get('/api/v1/catalog/i18n?language=en')
    .set('Accept-Language', 'ru')
    .expect(200);
  expect(en.body.language).toBe('en');
  expect(en.body.messages['status.online']).toBe('Online');
});
