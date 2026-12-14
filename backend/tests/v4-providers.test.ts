import { beforeAll, beforeEach, afterAll, afterEach, it, expect, vi } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { seed } from '../src/db/seed.js';
import { provider, sourceText, sourceJson } from '../src/services/maps/provider.js';
import { writeCache } from '../src/services/cache.js';
import { sourceHealth, recordSource, sourceConfigured } from '../src/services/maps/sources.js';
import { natural, disasters, wildfires } from '../src/services/maps/hazards.js';
import { conflict } from '../src/services/maps/conflict.js';
import { flights } from '../src/services/maps/flights.js';
import { estonianWarnings, europeanWarnings } from '../src/services/maps/warnings.js';
import {
  worldBank,
  tradeWithEstonia,
  travelAdvisory,
  capitalWeather,
} from '../src/services/maps/countries.js';
import { centralBanks } from '../src/services/signals/central-banks.js';
import { commodities } from '../src/services/signals/commodities.js';
import { macro } from '../src/services/signals/macro.js';
import { interconnectors, grid } from '../src/services/maps/baltic.js';
import { refreshLayer, layerCollection } from '../src/services/maps/layers.js';
import * as projectionState from '../src/services/story-projection-state.js';
import { z } from 'zod';
const mode = config.MOCK_MODE,
  key = config.FIRMS_MAP_KEY,
  mock = vi.fn<typeof fetch>();
const json = (data: unknown) =>
  new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
const now = Date.now(),
  stamp = new Date(now).toISOString(),
  unix = Math.floor(now / 1000);
