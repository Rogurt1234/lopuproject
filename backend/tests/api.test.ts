import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import { preferencesDocumentSchema, userSchema } from '../src/api/preferences-types.js';
import {
  finalSlotSchema,
  finalWindowSchema,
  energySettingsSchema,
  fixedCostsSchema,
} from '../src/api/energy-types.js';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed, SOURCES } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { dayRange } from '../src/lib/time.js';
import { cached } from '../src/services/cache.js';
import { sectionSchema } from '../src/api/availability.js';

const viewerRequest = authenticatedRequests();

const app = createApp(),
  agent = request.agent(app).set('Origin', 'http://localhost:5173');
const instant = z.iso.datetime({ offset: true });
const metadata = { updatedAt: instant, stale: z.boolean() };
const city = z
  .object({ id: z.string(), name: z.string(), lat: z.number(), lon: z.number() })
  .strict();
const article = z
  .object({
    id: z.string(),
    title: z.string(),
    summary: z.string(),
    url: z.url(),
    source: z.string(),
    sourceName: z.string(),
    official: z.literal(true).optional(),
    topic: z.string().nullable(),
    publishedAt: instant,
    publishedAtEstimated: z.boolean(),
    imageUrl: z.url().nullable(),
    saved: z.boolean(),
    region: z.enum(['ee', 'world']),
    category: z.string(),
    storyId: z.string().nullable(),
    countries: z.array(z.object({ iso2: z.string(), confidence: z.number() })),
    primaryCountry: z.string().nullable(),
    mentionedCountries: z.array(z.object({ iso2: z.string(), confidence: z.number() })),
    location: z.object({ name: z.string(), lat: z.number(), lon: z.number() }).nullable(),
  })
  .strict();
const preferences = preferencesDocumentSchema;
const slot = finalSlotSchema;
const window = finalWindowSchema.omit({ hours: true });
const user = z.object({ user: userSchema, redirectTo: z.enum(['/', '/alusta']) }).strict();
const fetchMock = vi.fn<typeof fetch>();
let articleId = '',
  cookie = '';
