import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { testSubscriptionKeys } from './support/push.js';
import { DateTime } from 'luxon';
import { zipSync, strToU8 } from 'fflate';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { createApp } from '../src/app.js';
import { tfidfVectors, cosineSimilarity, keywords } from '../src/services/stories.js';
import {
  costWindow,
  summarizePrices,
  checkPriceAlerts,
} from '../src/services/electricity-tools.js';
import { valueHolding } from '../src/services/portfolio.js';
import { convertAmount } from '../src/services/currency-history.js';
import { holidaysForYear, easterSunday } from '../src/services/calendar.js';
import { parseWarnings } from '../src/services/weather-extras.js';
import { parseGtfsStops, parseDepartures, transportTime } from '../src/services/transport.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  agent = request.agent(app).set('Origin', 'http://localhost:5173'),
  other = request.agent(app).set('Origin', 'http://localhost:5173');
let articleId = '',
  userId = '';
beforeAll(async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockRejectedValue(new Error('No network in integration tests')),
  );
  await seed();
  await loadFixtures();
  const login = await agent
    .post('/api/v1/auth/register')
    .send({
      email: 'features@example.com',
      password: 'a-long-test-password',
      displayName: 'Features',
    })
    .expect(201);
  userId = login.body.user.id as string;
  await other
    .post('/api/v1/auth/register')
    .send({ email: 'other@example.com', password: 'a-long-test-password', displayName: 'Other' })
    .expect(201);
  articleId = (await db.article.findFirstOrThrow()).id;
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  await db.$disconnect();
});
describe('new public endpoints', () => {
  it('clusters stories and extracts trending topics', async () => {
    const title = 'European energy council approves electricity market reform',
      summary =
        'European ministers agree on electricity market reform and renewable energy investment across Europe';
    for (const [i, sourceId] of ['bbc', 'guardian', 'npr'].entries())
      await db.article.upsert({
        where: { id: `cluster-${i}` },
        create: {
          id: `cluster-${i}`,
          sourceId,
          guid: `cluster-${i}`,
          url: `https://example.com/cluster/${i}`,
          normalizedUrl: `https://example.com/cluster/${i}`,
          title,
          summary,
          publishedAt: new Date(),
          region: 'world',
          category: 'economy',
        },
        update: {},
      });
    const response = await viewerRequest(app).get('/api/v1/news/stories?region=world').expect(200);
    expect(
      response.body.stories.some((story: { outletCount: number }) => story.outletCount >= 3),
    ).toBe(true);
    const repeated = await viewerRequest(app).get('/api/v1/news/stories?region=world').expect(200);
    expect(repeated.body.stories.map((story: { id: string }) => story.id)).toEqual(
      response.body.stories.map((story: { id: string }) => story.id),
    );
    const trending = await viewerRequest(app).get('/api/v1/news/trending').expect(200);
    expect(trending.body.topics.length).toBeGreaterThan(0);
  });
  it('searches real full-text indexes with Estonian letters and date/source filters', async () => {
    await db.article.create({
      data: {
        id: 'unicode-search',
        sourceId: 'err-et',
        guid: 'unicode-search',
        url: 'https://example.com/unicode-search',
        normalizedUrl: 'https://example.com/unicode-search',
        title: 'Õunad ja Šveitsi teadus',
        summary: 'Äike, öö, jõgi, püha ning Ženja',
        publishedAt: new Date(),
        region: 'ee',
        category: 'science',
      },
    });
    for (const q of ['õunad', 'Šveitsi', 'Ženja']) {
      const response = await viewerRequest(app)
        .get('/api/v1/search')
        .query({ q, source: 'err-et', from: '2020-01-01', to: '2099-12-31' })
        .expect(200);
      expect(response.body.items.some((item: { id: string }) => item.id === 'unicode-search')).toBe(
        true,
      );
    }
    await viewerRequest(app).get('/api/v1/search?q=x&from=2027-01-01&to=2026-01-01').expect(400);
  });
  it('supplies appliances, cost windows and period statistics', async () => {
    const appliances = await viewerRequest(app).get('/api/v1/electricity/appliances').expect(200);
    expect(appliances.body.appliances).toHaveLength(5);
    const costs = await viewerRequest(app)
      .get('/api/v1/electricity/cost?kwh=2&durationMinutes=90')
      .expect(200);
    expect(costs.body.cheapest.costEurWithVat).toBeLessThanOrEqual(
      costs.body.mostExpensive.costEurWithVat,
    );
    for (const period of ['day', 'week', 'month']) {
      const result = await viewerRequest(app)
        .get(`/api/v1/electricity/stats?period=${period}`)
        .expect(200);
      expect(result.body.current.slotCount).toBeGreaterThan(0);
    }
  });
  it('converts cross currencies and returns stored reference history', async () => {
    const converted = await viewerRequest(app)
      .get('/api/v1/currency/convert?from=USD&to=GBP&amount=100')
      .expect(200);
    expect(converted.body.convertedAmount).toBeCloseTo((100 / 1.0957) * 0.83504);
    for (const code of ['USD', 'EUR']) {
      const history = await viewerRequest(app)
        .get(`/api/v1/currency/history?code=${code}&days=30`)
        .expect(200);
      expect(history.body.history.length).toBeGreaterThan(5);
    }
  });
  it('compares weather extras and returns verified transport identifiers', async () => {
    const weather = await viewerRequest(app)
      .get('/api/v1/weather/compare?cities=tallinn,tartu')
      .expect(200);
    expect(weather.body.cities).toHaveLength(2);
    expect(weather.body.cities[0].extras.airQuality.pm25).toBe(5.2);
    const stops = await viewerRequest(app).get('/api/v1/transport/stops?q=Estonia').expect(200);
    expect(stops.body.stops[0].id).toBe('1627');
    const departures = await viewerRequest(app)
      .get('/api/v1/transport/departures?stopId=1627')
      .expect(200);
    expect(departures.body.departures[0].delaySeconds).toBe(60);
    const calendar = await viewerRequest(app)
      .get('/api/v1/calendar/today?date=2026-02-24')
      .expect(200);
    expect(calendar.body.daysUntilNextHoliday).toBe(0);
    expect(calendar.body.holidays[0].name).toBe('Iseseisvuspäev');
    expect((await viewerRequest(app).get('/api/v1/push/key').expect(200)).body).toEqual({
      enabled: false,
      publicKey: null,
    });
  });
});
describe('new personal endpoints and isolation', () => {
  it('creates scoped alerts and deduplicates day-ahead notifications', async () => {
    const created = await agent
        .post('/api/v1/me/alerts')
        .send({ thresholdCentsKwhWithVat: 100 })
        .expect(201),
      id = created.body.alert.id as string;
    expect((await agent.get('/api/v1/me/alerts').expect(200)).body.alerts).toHaveLength(1);
    await checkPriceAlerts();
    await checkPriceAlerts();
    const inbox = await agent.get('/api/v1/me/notifications').expect(200);
    expect(inbox.body.notifications).toHaveLength(1);
    const notificationId = inbox.body.notifications[0].id as string;
    await other
      .patch(`/api/v1/me/notifications/${notificationId}`)
      .send({ read: true })
      .expect(404);
    const marked = await agent
      .patch(`/api/v1/me/notifications/${notificationId}`)
      .send({ read: true })
      .expect(200);
    expect(marked.body.notification.readAt).not.toBeNull();
    await other.delete(`/api/v1/me/alerts/${id}`).expect(204);
    expect((await agent.get('/api/v1/me/alerts')).body.alerts).toHaveLength(1);
    await agent.delete(`/api/v1/me/alerts/${id}`).expect(204);
  });
  it('creates, values, updates and deletes holdings with ECB FX conversion', async () => {
    const created = await agent
        .post('/api/v1/me/portfolio')
        .send({
          symbol: 'AAPL',
          quantity: 2,
          buyPrice: 100,
          currency: 'USD',
          boughtAt: '2026-01-01',
        })
        .expect(201),
      id = created.body.holding.id as string;
    const result = await agent.get('/api/v1/me/portfolio').expect(200);
    expect(result.body.holdings).toHaveLength(1);
    expect(result.body.totalCostEur).toBeCloseTo(200 / 1.0957);
    expect(result.body.holdings[0].allocationPct).toBe(100);
    await other.put(`/api/v1/me/portfolio/${id}`).send({ quantity: 3 }).expect(404);
    await agent.put(`/api/v1/me/portfolio/${id}`).send({ quantity: 3 }).expect(200);
    await other.delete(`/api/v1/me/portfolio/${id}`).expect(204);
    expect((await agent.get('/api/v1/me/portfolio')).body.holdings).toHaveLength(1);
    await agent.delete(`/api/v1/me/portfolio/${id}`).expect(204);
  });
  it('saves and removes favourite stops', async () => {
    await agent.post('/api/v1/me/stops').send({ stopId: '1627' }).expect(201);
    expect((await agent.get('/api/v1/me/stops').expect(200)).body.stops).toHaveLength(1);
    await other.delete('/api/v1/me/stops/1627').expect(204);
    expect((await agent.get('/api/v1/me/stops')).body.stops).toHaveLength(1);
    await agent.delete('/api/v1/me/stops/1627').expect(204);
  });
  it('stores a daily digest once and exposes reading history, recommendations and opt-out', async () => {
    const first = await agent.get('/api/v1/me/digest/today').expect(200),
      second = await agent.get('/api/v1/me/digest/today').expect(200);
    expect(second.body.createdAt).toBe(first.body.createdAt);
    expect(await db.digest.count({ where: { userId } })).toBe(1);
    await agent.post('/api/v1/me/history').send({ articleId }).expect(201);
    expect((await agent.get('/api/v1/me/history').expect(200)).body.items).toHaveLength(1);
    const recommendations = await agent.get('/api/v1/me/recommendations').expect(200);
    expect(
      recommendations.body.items.every((article: { id: string }) => article.id !== articleId),
    ).toBe(true);
    await agent.delete('/api/v1/me/history').expect(204);
    expect((await agent.get('/api/v1/me/history')).body.items).toEqual([]);
    await agent.post('/api/v1/me/history').send({ articleId }).expect(201);
    await agent.put('/api/v1/me/preferences').send({ readingHistoryEnabled: false }).expect(200);
    expect(await db.readingHistory.count({ where: { userId } })).toBe(0);
    await agent.post('/api/v1/me/history').send({ articleId }).expect(204);
    await agent.put('/api/v1/me/preferences').send({ language: 'en' }).expect(200);
    expect((await agent.get('/api/v1/me/history')).body.trackingEnabled).toBe(false);
  });
  it('rejects disabled push delivery, invalid bodies and unauthenticated access', async () => {
    await agent
      .post('/api/v1/me/push-subscriptions')
      .send({
        endpoint: 'https://fcm.googleapis.com/fcm/send/test',
        keys: testSubscriptionKeys(),
      })
      .expect(503);
    await agent.delete('/api/v1/me/push-subscriptions/missing').expect(204);
    for (const path of [
      '/me/alerts',
      '/me/notifications',
      '/me/portfolio',
      '/me/stops',
      '/me/digest/today',
      '/me/history',
      '/me/recommendations',
    ])
      await request(app)
        .get('/api/v1' + path)
        .expect(401);
    for (const path of [
      '/electricity/cost?kwh=-1&durationMinutes=60',
      '/currency/convert?from=BAD',
      '/weather/compare?cities=unknown',
      '/transport/departures?stopId=x',
      '/calendar/today?date=2026-02-30',
    ]) {
      const result = await viewerRequest(app).get('/api/v1' + path);
      expect([400, 404]).toContain(result.status);
    }
  });
});
describe('feature algorithms', () => {
  it('uses TF-IDF/cosine without promoting stopwords', () => {
    const vectors = tfidfVectors([
      'Electricity reform Europe ministers',
      'Europe ministers electricity reform',
      'Football scores stadium',
    ]);
    expect(cosineSimilarity(vectors[0]!, vectors[1]!)).toBeCloseTo(1);
    expect(cosineSimilarity(vectors[0]!, vectors[2]!)).toBe(0);
    expect(keywords('the and ning energia')).toEqual(['energia']);
  });
  it('calculates constant-load cost without filling gaps', () => {
    const prices = [{ from: '2026-11-29T00:00:00Z', to: '2026-11-29T01:00:00Z', price: 100 }];
    expect(costWindow(prices, Date.parse(prices[0]!.from), 30, 2)?.costEur).toBe(0.2);
    expect(costWindow(prices, Date.parse(prices[0]!.from), 90, 2)).toBeNull();
    expect(summarizePrices([], new Date(0), new Date(1))).toBeNull();
  });
  it('values mixed-currency holdings and leaves missing FX unvalued', () => {
    expect(
      valueHolding(
        { quantity: 2, buyPrice: 100, currency: 'USD' },
        { price: 150, currency: 'EUR' },
        { EUR: 1, USD: 2 },
      ),
    ).toMatchObject({ costEur: 100, currentValueEur: 300, profitLossEur: 200, profitLossPct: 200 });
    expect(
      valueHolding({ quantity: 1, buyPrice: 1, currency: 'USD' }, undefined, { EUR: 1 })
        .currentValueEur,
    ).toBeNull();
    expect(convertAmount(10, 2, 3)).toEqual({ rate: 1.5, convertedAmount: 15 });
  });
  it('computes movable Estonian holidays and leap-safe dates', () => {
    expect(easterSunday(2026).toISODate()).toBe('2026-04-05');
    expect(holidaysForYear(2026)).toHaveLength(12);
    expect(holidaysForYear(2026).some((day) => day.date === '2026-04-03')).toBe(true);
  });
  it('parses warning XML and rejects entities', () => {
    const xml =
      '<warnings><warning><area_est>Harjumaa</area_est><content_est>Tuul 2026-11-29 10:00 - 2026-11-29 20:00</content_est></warning></warnings>';
    expect(parseWarnings(xml, 'et')[0]!.from).toBe('2026-11-29T10:00:00.000+02:00');
    expect(() => parseWarnings('<!ENTITY x>', 'et')).toThrow();
  });
  it('maps GTFS thoreb identifiers and live departures across midnight', () => {
    const bytes = zipSync({
      'stops.txt': strToU8(
        'stop_id,stop_code,stop_name,stop_lat,stop_lon,thoreb_id\n99,21201-1,Estonia,59.43,24.75,1627\n',
      ),
    });
    expect(parseGtfsStops(bytes)[0]!.id).toBe('1627');
    const now = DateTime.fromISO('2026-11-29T23:59:00', { zone: 'Europe/Tallinn' }),
      rows = parseDepartures(
        'Transport,RouteNum,ExpectedTimeInSeconds,ScheduleTimeInSeconds,86340,version\nstop,1627\nbus,18,120,60,Viru\n',
        now,
      );
    expect(rows[0]!.expectedAt).toBe('2026-11-29T22:02:00.000Z');
    expect(rows[0]!.delaySeconds).toBe(60);
    expect(
      transportTime(
        12 * 3600,
        11 * 3600,
        DateTime.fromISO('2026-03-29T11:00:00', { zone: 'Europe/Tallinn' }),
      ),
    ).toBe('2026-03-29T09:00:00.000Z');
  });
});