beforeAll(async () => {
  config.MOCK_MODE = false;
  await seed();
});
beforeEach(async () => {
  config.MOCK_MODE = false;
  config.FIRMS_MAP_KEY = key;
  mock.mockReset();
  vi.stubGlobal('fetch', mock);
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'v4:' } } });
  await db.dataSourceState.updateMany({
    data: { nextRequestAt: null, lastError: null, requestCount: 0 },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  config.MOCK_MODE = mode;
  config.OPENSKY_LICENSED = false;
  config.FIRMS_MAP_KEY = key;
});
afterAll(async () => {
  await db.$disconnect();
});
it('retries transient failures with backoff and then caches real provider data', async () => {
  mock
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(json({ value: 2 }));
  const parse = z.object({ value: z.number() }).parse;
  const first = await provider('usgs', 'wire-retry', 10000, parse, () =>
    sourceJson('https://earthquake.usgs.gov/test').then(parse),
  );
  expect(first.data).toEqual({ value: 2 });
  expect(first.stale).toBe(false);
  expect(mock).toHaveBeenCalledTimes(2);
  const second = await provider('usgs', 'wire-retry', 10000, parse, async () => {
    throw new Error('Cache expected');
  });
  expect(second.data).toEqual({ value: 2 });
  expect((await db.apiCache.findUniqueOrThrow({ where: { key: 'v4:wire-retry' } })).origin).toBe(
    'real',
  );
});
it('falls back only to real cached values and reports stale after upstream failure', async () => {
  await writeCache('v4:wire-fallback', { value: 3 }, -1000, 'real');
  mock.mockRejectedValue(new Error('offline'));
  const parse = z.object({ value: z.number() }).parse,
    r = await provider('eonet', 'wire-fallback', 10000, parse, () =>
      sourceJson('https://eonet.gsfc.nasa.gov/test').then(parse),
    );
  expect(r.data).toEqual({ value: 3 });
  expect(r.stale).toBe(true);
  expect(r.available).toBe(false);
  expect((await sourceHealth()).find((s) => s.id === 'eonet')?.available).toBe(false);
});
it('honours rate-limit cooldown, timeout signals, missing keys and explicit mock network isolation', async () => {
  mock.mockResolvedValue(new Response('', { status: 429, headers: { 'Retry-After': '120' } }));
  const result = await provider('gdacs', 'wire-rate', 1, z.string().parse, () =>
    sourceText('https://gdacs.org/test'),
  );
  expect(result.available).toBe(false);
  expect(mock).toHaveBeenCalledTimes(1);
  const state = await db.dataSourceState.findUniqueOrThrow({ where: { id: 'gdacs' } });
  expect(+state.nextRequestAt!).toBeGreaterThan(Date.now() + 100000);
  await provider('gdacs', 'wire-rate-second', 1, z.string().parse, () =>
    sourceText('https://gdacs.org/test'),
  );
  expect(mock).toHaveBeenCalledTimes(1);
  expect(mock.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal);
  config.FIRMS_MAP_KEY = '';
  expect(sourceConfigured('firms')).toBe(false);
  expect((await wildfires()).available).toBe(false);
  config.MOCK_MODE = true;
  await expect(sourceText('https://example.org')).rejects.toThrow('mock');
});
it('rejects non-JSON HTTP 200 and oversized responses without producing invented rows', async () => {
  mock.mockImplementation(async () => new Response('<html>Unavailable</html>'));
  expect(
    (
      await provider('usgs', 'wire-malformed', 1000, z.unknown().parse, () =>
        sourceJson('https://earthquake.usgs.gov/malformed'),
      )
    ).data,
  ).toBeNull();
  mock.mockImplementation(async () => new Response('too large'));
  await expect(sourceText('https://example.org', { maxBytes: 2 })).rejects.toThrow(
    'RESPONSE_TOO_LARGE',
  );
});
const quake = () => ({
  type: 'FeatureCollection',
  features: [
    {
      id: 'wire-quake',
      geometry: { type: 'Point', coordinates: [24.9, 59.5, 3] },
      properties: {
        title: 'Real wire quake',
        mag: 5,
        time: now - 60000,
        updated: now,
        url: 'https://usgs.gov/event',
      },
    },
  ],
});
const gdacs = () => ({
  type: 'FeatureCollection',
  features: [
    {
      geometry: { type: 'Point', coordinates: [25, 59] },
      properties: {
        eventid: 1,
        eventtype: 'FL',
        name: 'Flood',
        alertlevel: 'Orange',
        fromdate: stamp,
        todate: new Date(now + 86400000).toISOString(),
      },
    },
  ],
});
it('ingests and persists source-specific observations and preserves cached layers', async () => {
  mock.mockResolvedValue(json(quake()));
  await refreshLayer('earthquakes');
  const result = await layerCollection('earthquakes', { bbox: [24, 59, 26, 60] });
  expect(result.features.some((f) => f.properties.title === 'Real wire quake')).toBe(true);
  expect(
    result.features.find((f) => f.properties.title === 'Real wire quake')?.properties.severity,
  ).toBe(63);
});
it('loads EONET and GDACS with verified schemas and a credited fallback', async () => {
  mock.mockImplementation(async (input) =>
    String(input).includes('eonet')
      ? json({
          events: [
            {
              id: 'natural-wire',
              title: 'Storm',
              link: 'https://nasa.gov/',
              closed: null,
              categories: [{ id: 'severeStorms', title: 'Storms' }],
              sources: [],
              geometry: [{ date: stamp, type: 'Point', coordinates: [20, 40] }],
            },
          ],
        })
      : json(gdacs()),
  );
  expect((await natural()).data?.[0]?.severity).toBe(70);
  expect((await disasters()).data?.length).toBe(6);
});
it('uses GDACS natural alerts when EONET has no usable data', async () => {
  mock.mockImplementation(async (input) =>
    String(input).includes('eonet') ? new Response('', { status: 500 }) : json(gdacs()),
  );
  const r = await natural();
  expect(r.data?.[0]?.source).toBe('gdacs');
  expect(r.data?.[0]?.data.fallbackFor).toBe('eonet');
});
it('retrieves FIRMS only when a key is configured and clusters its CSV', async () => {
  config.FIRMS_MAP_KEY = 'wire-test-key';
  mock.mockResolvedValue(
    new Response('latitude,longitude,acq_date,acq_time,frp\n59,25,2026-11-30,1200,10'),
  );
  const r = await wildfires();
  expect(r.available).toBe(true);
  expect(r.data?.[0]?.data.detectionCount).toBe(1);
});
it('downloads GDELT exports, skips not-yet-published files and aggregates by country/day', async () => {
  const cells = Array<string>(61).fill('');
  cells[0] = '9912345678';
  cells[28] = '19';
  cells[53] = 'EN';
  cells[59] = stamp.replace(/[-:T]/g, '').slice(0, 14);
  cells[60] = 'https://news.err.ee/test';
  const zip = zipSync({ 'export.CSV': strToU8(cells.join('\t')) });
  let attempt = 0;
  mock.mockImplementation(async (input) =>
    String(input).endsWith('lastupdate.txt')
      ? new Response('100 abc https://data.gdeltproject.org/gdeltv2/20261130120000.export.CSV.zip')
      : ++attempt === 1
        ? new Response('', { status: 404 })
        : new Response(Buffer.from(zip)),
  );
  const r = await conflict();
  expect(r.available).toBe(true);
  expect(r.data?.[0]?.geometry.type).toMatch(/Polygon/);
  expect(r.data?.[0]?.data.aggregate).toBe('country-day');
  expect(r.data?.[0]?.data.exportFile).toContain('20261130114500');
});
it('retrieves licensed global OpenSky flights once and reuses the 60-second cache', async () => {
  mock.mockResolvedValue(
    json({ time: unix, states: [['wireflight', 'WIRE', 'Estonia', unix, null, 25, 59.5]] }),
  );
  config.OPENSKY_LICENSED = true;
  const r = await flights([24, 59, 26, 61]);
  expect(r.available).toBe(true);
  expect(r.data).toHaveLength(1);
  expect(String(mock.mock.calls[0]![0])).toContain('/api/states/all?extended=1');
  expect((await flights([24, 59, 26, 61])).data).toHaveLength(1);
  expect(mock).toHaveBeenCalledTimes(1);
});
it('loads national and European warnings while retaining original source metadata', async () => {
  const xml =
    '<warnings><warning><timestamp>' +
    unix +
    '</timestamp><area_est>Harju maakond</area_est><area_eng>Harju county</area_eng><content_est>Jäiteoht. 2026-11-30 20:00 - 2026-12-01 14:00</content_est><content_eng>Ice risk. 2026-11-30 20:00 - 2026-12-01 14:00</content_eng></warning></warnings>';
  mock.mockImplementation(async (input) =>
    String(input).includes('hoiatus')
      ? new Response(xml)
      : String(input).endsWith('meteoalarm.org/')
        ? new Response('<a href="/feeds/meteoalarm-legacy-atom-estonia">EE</a>')
        : new Response(
            '<feed><entry><id>https://meteoalarm.org/ee</id><title>Warning</title><updated>' +
              stamp +
              '</updated><expires>' +
              new Date(now + 86400000).toISOString() +
              '</expires><severity>Severe</severity><polygon>58,24 59,24 59,25 58,24</polygon></entry></feed>',
          ),
  );
  const ee = await estonianWarnings();
  expect(ee.available).toBe(true);
  expect(ee.data?.[0]?.countries).toEqual(['EE']);
  expect(ee.data?.[0]?.startedAt.toISOString()).toBe(new Date(unix * 1000).toISOString());
  const eu = await europeanWarnings();
  expect(eu.data?.[0]?.severity).toBe(75);
});
it('reads real border capacity and exposes unknown cable status instead of inferring outage from zero flow', async () => {
  mock.mockImplementation(async (input) =>
    String(input).includes('cross-border/latest')
      ? json({
          success: true,
          data: [{ timestamp: unix, finland: 0, latvia: 100, estlink_1: 0, estlink_2: 0 }],
        })
      : String(input).includes('with-plan')
        ? json({
            success: true,
            data: {
              real: [
                {
                  timestamp: unix,
                  production: 1000,
                  consumption: 900,
                  system_balance: 100,
                  production_renewable: 400,
                  solar_energy_production: 50,
                },
              ],
            },
          })
        : json({
            success: true,
            data: [{ timestamp: unix, in_ntc: 1000, out_ntc: 1000, in_atc: 900, out_atc: 900 }],
          }),
  );
  const links = await interconnectors();
  expect(links.interconnectors[0]!.status).toBeNull();
  expect(links.interconnectors[0]!.capacityExportMw).toBeNull();
  expect(links.interconnectors[2]!.status).toBe('normal');
  const power = await grid();
  expect(power.productionMw).toBe(1000);
  expect(power.mix.reduce((sum, row) => sum + row.mw, 0)).toBe(1000);
});
it('fetches World Bank, Statistics Estonia, capital weather and MFA country-presence metadata', async () => {
  const months = Array.from({ length: 12 }, (_, i) => '2025M' + String(i + 1).padStart(2, '0'));
  mock.mockImplementation(async (input, options) => {
    const url = String(input);
    if (url.includes('worldbank'))
      return json([
        {},
        [{ indicator: { id: 'SP.POP.TOTL', value: 'Population' }, date: '2025', value: 1000000 }],
      ]);
    if (url.includes('andmed.stat.ee'))
      return options?.method === 'POST'
        ? json({
            class: 'dataset',
            id: ['FLOW', 'PART_COUNTRY', 'TIME'],
            size: [2, 1, 12],
            dimension: {
              FLOW: { category: { index: { EXP: 0, IMP: 1 } } },
              PART_COUNTRY: { category: { index: { FI: 0 } } },
              TIME: { category: { index: months } },
            },
            value: Array.from({ length: 24 }, (_, i) => (i < 12 ? 10 : 20)),
          })
        : json({
            variables: [
              { code: 'FLOW', values: ['EXP', 'IMP'], valueTexts: ['Exports', 'Imports'] },
              { code: 'PART_COUNTRY', values: ['FI'], valueTexts: ['Finland'] },
              { code: 'ContentsCode', values: ['TRD_VAL'], valueTexts: ['Value'] },
              { code: 'TIME', values: months, valueTexts: months },
            ],
          });
    if (url.includes('open-meteo'))
      return json({
        current: { time: unix, temperature_2m: 3, wind_speed_10m: 4, weather_code: 3 },
      });
    if (url.endsWith('.ee/')) return new Response('<a href="/sihtkoht/soome/">Soome</a>');
    return new Response('<html>reisitargalt<title>Soome &#8211; Reisi Targalt</title></html>');
  });
  expect((await worldBank('FI')).data?.[1][0]?.value).toBe(1000000);
  expect((await tradeWithEstonia('FI')).data).toEqual({
    year: 2025,
    exportsEur: 120,
    importsEur: 240,
  });
  expect((await travelAdvisory('FI', 'Soome')).data).toEqual({
    exists: true,
    title: 'Soome',
    url: 'https://reisitargalt.vm.ee/sihtkoht/soome/',
  });
  expect((await capitalWeather('FI', 'Helsinki')).data?.tempC).toBe(3);
});
it('keeps absent trade/capital data unavailable and does not turn a missing MFA page into a warning', async () => {
  expect((await tradeWithEstonia('EE')).stale).toBe(false);
  mock.mockResolvedValue(json({ variables: [] }));
  expect((await tradeWithEstonia('AQ')).data).toBeNull();
  mock.mockResolvedValue(new Response('<a href="/sihtkoht/soome/">FI</a>'));
  expect((await travelAdvisory('AQ', 'Antarktika')).data?.exists).toBe(false);
  expect((await capitalWeather('AQ', null)).available).toBe(false);
});
it('reads official bank rates and their published meeting dates', async () => {
  mock.mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('data-api.ecb'))
      return new Response('TIME_PERIOD,OBS_VALUE\n2026-11-01,2.5\n');
    if (url.includes('mgcgc'))
      return new Response('<dt>17/12/2026</dt><dd>monetary policy meeting Day 2</dd>');
    if (url.includes('fomccalendars'))
      return new Response(
        '2026 FOMC Meetings <div class="fomc-meeting__month">December</div><div class="fomc-meeting__date">8-9</div>',
      );
    if (url.includes('openmarket'))
      return new Response('<h4>2026</h4><tr><td>September 17</td><td>3.75-4.00</td></tr>');
    if (url.includes('Bank-Rate')) return new Response('<tr><td>05 Nov 26</td><td>4.00</td></tr>');
    return new Response('Next due: 17 December 2026');
  });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  try {
    const result = await centralBanks();
    expect(result.banks.every((bank) => bank.available && bank.nextMeeting)).toBe(true);
    expect(result.banks[0]!.rates).toHaveLength(3);
  } finally {
    vi.useRealTimers();
  }
});
it('returns futures with truthful units', async () => {
  mock.mockImplementation(async (input) =>
    String(input).includes('finance.yahoo')
      ? json({
          chart: {
            result: [
              {
                meta: {
                  regularMarketPrice: 100,
                  regularMarketTime: unix,
                  currency: 'USD',
                  previousClose: 95,
                },
              },
            ],
          },
        })
      : String(input).includes('/bets?')
        ? json([{ createdTime: now - 8 * 86400000, probAfter: 0.4 }])
        : json([
            {
              id: 'wire-world',
              question: 'Will Ukraine reach a ceasefire?',
              probability: 0.6,
              lastUpdatedTime: now,
            },
          ]),
  );
  const quotes = await commodities();
  expect(quotes.items).toHaveLength(4);
  expect(quotes.items[3]!.unit).toBe('US cents/bushel');
});
it('requests paired Eurostat series with current classification codes and retains internal null observations', async () => {
  mock.mockResolvedValue(
    json({
      class: 'dataset',
      id: ['geo', 'time'],
      size: [2, 3],
      dimension: {
        geo: { category: { index: { EE: 0, EU27_2020: 1 } } },
        time: { category: { index: { '2026-09': 0, '2026-10': 1, '2026-11': 2 } } },
      },
      value: [2.5, null, 2.7, 2, 2.1, 2.2],
    }),
  );
  const r = await macro('ee');
  expect(r.indicators).toHaveLength(3);
  expect(r.indicators[0]!.values[1]!.value).toBeNull();
  expect(
    mock.mock.calls
      .map((call) => String(call[0]))
      .some(
        (url) =>
          url.includes('RCH_A') &&
          url.includes('coicop18=TOTAL') &&
          url.includes('geo=EE&geo=EU27_2020'),
      ),
  ).toBe(true);
  expect(
    mock.mock.calls.map((call) => String(call[0])).some((url) => url.includes('age=TOTAL')),
  ).toBe(true);
  expect(
    mock.mock.calls.map((call) => String(call[0])).some((url) => url.includes('CLV_PCH_PRE')),
  ).toBe(true);
});
it('records source failures and sanitises details in source health', async () => {
  await recordSource('worldbank', false, 'UPSTREAM_UNAVAILABLE');
  const health = await sourceHealth();
  expect(health.find((s) => s.id === 'worldbank')?.lastError).toBe('UPSTREAM_UNAVAILABLE');
  expect(health.find((s) => s.id === 'worldbank')?.available).toBe(false);
});
it('refreshes all map adapters without changing the uniform stored shape', async () => {
  config.FIRMS_MAP_KEY = 'unit-key';
  const previousNewsHealth = await db.dataSourceState.findUnique({ where: { id: 'news-events' } });
  vi.spyOn(projectionState, 'projectionFreshness').mockResolvedValue({
    updatedAt: stamp,
    stale: true,
  });
  mock.mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('eonet')) return json({ events: [] });
    if (url.includes('gdacs')) return json(gdacs());
    if (url.includes('firms'))
      return new Response('latitude,longitude,acq_date,acq_time,frp\n59,25,2026-11-30,1200,10');
    if (url.includes('meteoalarm.org/feeds/')) return new Response('<feed/>');
    if (url.endsWith('meteoalarm.org/'))
      return new Response('<a href="/feeds/meteoalarm-legacy-atom-estonia">EE</a>');
    if (url.includes('hoiatus')) return new Response('<warnings/>');
    if (url.includes('adsb.lol')) return json({ now, ac: [] });
    if (url.endsWith('lastupdate.txt'))
      return new Response(
        '0 hash https://data.gdeltproject.org/gdeltv2/20261130120000.export.CSV.zip',
      );
    const cells = Array<string>(61).fill('');
    cells[0] = '9912345679';
    cells[28] = '19';
    cells[53] = 'FI';
    cells[59] = stamp.replace(/[-:T]/g, '').slice(0, 14);
    cells[60] = 'https://yle.fi/test';
    return new Response(Buffer.from(zipSync({ 'events.CSV': strToU8(cells.join('\t')) })));
  });
  const story = await db.story.create({ data: { title: 'Helsinki storm' } });
  await db.newsSource.updateMany({
    where: { id: { in: ['err-en', 'bbc'] } },
    data: { active: true },
  });
  const article = await db.article.create({
    data: {
      sourceId: 'err-en',
      guid: 'v4-map-news',
      url: 'https://news.err.ee/v4-map-news',
      title: 'Helsinki storm',
      summary: 'A storm in Helsinki, Finland.',
      publishedAt: new Date(),
      storyId: story.id,
      countries: [{ iso2: 'FI', confidence: 1 }],
      location: { name: 'Helsinki', lat: 60.17, lon: 24.94 },
      geoVersion: 1,
    },
  });
  await db.worldEvent.create({
    data: {
      id: story.id,
      storyId: story.id,
      title: article.title,
      category: 'disaster',
      importance: 70,
      isBreaking: false,
      location: { name: 'Helsinki', lat: 60.17, lon: 24.94 },
      countries: [{ iso2: 'FI', confidence: 1 }],
      articleIds: [article.id],
      outletCount: 1,
      startedAt: new Date(),
      signature: 'wire-map-news',
    },
  });
  const secondArticle = await db.article.create({
    data: {
      sourceId: 'bbc',
      guid: 'v4-map-news-bbc',
      url: 'https://www.bbc.com/v4-map-news',
      title: article.title,
      summary: article.summary,
      publishedAt: new Date(Date.now() - 1000),
      storyId: story.id,
      countries: [{ iso2: 'FI', confidence: 1 }],
      location: { name: 'Helsinki', lat: 60.17, lon: 24.94 },
      geoVersion: 1,
    },
  });
  await db.worldEvent.update({
    where: { id: story.id },
    data: { articleIds: [article.id, secondArticle.id], outletCount: 2 },
  });
  for (const id of [
    'natural',
    'disasters',
    'wildfires',
    'conflict',
    'weather-alerts',
    'news-events',
  ] as const)
    await refreshLayer(id);
  const storedNews = await db.geoEvent.findFirstOrThrow({
    where: { layer: 'news-events', externalId: story.id },
  });
  expect(storedNews.sourceUrl).toBe(article.url);
  const projectedNews = await db.worldEvent.findUniqueOrThrow({ where: { id: story.id } });
  expect(storedNews.updatedAt).toEqual(projectedNews.updatedAt);
  const currentNewsHealth = await db.dataSourceState.findUnique({ where: { id: 'news-events' } });
  expect(currentNewsHealth?.lastSuccessAt ?? null).toEqual(
    previousNewsHealth?.lastSuccessAt ?? null,
  );
  const cachedNews = await layerCollection('news-events', {});
  expect(cachedNews.stale).toBe(true);
  expect(cachedNews.features.map((feature) => feature.id)).toContain(storedNews.id);
  await refreshLayer('flights', [24, 59, 26, 61]);
  expect((await layerCollection('natural', {})).type).toBe('FeatureCollection');
});
it('treats zero-dimension or multi-series Eurostat data as unavailable rather than a server error', async () => {
  mock.mockResolvedValue(
    json({
      class: 'dataset',
      id: ['unit', 'time'],
      size: [0, 1],
      dimension: {
        unit: { category: { index: {} } },
        time: { category: { index: { '2026-10': 0 } } },
      },
      value: [],
    }),
  );
  const r = await macro('eu');
  expect(r.available).toBe(false);
  expect(r.indicators.every((i) => i.values.length === 0 && i.stale)).toBe(true);
});