beforeAll(async () => {
  fetchMock.mockRejectedValue(new Error('No upstream network in deterministic tests'));
  vi.stubGlobal('fetch', fetchMock);
  await seed();
  await loadFixtures();
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  await db.$disconnect();
});
describe('public API contract', () => {
  it('GET /dashboard returns a new account’s defaults', async () => {
    const response = await viewerRequest(app).get('/api/v1/dashboard').expect(200);
    z.object({
      layout: z.array(z.string()),
      city,
      sources: z.array(z.string()),
      watchlist: z.array(z.string()),
      sections: z
        .object({
          news: sectionSchema,
          weather: sectionSchema,
          electricity: sectionSchema,
          markets: sectionSchema,
          currency: sectionSchema,
          nameday: sectionSchema,
        })
        .strict(),
      ...metadata,
    })
      .strict()
      .parse(response.body);
    expect(response.body.city.id).toBe('tallinn');
    expect(response.body.sources).toHaveLength(
      SOURCES.filter((source) => source.language !== 'ru').length,
    );
  });
  it('GET /news/sources returns the configured sources with literal authority markers', async () => {
    const response = await viewerRequest(app).get('/api/v1/news/sources').expect(200);
    z.object({
      sources: z
        .array(
          z
            .object({
              id: z.string(),
              name: z.string(),
              language: z.enum(['et', 'en']),
              region: z.string(),
              category: z.string(),
              official: z.literal(true).optional(),
            })
            .strict(),
        )
        .length(SOURCES.filter((source) => source.language !== 'ru').length),
    })
      .strict()
      .parse(response.body);
    for (const source of SOURCES.filter((source) => source.language !== 'ru')) {
      const actual = response.body.sources.find((row: { id: string }) => row.id === source.id);
      if ('official' in source && source.official) expect(actual.official).toBe(true);
      else expect(actual).not.toHaveProperty('official');
    }
  });
  it('GET /news paginates without repeats and filters', async () => {
    const response = await viewerRequest(app).get('/api/v1/news?limit=3&sort=latest').expect(200);
    const page = z
      .object({ items: z.array(article).length(3), nextCursor: z.string().nullable(), ...metadata })
      .strict()
      .parse(response.body);
    articleId = page.items[0]!.id;
    expect(page.nextCursor).toBeTruthy();
    const next = await viewerRequest(app)
      .get('/api/v1/news')
      .query({ limit: 3, cursor: page.nextCursor, sort: 'latest' })
      .expect(200);
    expect(
      next.body.items.some((item: { id: string }) =>
        page.items.some((previous) => previous.id === item.id),
      ),
    ).toBe(false);
    const filtered = await viewerRequest(app)
      .get('/api/v1/news?source=err-et&topic=business')
      .expect(200);
    expect(filtered.body.items.length).toBeGreaterThan(0);
    expect(
      filtered.body.items.every(
        (item: { source: string; topic: string }) =>
          item.source === 'err-et' && item.topic === 'business',
      ),
    ).toBe(true);
  });
  it('GET /cities returns fifteen canonical cities', async () => {
    const response = await viewerRequest(app).get('/api/v1/cities').expect(200);
    z.object({ cities: z.array(city).length(15) })
      .strict()
      .parse(response.body);
  });
  it('GET /weather returns conditions, 24 hours and seven days', async () => {
    const response = await viewerRequest(app).get('/api/v1/weather?city=tallinn').expect(200);
    z.object({
      city,
      current: z
        .object({
          tempC: z.number(),
          feelsLikeC: z.number(),
          windMs: z.number(),
          windDir: z.number(),
          precipMm: z.number(),
          code: z.number(),
          description: z.string(),
        })
        .strict(),
      hourly: z
        .array(
          z
            .object({ time: instant, tempC: z.number(), precipProb: z.number(), code: z.number() })
            .strict(),
        )
        .length(24),
      daily: z
        .array(
          z
            .object({
              date: z.iso.date(),
              minC: z.number(),
              maxC: z.number(),
              precipMm: z.number(),
              code: z.number(),
              sunrise: instant,
              sunset: instant,
            })
            .strict(),
        )
        .length(7),
      ...metadata,
      extras: z.object({
        airQuality: z.object({}).passthrough(),
        sun: z.object({}).passthrough(),
        warnings: z.array(z.object({}).passthrough()),
        warningsAvailable: z.boolean(),
        stale: z.boolean(),
      }),
    })
      .strict()
      .parse(response.body);
    expect(response.body.current.description).toBe('Pilves');
  });
  it('GET /electricity supports today and tomorrow and window', async () => {
    for (const day of ['today', 'tomorrow']) {
      const response = await viewerRequest(app).get(`/api/v1/electricity?day=${day}`).expect(200);
      z.object({
        area: z.literal('ee'),
        unit: z.literal('EUR/MWh'),
        resolutionMinutes: z.union([z.literal(15), z.literal(60)]),
        vatRate: z.number(),
        energySettings: energySettingsSchema,
        monthlyFixedCosts: fixedCostsSchema,
        hourlyAverage: z.array(slot),
        current: slot.nullable(),
        prices: z.array(slot).min(92),
        cheapestWindow: window.extend({ hours: z.number() }).nullable(),
        available: z.boolean(),
        ...metadata,
      })
        .strict()
        .parse(response.body);
      expect(response.body.available).toBe(true);
      if (day === 'tomorrow') expect(response.body.current).toBeNull();
    }
    const result = await viewerRequest(app)
      .get('/api/v1/electricity/window?hours=3&day=today')
      .expect(200);
    window.parse(result.body);
    expect(Date.parse(result.body.to) - Date.parse(result.body.from)).toBe(3 * 3600_000);
  });
  it('GET /markets returns real-shaped quote and sparkline arrays', async () => {
    const response = await viewerRequest(app).get('/api/v1/markets?symbols=TAL1T,AAPL').expect(200);
    z.object({
      quotes: z
        .array(
          z
            .object({
              symbol: z.string(),
              name: z.string(),
              exchange: z.string(),
              price: z.number(),
              currency: z.string(),
              change: z.number(),
              changePct: z.number(),
              sparkline: z.array(z.number()),
            })
            .strict(),
        )
        .length(2),
      ...metadata,
    })
      .strict()
      .parse(response.body);
  });
  it('GET /currency returns the five ECB currencies', async () => {
    const response = await viewerRequest(app).get('/api/v1/currency').expect(200);
    z.object({
      base: z.literal('EUR'),
      rates: z
        .array(z.object({ code: z.string(), rate: z.number(), changePct: z.number() }).strict())
        .length(5),
      date: z.iso.date(),
      ...metadata,
    })
      .strict()
      .parse(response.body);
  });
  it('GET /nameday supports the default date and leap day', async () => {
    const response = await viewerRequest(app).get('/api/v1/nameday?date=2026-11-29').expect(200);
    expect(response.body).toEqual({ date: '2026-11-29', names: ['Edgar', 'Egert'] });
    const leap = await viewerRequest(app).get('/api/v1/nameday?date=2028-02-29').expect(200);
    expect(leap.body.names.length).toBeGreaterThan(0);
    const today = await viewerRequest(app).get('/api/v1/nameday').expect(200);
    expect(today.body.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(await db.nameDay.count()).toBe(366);
  });
  it.each([
    '/news?limit=0',
    '/news?source=invalid',
    '/news?topic=unknown',
    '/news?cursor=bad!',
    '/weather?city=unknown',
    '/electricity?day=yesterday',
    '/electricity/window?hours=0',
    '/markets?symbols=aapl',
    '/markets?symbols=AAPL&symbols=MSFT',
    '/nameday?date=2026-02-29',
    '/currency?extra=1',
  ])('validates %s', async (path) => {
    const response = await viewerRequest(app).get('/api/v1' + path);
    expect([400, 404]).toContain(response.status);
    expect(Object.keys(response.body)).toEqual(['error']);
    expect(response.body.error.message).toBeTypeOf('string');
  });
  it('returns a JSON 404 and handles malformed JSON', async () => {
    await viewerRequest(app).get('/api/v1/missing').expect(404).expect('Content-Type', /json/);
    const malformed = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');
  });
  it('allows credentialed Vite CORS and rejects foreign mutation origins', async () => {
    const response = await viewerRequest(app)
      .get('/api/v1/cities')
      .set('Origin', 'http://localhost:5173')
      .expect(200);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', 'https://attacker.example')
      .expect(403);
  });
  it('serves all fixture endpoints without external calls', () => {
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
describe('authentication and per-user data', () => {
  it.each(['/auth/me', '/me/preferences', '/me/saved'])(
    'requires authentication for %s',
    async (path) => {
      await request(app)
        .get('/api/v1' + path)
        .expect(401);
    },
  );
  it('validates registration and signs in with a private cookie', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'wrong', password: 'short', displayName: '' })
      .expect(400);
    const response = await agent
      .post('/api/v1/auth/register')
      .send({ email: 'Person@Example.com', password: 'correct-horse-123', displayName: 'Mari' })
      .expect(201);
    user.parse(response.body);
    expect(response.body.user.email).toBe('person@example.com');
    cookie = String(response.headers['set-cookie']);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    const row = await db.user.findUniqueOrThrow({ where: { email: 'person@example.com' } });
    expect(row.passwordHash).not.toContain('correct-horse');
    expect(await db.session.count({ where: { userId: row.id } })).toBe(1);
    await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'person@example.com',
        password: 'correct-horse-123',
        displayName: 'Duplicate',
      })
      .expect(409);
    const me = await agent.get('/api/v1/auth/me').expect(200);
    user.parse(me.body);
  });
  it('GET and PUT /me/preferences persist partial updates and reject invalid choices', async () => {
    const initial = await agent.get('/api/v1/me/preferences').expect(200);
    preferences.parse(initial.body);
    const cityRow = await db.city.findUniqueOrThrow({ where: { id: 'tartu' } });
    const changed = await agent
      .put('/api/v1/me/preferences')
      .send({
        city: cityRow,
        language: 'en',
        watchlist: ['AAPL'],
        layout: ['weather', 'news'],
        sources: ['err-en'],
        topics: ['world'],
      })
      .expect(200);
    preferences.parse(changed.body);
    const dashboard = await agent.get('/api/v1/dashboard').expect(200);
    expect(dashboard.body.city.id).toBe('tartu');
    expect(dashboard.body.layout).toEqual(['weather', 'news']);
    const weather = await agent.get('/api/v1/weather').expect(200);
    expect(weather.body.current.description).toBe('Overcast');
    expect(weather.body.city.id).toBe('tartu');
    await agent
      .put('/api/v1/me/preferences')
      .send({ sources: ['unknown'] })
      .expect(400);
    await agent
      .put('/api/v1/me/preferences')
      .send({ city: { ...cityRow, lat: 0 } })
      .expect(400);
    await agent
      .put('/api/v1/me/preferences')
      .send({ layout: ['news', 'news'] })
      .expect(400);
  });
  it('POST, GET and DELETE /me/saved preserve per-user flags', async () => {
    await agent
      .put('/api/v1/me/preferences')
      .send({ news: { categories: [] } })
      .expect(200);
    const visible = await agent.get('/api/v1/news?sort=latest').expect(200);
    articleId = visible.body.items[0].id;
    await agent.post('/api/v1/me/saved').send({ articleId: 'missing' }).expect(404);
    await agent.post('/api/v1/me/saved').send({ articleId }).expect(201);
    await agent.post('/api/v1/me/saved').send({ articleId }).expect(201);
    const saved = await agent.get('/api/v1/me/saved').expect(200);
    z.object({ items: z.array(article).length(1) })
      .strict()
      .parse(saved.body);
    expect(saved.body.items[0].saved).toBe(true);
    const news = await agent.get('/api/v1/news?sort=latest').expect(200);
    expect(news.body.items.find((item: { id: string }) => item.id === articleId).saved).toBe(true);
    const guest = await viewerRequest(app).get('/api/v1/news?sort=latest').expect(200);
    expect(guest.body.items.every((item: { saved: boolean }) => !item.saved)).toBe(true);
    await agent.delete(`/api/v1/me/saved/${articleId}`).expect(204);
    const empty = await agent.get('/api/v1/me/saved').expect(200);
    expect(empty.body.items).toEqual([]);
  });
  it('logout invalidates sessions and login rotates them', async () => {
    await agent.post('/api/v1/auth/logout').expect(204);
    await agent.get('/api/v1/auth/me').expect(401);
    await request(app).get('/api/v1/auth/me').set('Cookie', cookie.split(';')[0]!).expect(401);
    await agent
      .post('/api/v1/auth/login')
      .send({ email: 'person@example.com', password: 'incorrect-password' })
      .expect(401);
    const login = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'person@example.com', password: 'correct-horse-123' })
      .expect(200);
    user.parse(login.body);
    const row = await db.user.findUniqueOrThrow({ where: { email: 'person@example.com' } });
    await db.session.updateMany({ where: { userId: row.id }, data: { expiresAt: new Date(0) } });
    await agent.get('/api/v1/auth/me').expect(401);
  });
  it('rate limits failed login attempts with the contract error shape', async () => {
    let status = 0;
    for (let attempt = 0; attempt < 22; attempt++) {
      const response = await request(app).post('/api/v1/auth/login').send({ email: 'invalid' });
      status = response.status;
      if (status === 429) {
        expect(response.body.error.code).toBe('RATE_LIMITED');
        break;
      }
    }
    expect(status).toBe(429);
  });
});
describe('failure and cache behavior', () => {
  it('returns stale cached weather when refresh fails', async () => {
    await db.apiCache.update({
      where: { key: 'weather:tallinn' },
      data: { expiresAt: new Date(0) },
    });
    const response = await viewerRequest(app).get('/api/v1/weather?city=tallinn').expect(200);
    expect(response.body.stale).toBe(true);
  });
  it('returns 503 without a cache and never invents quotes', async () => {
    const response = await viewerRequest(app).get('/api/v1/markets?symbols=UNKNOWN').expect(503);
    expect(response.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
    const partial = await viewerRequest(app)
      .get('/api/v1/markets?symbols=AAPL,UNKNOWN')
      .expect(200);
    expect(partial.body.stale).toBe(true);
    expect(partial.body.quotes.map((q: { symbol: string }) => q.symbol)).toEqual(['AAPL']);
  });
  it('coalesces concurrent refreshes and preserves source timestamp on fallback', async () => {
    const parse = z.object({ value: z.number() }).parse,
      load = vi.fn(async () => ({ value: 3 }));
    const result = await Promise.all(
      Array.from({ length: 8 }, () => cached('test:flight', 10000, parse, load)),
    );
    expect(load).toHaveBeenCalledTimes(1);
    expect(result.every((item) => !item.stale)).toBe(true);
    await db.apiCache.update({ where: { key: 'test:flight' }, data: { expiresAt: new Date(0) } });
    const fallback = await cached('test:flight', 10000, parse, async () => {
      throw new Error('429');
    });
    expect(fallback.stale).toBe(true);
    expect(fallback.updatedAt).toBe(result[0]!.updatedAt);
  });
  it('represents unpublished tomorrow without a fabricated window', async () => {
    const { start, end } = dayRange('tomorrow');
    await db.electricityPrice.deleteMany({ where: { from: { gte: start, lt: end } } });
    const empty = await viewerRequest(app).get('/api/v1/electricity?day=tomorrow').expect(200);
    expect(empty.body.available).toBe(false);
    expect(empty.body.prices).toEqual([]);
    expect(empty.body.cheapestWindow).toBeNull();
    await viewerRequest(app).get('/api/v1/electricity/window?day=tomorrow&hours=3').expect(404);
  });
  it('isolates a failed feed and serves stored articles as stale', async () => {
    await db.apiCache.update({ where: { key: 'rss:err-et' }, data: { expiresAt: new Date(0) } });
    const response = await viewerRequest(app).get('/api/v1/news?source=err-et').expect(200);
    expect(response.body.stale).toBe(true);
    expect(response.body.items.length).toBeGreaterThan(0);
  });
});
