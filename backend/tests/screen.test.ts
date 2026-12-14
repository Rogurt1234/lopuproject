import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { DEFAULT_LAYOUT, seed, SOURCES } from '../src/db/seed.js';
import { updatePreferences } from '../src/services/preferences.js';
import * as newsService from '../src/services/news.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { screenSchema } from '../src/api/screen-types.js';
import { clearScreenSnapshots, getScreen, refreshScreenSnapshots } from '../src/services/screen.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { publishStream, closeStreams } from '../src/services/stream.js';
import { tokenHash } from '../src/services/account-security.js';
import { recordSuccessfulFeedFetches } from './helpers/news-feeds.js';
import { buildIndexHeatmap } from '../src/services/index-heatmaps.js';
import { indexReference } from '../src/services/index-references.js';
import { marketPolicyId } from '../src/services/market-policy.js';
import { writeCache } from '../src/services/cache.js';
const viewer = authenticatedRequests(),
  other = authenticatedRequests(),
  app = createApp();
let owner = '',
  second = '';
beforeAll(async () => {
  await seed();
  await loadFixtures();
  await recordSuccessfulFeedFetches();
  for (const id of ['sp500', 'eurostoxx50', 'omxt'] as const) {
    const reference = await indexReference(id);
    const heatmap = buildIndexHeatmap(
      reference,
      reference.constituents.map((row, i) => ({
        symbol: row.symbol,
        price: 10,
        changePct: 1,
        marketCap: i + 1,
        observedAt: new Date().toISOString(),
        stale: false,
      })),
    );
    const key = 'index-heatmap:v38b:' + marketPolicyId() + ':' + id;
    await writeCache(key, heatmap, 3600000);
    if (id === 'omxt') await writeCache(key + ':previous', heatmap, 3600000);
  }
  owner = String((await viewer(app).get('/api/v1/auth/me')).body.user.id);
  second = String((await other(app).get('/api/v1/auth/me')).body.user.id);
  const sources = (
    await db.newsSource.findMany({
      where: {
        id: { in: SOURCES.map((source) => source.id) },
        active: true,
        language: { in: ['et', 'en'] },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
    })
  ).map((source) => source.id);
  for (const id of [owner, second])
    await updatePreferences(id, {
      news: { sources },
      features: { enabled: [...new Set([...DEFAULT_LAYOUT, 'markets'])] },
    });
}, 60000);
afterEach(async () => {
  await refreshScreenSnapshots();
  clearScreenSnapshots();
  vi.restoreAllMocks();
});
afterAll(async () => {
  closeStreams();
  await db.$disconnect();
});
it('requires login for every layout', async () => {
  await request(app).get('/api/v1/screen?layout=desktop').expect(401);
});
async function populatedScreen(layout = 'desktop') {
  const url = '/api/v1/screen?layout=' + layout;
  await viewer(app).get(url).expect(200);
  await refreshScreenSnapshots();
  return viewer(app).get(url).expect(200);
}
it.each(['desktop', 'portrait', 'landscape', 'mobile'])(
  'serves a complete typed %s snapshot with compact indices',
  async (layout) => {
    const newsReads = vi.spyOn(newsService, 'getNews');
    const response = await populatedScreen(layout);
    expect(Number(response.headers['x-server-time-ms'])).toBeGreaterThan(0);
    const value = screenSchema.parse(response.body);
    expect(value.layout).toBe(layout);
    expect(value.sections.header).toMatchObject({
      status: 'ok',
      data: { clock: { timezone: 'Europe/Tallinn', settings: { style: 'splitflap' } } },
    });
    const maps = value.sections.heatmaps;
    if (maps.status !== 'ok' && maps.status !== 'stale') throw new Error(JSON.stringify(maps));
    expect(maps.data.items).toHaveLength(3);
    const us = maps.data.items.find((row) => row.index === 'sp500')!;
    expect(us.constituentCount).toBe(503);
    expect(us.sectors.flatMap((sector) => sector.symbols)).toHaveLength(100);
    const news = value.sections.news;
    if (news.status !== 'ok' && news.status !== 'stale') {
      const failures = await Promise.all(
        newsReads.mock.results.map(async (result) => {
          if (result.type !== 'return') return String(result.value);
          try {
            await result.value;
            return null;
          } catch (error) {
            return error instanceof Error
              ? { name: error.name, message: error.message }
              : String(error);
          }
        }),
      );
      throw new Error(JSON.stringify({ section: news, failures }));
    }
    expect(news.data.lead).not.toBeNull();
    expect(news.data.headlines.length).toBeLessThanOrEqual(10);
    if (news.data.lead)
      expect(news.data.headlines.some((row) => row.id === news.data.lead!.id)).toBe(false);
  },
);
it('keeps notifications and names separate between owners', async () => {
  await db.user.update({ where: { id: second }, data: { displayName: 'Second owner' } });
  const notification = await db.notification.create({
    data: {
      userId: owner,
      type: 'test',
      title: 'Private',
      body: 'Only the first owner',
      deliveryDate: '2026-12-05',
      data: {},
    },
  });
  try {
    await getScreen(owner, 'desktop');
    await getScreen(second, 'desktop');
    await refreshScreenSnapshots();
    const a = await getScreen(owner, 'desktop'),
      b = await getScreen(second, 'desktop');
    expect(a.sections.header).not.toEqual(b.sections.header);
    expect(a.sections.notifications).toMatchObject({ status: 'ok', data: { unreadCount: 1 } });
    expect(b.sections.notifications).toMatchObject({ status: 'ok', data: { unreadCount: 0 } });
  } finally {
    await db.notification.delete({ where: { id: notification.id } });
  }
});
it('invalidates settings immediately and retains selected city/language/source choices', async () => {
  await viewer(app).get('/api/v1/screen').expect(200);
  const city = await db.city.findUniqueOrThrow({ where: { id: 'tartu' } });
  await viewer(app)
    .put('/api/v1/me/preferences')
    .send({ city, language: 'en', news: { sources: [] } })
    .expect(200);
  const value = screenSchema.parse((await populatedScreen()).body);
  expect(value.sections.header).toMatchObject({ data: { city: { id: 'tartu' }, language: 'en' } });
  expect(value.sections.news).toMatchObject({ data: { lead: null, headlines: [] } });
  await viewer(app).put('/api/v1/me/preferences').send({ language: 'et' }).expect(200);
});
it('does not reuse priced sections after a per-owner market kill switch', async () => {
  await viewer(app).get('/api/v1/screen').expect(200);
  const flag = await db.featureFlag.create({
    data: {
      key: 'data.markets',
      environment: '*',
      scopeType: 'user',
      scopeId: owner,
      enabled: false,
    },
  });
  await invalidateFeatureRules();
  try {
    const value = screenSchema.parse((await populatedScreen()).body);
    expect(value.sections.heatmaps).toMatchObject({
      status: 'unavailable',
      error: { code: 'FEATURE_DISABLED' },
    });
    expect(value.sections.watchlist.status).toBe('unavailable');
  } finally {
    await db.featureFlag.delete({ where: { id: flag.id } });
    await invalidateFeatureRules();
  }
});
it('supports a paired display and rejects its token after unpairing', async () => {
  const token = randomBytes(32).toString('hex'),
    device = await db.device.create({
      data: {
        serialHash: tokenHash('screen:' + token),
        serialSuffix: token.slice(-4),
        tokenHash: tokenHash(token),
        ownerId: owner,
        name: 'Screen test',
        settings: {},
      },
    });
  try {
    const value = screenSchema.parse(
      (
        await request(app)
          .get('/api/v1/screen')
          .set('Authorization', 'Bearer ' + token)
          .expect(200)
      ).body,
    );
    expect(value.sections.header).toMatchObject({ data: { displayName: 'Endpoint test viewer' } });
    await db.device.update({
      where: { id: device.id },
      data: { ownerId: null, generation: { increment: 1 } },
    });
    await request(app)
      .get('/api/v1/screen')
      .set('Authorization', 'Bearer ' + token)
      .expect(403);
  } finally {
    await db.device.delete({ where: { id: device.id } });
  }
});
it('replays screen invalidations only to their owner and never publishes one globally', async () => {
  const payload = { sectionIds: ['news'], updatedAt: new Date().toISOString(), stale: false };
  await expect(publishStream('screen.updated', payload)).rejects.toThrow('Private streams');
  const secret = await publishStream(
      'screen.updated',
      { ...payload, sectionIds: ['signals'] },
      undefined,
      'fixture',
      second,
    ),
    visible = await publishStream('screen.updated', payload, undefined, 'fixture', owner);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No port');
  const controller = new AbortController();
  try {
    const response = await fetch(
      'http://127.0.0.1:' + address.port + '/api/v1/stream?topics=screen',
      {
        headers: { Cookie: viewer.cookie(), 'Last-Event-ID': String(secret.id - 1) },
        signal: controller.signal,
      },
    );
    expect(response.status).toBe(200);
    const reader = response.body!.getReader(),
      timer = setTimeout(() => controller.abort(), 5000);
    let text = '';
    try {
      while (!text.includes('id: ' + visible.id + '\n')) {
        const chunk = await reader.read();
        if (chunk.done) break;
        text += new TextDecoder().decode(chunk.value);
      }
      expect(text).toContain('event: screen.updated');
      expect(text).not.toContain('"sectionIds":["signals"]');
    } finally {
      clearTimeout(timer);
      await reader.cancel();
    }
  } finally {
    controller.abort();
    closeStreams();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
