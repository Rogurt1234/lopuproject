import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomBytes, randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { tokenHash } from '../src/services/account-security.js';
import { defaultPreferences, persistPreferences } from '../src/services/preferences.js';
import { UI_LOCALES } from '../src/lib/ui-locale.js';
import { interfaceBundle } from '../src/services/i18n.js';
import { describeWeather } from '../src/services/weather.js';
import { closeStreams } from '../src/services/stream.js';
import { feedHealth } from '../src/services/feed-health.js';
import { endpoints } from '../src/api/schemas.js';
import { flushActivity } from '../src/services/activity-sketch.js';
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173');
const mode = config.MOCK_MODE,
  network = vi.fn<typeof fetch>();
let userId = '';
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal(
    'fetch',
    network.mockRejectedValue(new Error('Language tests use explicit fixtures only')),
  );
  await seed();
  await loadFixtures();
  const row = await db.user.create({
    data: {
      email: randomUUID() + '@language.test',
      displayName: 'Language test',
      passwordHash: randomBytes(32).toString('hex'),
    },
  });
  userId = row.id;
  await persistPreferences(userId, await defaultPreferences());
  const token = randomBytes(32).toString('hex');
  await db.session.create({
    data: { id: tokenHash(token), userId, expiresAt: new Date(Date.now() + 3600000) },
  });
  owner.set('Cookie', 'hommik_session=' + token);
}, 60000);
afterAll(async () => {
  closeStreams();
  await flushActivity();
  config.MOCK_MODE = mode;
  vi.unstubAllGlobals();
  if (userId) await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});
it('publishes identical complete catalogues in exactly Estonian and English', () => {
  expect(UI_LOCALES).toEqual(['et', 'en']);
  const et = interfaceBundle('et'),
    en = interfaceBundle('en');
  expect(Object.keys(et.coverage.locales).sort()).toEqual(['en', 'et']);
  expect(Object.keys(et.messages).sort()).toEqual(Object.keys(en.messages).sort());
  expect(et.coverage.complete).toBe(true);
  expect(en.coverage.complete).toBe(true);
  expect(et.messages['settings.fields.energy.package.label']).toBe('Võrgupakett');
  expect(describeWeather(0, 'et')).toBe('Selge');
  expect(describeWeather(0, 'en')).toBe('Clear sky');
});
it('rejects removed language choices before querying upstreams or changing preferences', async () => {
  for (const language of ['ru', 'lv', 'lt', 'fi']) {
    await owner.put('/api/v1/me/preferences').send({ language }).expect(400);
    await owner.put('/api/v1/me/preferences').send({ display: { language } }).expect(400);
    await owner.put('/api/v1/onboarding/steps/display').send({ data: { language } }).expect(400);
    await owner.get('/api/v1/i18n/' + language).expect(400);
  }
  for (const path of [
    '/weather?city=tallinn',
    '/cities?',
    '/events?',
    '/events/unknown/briefing?',
    '/electricity/forecast/summary?',
    '/calendar/holidays?year=2026',
    '/presets?',
    '/catalog/i18n?',
  ]) {
    const query = path.endsWith('?') ? '' : path.includes('?') ? '&' : '?';
    await owner.get('/api/v1' + path + query + 'language=ru').expect(400);
  }
  expect(network).not.toHaveBeenCalled();
  const preferences = (await owner.get('/api/v1/me/preferences').expect(200)).body;
  expect(preferences.language).toBe('et');
  expect(preferences.news.languages).toEqual(['et', 'en']);
});
it('keeps disabled Russian publisher rows without offering Russian interface labels or default stories', async () => {
  const rows = await db.newsSource.findMany({ where: { language: 'ru' } });
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((r) => !r.active)).toBe(true);
  const ids = new Set(rows.map((r) => r.id));
  const sources = (await owner.get('/api/v1/news/sources').expect(200)).body.sources;
  expect(sources.every((s: { id: string }) => !ids.has(s.id))).toBe(true);
  const news = (await owner.get('/api/v1/news?limit=100').expect(200)).body.items;
  expect(news.every((a: { source: string }) => !ids.has(a.source))).toBe(true);
  for (const path of ['/catalog/features', '/catalog/news', '/catalog/map', '/presets']) {
    const response = await owner.get('/api/v1' + path).expect(200);
    expect(JSON.stringify(response.body)).not.toMatch(/"(?:name|description|message)_ru"/);
  }
  const source = rows[0]!;
  await db.newsSource.update({ where: { id: source.id }, data: { active: true } });
  try {
    const enabled = (await owner.get('/api/v1/news/sources').expect(200)).body.sources;
    expect(enabled).toContainEqual(expect.objectContaining({ id: source.id, language: 'ru' }));
  } finally {
    await db.newsSource.update({ where: { id: source.id }, data: { active: false } });
  }
});
it('uses supported locale precedence and falls back safely for an unsupported Accept-Language', async () => {
  await owner.put('/api/v1/me/preferences').send({ language: 'en' }).expect(200);
  expect(
    (await owner.get('/api/v1/catalog/i18n').set('Accept-Language', 'ru').expect(200)).body
      .language,
  ).toBe('en');
  expect(
    (await owner.get('/api/v1/catalog/i18n?language=et').set('Accept-Language', 'en').expect(200))
      .body.language,
  ).toBe('et');
  const loggedOut = await request(app)
    .get('/api/v1/auth/me')
    .set('Accept-Language', 'ru')
    .expect(401);
  expect(loggedOut.body.error).toEqual({ code: 'AUTH_REQUIRED', message: 'Palun logi sisse.' });
});
it('reports retained publisher languages in authenticated admin feed health', async () => {
  const legacy = await db.newsSource.create({
    data: {
      id: 'language-legacy-' + randomUUID(),
      name: 'Legacy publisher metadata',
      feedUrl: 'https://example.invalid/legacy-language',
      language: 'invalid legacy language',
      active: false,
    },
  });
  await db.user.update({ where: { id: userId }, data: { role: 'admin', emailVerified: true } });
  try {
    endpoints.find((e) => e.path === '/admin/feeds')!.response!.parse(await feedHealth());
    const response = await owner.get('/api/v1/admin/feeds').expect(200);
    expect(response.body.feeds).toContainEqual(
      expect.objectContaining({ id: 'err-ru', language: 'ru', active: false }),
    );
    expect(response.body.feeds).toContainEqual(
      expect.objectContaining({ id: legacy.id, language: 'und', active: false }),
    );
  } finally {
    await db.newsSource.delete({ where: { id: legacy.id } });
    await db.user.update({ where: { id: userId }, data: { role: 'user', emailVerified: false } });
  }
});
