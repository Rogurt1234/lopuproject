import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { DateTime } from 'luxon';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { loadCoverageFixtures } from './mocks/v22-coverage.js';
import { loadStorySummaryFixtures } from './mocks/v23-summary.js';
import { mockChart, mockFx } from './mocks/v3.js';
import { recordSuccessfulFeedFetches } from './helpers/news-feeds.js';
import { writeCache } from '../src/services/cache.js';
import { beginProjection, completeProjection } from '../src/services/story-projection-state.js';
import { eventSchema, briefingStepSchema } from '../src/api/v3-schemas.js';
import { synchronizeEvents } from '../src/services/events.js';
import { upgradeDigestArticles } from '../src/services/digest.js';
import { z } from 'zod';
import { coverageResponse } from '../src/api/coverage-types.js';
import { storySummaryResponse } from '../src/api/summary-types.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  member = request.agent(app).set('Origin', 'http://localhost:5173'),
  fetchMock = vi.fn<typeof fetch>();
let eventId = '';
beforeAll(async () => {
  vi.stubGlobal(
    'fetch',
    fetchMock.mockRejectedValue(new Error('Mock mode must not call providers')),
  );
  await seed();
  await loadFixtures();
  await loadCoverageFixtures();
  await loadStorySummaryFixtures();
  await recordSuccessfulFeedFetches();
  for (const kind of ['stories', 'events'] as const)
    await completeProjection(kind, await beginProjection(kind, new Date()));
  await member
    .post('/api/v1/auth/register')
    .send({
      email: 'v3-reader@hommik.test',
      password: 'a-private-v3-password',
      displayName: 'Reader',
    })
    .expect(201);
}, 60000);
afterAll(async () => {
  vi.unstubAllGlobals();
  await db.$disconnect();
});
describe('globe event and extractive briefing contract', () => {
  it('serves coverage and summaries for stored observations', async () => {
    await db.article.updateMany({
      where: { storyId: { in: ['fixture-coverage-story', 'fixture-summary-story'] } },
      data: { origin: 'real' },
    });
    const coverage = await viewerRequest(app)
      .get('/api/v1/news/stories/fixture-coverage-story/coverage')
      .expect(200);
    coverageResponse.parse(coverage.body);
    expect(coverage.body).toMatchObject({ outletCount: 3, articleCount: 4 });
    const summary = await viewerRequest(app)
      .get('/api/v1/news/stories/fixture-summary-story/summary')
      .expect(200);
    storySummaryResponse.parse(summary.body);
    expect(summary.body).toMatchObject({ available: true, outletCount: 3, selectedOutlets: 3 });
  });
  it('upgrades archived v2 digest articles without losing their original text', async () => {
    const result = await upgradeDigestArticles({
      stories: [
        {
          lead: {
            id: 'archive',
            title: 'Kyiv opens a hospital',
            summary: 'Ukraine officials announce a hospital.',
            source: 'bbc',
            publishedAt: '2026-11-28T10:00:00Z',
          },
        },
      ],
    });
    const parsed = z
      .object({
        stories: z.array(
          z.object({
            lead: z.object({
              title: z.string(),
              countries: z.array(z.object({ iso2: z.string() })),
              location: z.object({ name: z.string() }),
            }),
          }),
        ),
      })
      .parse(result);
    expect(parsed.stories[0]!.lead.title).toBe('Kyiv opens a hospital');
    expect(parsed.stories[0]!.lead.countries[0]!.iso2).toBe('UA');
  });
  it('returns located events, real outlet counts, growth and filters', async () => {
    const result = await viewerRequest(app).get('/api/v1/events?language=en').expect(200);
    expect(result.body.stale).toBe(false);
    expect(result.body.events.length).toBeGreaterThanOrEqual(2);
    const events = (result.body.events as unknown[]).map((row) => eventSchema.parse(row)),
      kyiv = events.find((row) => row.location.name === 'Kyiv')!;
    expect(kyiv).toBeTruthy();
    eventId = kyiv.id;
    expect(kyiv.isBreaking).toBe(true);
    expect(kyiv.outletCount).toBe(3);
    expect(kyiv.countries.some((country) => country.iso2 === 'UA')).toBe(true);
    expect(kyiv.articles.every((article) => article.countries.length > 0)).toBe(true);
    expect([
      ...new Set(
        (await db.streamMessage.findMany({ where: { recipientDeviceId: null } })).map(
          (frame) => frame.type,
        ),
      ),
    ]).toEqual(
      expect.arrayContaining([
        'event.breaking',
        'event.updated',
        'price.tick',
        'electricity.published',
        'alert.triggered',
      ]),
    );
    expect((await viewerRequest(app).get('/api/v1/events?minImportance=100')).body.events).toEqual(
      [],
    );
    expect(
      (await viewerRequest(app).get('/api/v1/events?since=2099-01-01T00:00:00Z')).body.events,
    ).toEqual([]);
    await viewerRequest(app).get('/api/v1/events?minImportance=101').expect(400);
    await viewerRequest(app).get('/api/v1/events?since=bad').expect(400);
  });
  it('does not manufacture new outlet growth or repeated updates on refresh', async () => {
    const before = await db.eventOutlet.findMany({
        where: { storyId: eventId },
        orderBy: { outletId: 'asc' },
      }),
      messages = await db.streamMessage.count();
    await synchronizeEvents({ emit: true });
    await synchronizeEvents({ emit: true });
    const after = await db.eventOutlet.findMany({
      where: { storyId: eventId },
      orderBy: { outletId: 'asc' },
    });
    expect(after).toEqual(before);
    expect(await db.streamMessage.count()).toBe(messages);
  });
  it.each(['et', 'en'] as const)(
    'traces every sentence and step, including earlier context, in %s',
    async (language) => {
      const response = await viewerRequest(app)
        .get(`/api/v1/events/${eventId}/briefing?language=${language}`)
        .expect(200);
      expect(response.body.mode).toBe('extractive');
      expect(response.body.language).toBe(language);
      expect(JSON.stringify(response.body.steps)).not.toMatch(
        /independent outlets|sõltumatut väljaannet|независимые издания/u,
      );
      const steps = (response.body.steps as unknown[]).map((row) => briefingStepSchema.parse(row));
      expect(steps.map((row) => row.kind)).toEqual(
        expect.arrayContaining(['where', 'what', 'sources', 'context', 'timeline']),
      );
      const ids = [...new Set(steps.flatMap((step) => step.articleIds))],
        articles = await db.article.findMany({ where: { id: { in: ids } } });
      expect(articles).toHaveLength(ids.length);
      for (const step of steps) {
        expect(step.text).toBe(step.sentences.map((sentence) => sentence.text).join(' '));
        for (const sentence of step.sentences) {
          expect(sentence.articleIds.length).toBeGreaterThan(0);
          for (const id of sentence.articleIds) expect(ids).toContain(id);
        }
        expect(new Set(step.articleIds)).toEqual(
          new Set(step.sentences.flatMap((sentence) => sentence.articleIds)),
        );
      }
      expect(steps.find((step) => step.kind === 'where')!.text).toContain(
        language === 'et' ? 'Asukoht' : 'Location',
      );
      expect(steps.find((step) => step.kind === 'what')!.text).toContain(
        'Fictional development fixture',
      );
    },
  );
  it('rejects unknown briefings and bad languages', async () => {
    await viewerRequest(app).get('/api/v1/events/missing/briefing').expect(404);
    await viewerRequest(app).get(`/api/v1/events/${eventId}/briefing?language=fr`).expect(400);
  });
});
describe('market routes backed by stored observations', () => {
  it.each(['1D', '5D', '1M', '6M', '1Y', '5Y'])(
    'serves provider-shaped stored/cache fixtures for range %s',
    async (range) => {
      const result = await viewerRequest(app)
        .get(`/api/v1/markets/AAPL/candles?range=${range}`)
        .expect(200);
      expect(result.body.candles.length).toBeGreaterThan(1);
      expect(result.body.provider).toBe('fixture');
      expect(result.body.range).toBe(range);
      for (const row of result.body.candles as {
        open: number;
        close: number;
        high: number;
        low: number;
      }[]) {
        expect(row.high).toBeGreaterThanOrEqual(Math.max(row.open, row.close));
        expect(row.low).toBeLessThanOrEqual(Math.min(row.open, row.close));
      }
    },
  );
  it('supports finer intervals and rejects invalid range/interval/symbol inputs', async () => {
    await writeCache('v3:chart:AAPL:1D:1m', await mockChart('AAPL', '1D', '1m'), 60000);
    const result = await viewerRequest(app)
      .get('/api/v1/markets/AAPL/candles?range=1D&interval=1m')
      .expect(200);
    expect(result.body.interval).toBe('1m');
    await viewerRequest(app).get('/api/v1/markets/AAPL/candles?range=5Y&interval=1m').expect(400);
    await viewerRequest(app)
      .get('/api/v1/markets/AAPL/candles?range=1M&interval=wrong')
      .expect(400);
    await viewerRequest(app).get('/api/v1/markets/UNKNOWN/candles').expect(404);
  });
  it.each(['baltic', 'us', 'eu'])(
    'groups %s stocks and supplies movers without invented missing volume',
    async (universe) => {
      const heatmap = await viewerRequest(app)
        .get(`/api/v1/markets/heatmap?universe=${universe}`)
        .expect(200);
      expect(heatmap.body.sectors.length).toBeGreaterThan(0);
      expect(
        heatmap.body.sectors.flatMap((sector: { symbols: unknown[] }) => sector.symbols).length,
      ).toBeGreaterThan(0);
      const movers = await viewerRequest(app)
        .get(`/api/v1/markets/movers?universe=${universe}&limit=3`)
        .expect(200);
      expect(movers.body.mostActive.length).toBeGreaterThan(0);
      expect(movers.body.gainers.length).toBeLessThanOrEqual(3);
      expect(movers.body.losers.every((row: { changePct: number }) => row.changePct < 0)).toBe(
        true,
      );
    },
  );
  it('returns profiles and company-matched news with saved flags and exclusions', async () => {
    const profile = await viewerRequest(app).get('/api/v1/markets/AAPL/profile').expect(200);
    expect(profile.body.marketCap).toBeGreaterThan(0);
    expect(profile.body.dividendYield).toBeLessThan(1);
    const news = await member.get('/api/v1/markets/AAPL/news').expect(200);
    expect(news.body.items.some((row: { id: string }) => row.id === 'fixture-v3-aapl-news')).toBe(
      true,
    );
    await member.post('/api/v1/me/saved').send({ articleId: 'fixture-v3-aapl-news' }).expect(201);
    expect(
      (await member.get('/api/v1/markets/AAPL/news')).body.items.find(
        (row: { id: string }) => row.id === 'fixture-v3-aapl-news',
      ).saved,
    ).toBe(true);
    await member
      .post('/api/v1/me/news-filters')
      .send({ kind: 'keyword', value: 'iphone' })
      .expect(201);
    expect((await member.get('/api/v1/markets/AAPL/news')).body.items).toEqual([]);
    await viewerRequest(app).get('/api/v1/markets/UNKNOWN/profile').expect(404);
    await viewerRequest(app).get('/api/v1/markets/UNKNOWN/news').expect(404);
  });
  it('retires comparison and computes a cash-dividend/FX-aware euro what-if', async () => {
    const date = DateTime.utc().minus({ days: 14 }).toISODate()!,
      to = DateTime.utc().plus({ days: 1 }).toISODate()!;
    const chart = await mockChart('AAPL', '5Y', '1d', { from: date, to });
    await writeCache(`v3:chart:AAPL:${date}:${to}:1d`, chart, 60000);
    const dates = new Set([...chart.candles, ...chart.dividends].map(({ time }) => time.slice(0, 10)));
    for (const day of dates) await writeCache(`v3:fx:${day}:USD`, mockFx('USD', day), 60000);
    const investment = await viewerRequest(app)
      .get(`/api/v1/markets/whatif?symbol=AAPL&amount=1000&date=${date}`)
      .expect(200);
    expect(investment.body.finalValueEur).toBeCloseTo(
      investment.body.priceValueEur + (investment.body.dividendsEur ?? 0),
    );
    expect(investment.body.gainEur).toBeCloseTo(investment.body.finalValueEur - 1000);
    expect(investment.body.initialFxRate).toBeGreaterThan(0);
    expect(investment.body.dividendsIncluded).toBe(true);
    await viewerRequest(app).get('/api/v1/markets/compare?symbols=AAPL,AAPL').expect(410);
    await viewerRequest(app).get('/api/v1/markets/compare?symbols=AAPL').expect(410);
    await viewerRequest(app)
      .get('/api/v1/markets/whatif?symbol=AAPL&amount=-1&date=2025-01-02')
      .expect(400);
    await viewerRequest(app)
      .get('/api/v1/markets/whatif?symbol=AAPL&amount=1000&date=2099-01-02')
      .expect(400);
    await viewerRequest(app).get('/api/v1/markets/heatmap?universe=wrong').expect(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
