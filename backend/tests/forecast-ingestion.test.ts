import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { z } from 'zod';
import { forecastService } from '../src/services/forecast/service.js';
import { collectForecastData, collectCalendar } from '../src/services/forecast/collection.js';
import {
  collectPrices,
  collectWeatherRun,
  parseWeather,
  parseEntsoePrices,
} from '../src/services/forecast/collectors.js';
import { storeObservations } from '../src/services/forecast/observations.js';
import {
  forecastFetch,
  forecastSourceConfigured,
  initializeForecastSources,
  weatherPoints,
} from '../src/services/forecast/sources.js';
vi.mock('node:timers/promises', async (original) => ({
  ...(await original<typeof import('node:timers/promises')>()),
  setTimeout: async () => undefined,
}));
const previous = {
  MOCK_MODE: config.MOCK_MODE,
  ENTSOE_TOKEN: config.ENTSOE_TOKEN,
  FINGRID_API_KEY: config.FINGRID_API_KEY,
  FORECAST_SERVICE_TOKEN: config.FORECAST_SERVICE_TOKEN,
  FORECAST_ENABLED: config.FORECAST_ENABLED,
};
const from = new Date('2026-04-04T00:00:00Z'),
  to = new Date(+from + 7200000),
  ts = +from / 1000;
const weather = () =>
  weatherPoints.map(() => ({
    hourly: {
      time: ['2026-04-04T00:00', '2026-04-04T01:00Z'],
      temperature_2m: [0, null],
      wind_speed_100m: [15, 10],
      shortwave_radiation: [0, 20],
      cloud_cover: [80, 70],
    },
  }));
const xml = (resolution = 'PT60M') =>
  `<Publication_MarketDocument><TimeSeries><Period><timeInterval><start>${from.toISOString()}</start><end>${to.toISOString()}</end></timeInterval><resolution>${resolution}</resolution><Point><position>1</position><price.amount>-5</price.amount></Point></Period></TimeSeries></Publication_MarketDocument>`;
const fakeFetch = vi.fn(async (input: string | URL | Request) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  let data: unknown;
  if (url.pathname === '/api/nps/price')
    data = {
      success: true,
      data: Object.fromEntries(
        ['ee', 'fi', 'lv', 'lt'].map((a) => [
          a,
          [
            { timestamp: ts, price: -5 },
            { timestamp: ts + 3600, price: 50 },
          ],
        ]),
      ),
    };
  else if (url.pathname === '/api/system/with-plan')
    data = {
      success: true,
      data: {
        real: [
          {
            timestamp: ts,
            production: 100,
            consumption: 130,
            system_balance: -30,
            production_renewable: 40,
            solar_energy_production: 0,
          },
        ],
      },
    };
  else if (url.pathname.includes('cross-border-capacity'))
    data = {
      success: true,
      data: [{ timestamp: ts, in_atc: 400, in_ntc: 500, out_atc: null, out_ntc: 350 }],
    };
  else if (url.pathname.endsWith('cross-border'))
    data = {
      success: true,
      data: [{ timestamp: ts, finland: 20, latvia: -50, estlink_1: 10, estlink_2: 10 }],
    };
  else if (url.hostname.endsWith('open-meteo.com')) data = weather();
  else if (url.hostname === 'web-api.tp.entsoe.eu') return new Response(xml());
  else if (url.hostname === 'data.fingrid.fi')
    data = {
      data: [{ startTime: from.toISOString(), endTime: to.toISOString(), value: null }],
      pagination: { lastPage: url.pathname.includes('/193/') ? 2 : 1 },
    };
  else throw new Error('Unexpected test URL');
  return Response.json(data);
});
let sources: Awaited<ReturnType<typeof db.forecastSource.findMany>>;
beforeAll(async () => {
  sources = await db.forecastSource.findMany();
  Object.assign(config, {
    MOCK_MODE: false,
    ENTSOE_TOKEN: 'test-only-token',
    FINGRID_API_KEY: 'test-only-key',
  });
});
beforeEach(() => {
  fakeFetch.mockClear();
  vi.stubGlobal('fetch', fakeFetch);
});
afterAll(async () => {
  await db.forecastObservation.deleteMany({
    where: { validAt: { gte: from, lt: new Date('2026-04-10') } },
  });
  await db.forecastCheckpoint.deleteMany({
    where: { from: { gte: from, lt: new Date('2026-04-10') } },
  });
  await db.forecastSource.deleteMany();
  if (sources.length)
    await db.forecastSource.createMany({
      data: sources.map((row) => ({ ...row, gaps: z.array(z.string()).parse(row.gaps) })),
    });
  Object.assign(config, previous);
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('collects actual source units and original run provenance, resumes checkpoints, and keeps token datasets distinct', async () => {
  const result = await collectForecastData({
    from,
    to,
    kinds: [
      'prices',
      'system',
      'capacity',
      'weather',
      'weather-runs',
      'calendar',
      'entsoe',
      'fingrid',
    ],
  });
  expect(result.failures).toEqual([]);
  expect(result.written).toBeGreaterThan(400);
  const original = await db.forecastObservation.findFirstOrThrow({
    where: { kind: 'weather-forecast', validAt: from },
  });
  expect(original.provenance).toBe('as-issued');
  expect(+original.availableAt).toBe(+from + 8 * 3600000);
  expect(original.values).toMatchObject({ wind100m: 15, temperature: 0 });
  const count = fakeFetch.mock.calls.length;
  const resumed = await collectForecastData({
    from,
    to,
    kinds: [
      'prices',
      'system',
      'capacity',
      'weather',
      'weather-runs',
      'calendar',
      'entsoe',
      'fingrid',
    ],
  });
  expect(resumed.written).toBe(0);
  expect(resumed.skipped).toBeGreaterThan(0);
  expect(fakeFetch).toHaveBeenCalledTimes(count);
  expect(
    await db.forecastObservation.count({
      where: { provider: 'entsoe', area: { in: ['SE1', 'SE3'] } },
    }),
  ).toBe(2);
  expect(
    await db.forecastObservation.count({ where: { provider: 'fingrid', validAt: from } }),
  ).toBe(5);
});
it('retries transient failures, retains the last real rows, and stops denied backfill storms', async () => {
  const before = await db.forecastObservation.count({ where: { kind: 'price', validAt: from } });
  fakeFetch.mockRejectedValueOnce(new Error('timeout'));
  expect(await collectPrices(from, to)).toBe(8);
  expect(fakeFetch).toHaveBeenCalledTimes(2);
  fakeFetch.mockImplementationOnce(async () => new Response('', { status: 429 }));
  const failed = await collectForecastData({
    from,
    to: new Date('2026-06-01'),
    kinds: ['prices'],
    force: true,
  });
  expect(failed.failures).toEqual(['prices:2026-04-04']);
  expect(await db.forecastObservation.count({ where: { kind: 'price', validAt: from } })).toBe(
    before,
  );
  expect(
    (await db.forecastSource.findUniqueOrThrow({ where: { id: 'elering-prices' } })).available,
  ).toBe(false);
  expect((await db.forecastRun.findUniqueOrThrow({ where: { id: failed.id } })).status).toBe(
    'partial',
  );
  fakeFetch.mockResolvedValueOnce(
    Response.json({ success: true, data: { ee: [], fi: [], lv: [], lt: [] } }),
  );
  expect(
    (await collectForecastData({ from, to, kinds: ['prices'], force: true })).failures,
  ).toHaveLength(1);
});
it('rejects invalid archives, malformed weather, XML intervals and mock ingestion without making requests', async () => {
  await expect(collectWeatherRun(new Date('2025-01-01'))).rejects.toThrow(
    'ORIGINAL_WEATHER_ARCHIVE_UNAVAILABLE',
  );
  await expect(collectWeatherRun(new Date())).rejects.toThrow('WEATHER_RUN_NOT_AVAILABLE_YET');
  await expect(collectForecastData({ from: to, to: from })).rejects.toThrow('Invalid bounded');
  const malformed = weather();
  malformed[0]!.hourly.cloud_cover = [];
  expect(() => parseWeather(malformed, null)).toThrow('WEATHER_ARRAY_LENGTH');
  expect(() => parseEntsoePrices(xml().replace(from.toISOString(), 'invalid'), 'SE1')).toThrow(
    'INVALID_ENTSOE_INTERVAL',
  );
  expect(+parseEntsoePrices(xml('PT30M'), 'SE1')[0]!.to - +from).toBe(1800000);
  config.MOCK_MODE = true;
  await expect(collectForecastData({ from, to })).rejects.toThrow('mock mode');
  await expect(
    forecastFetch('elering-prices', 'https://dashboard.elering.ee/api/nps/price'),
  ).rejects.toThrow('forbidden');
  config.MOCK_MODE = false;
  config.ENTSOE_TOKEN = '';
  config.FINGRID_API_KEY = '';
  await initializeForecastSources();
  expect(forecastSourceConfigured('fuel-carbon')).toBe(false);
  expect((await collectForecastData({ from, to, kinds: ['entsoe', 'fingrid'] })).skipped).toBe(2);
  await expect(forecastFetch('entsoe', 'https://web-api.tp.entsoe.eu/api')).rejects.toThrow(
    'NOT_CONFIGURED',
  );
});
it('upserts corrected observations and stores leap-year calendar facts without synthetic weather', async () => {
  const observation = {
    provider: 'test-correction',
    kind: 'price',
    area: 'EE',
    validAt: from,
    to,
    availableAt: from,
    provenance: 'historical-final' as const,
    values: { price: 1 },
  };
  expect(await storeObservations([observation, { ...observation, values: { price: -2 } }])).toBe(1);
  expect(
    (await db.forecastObservation.findFirstOrThrow({ where: { provider: 'test-correction' } }))
      .values,
  ).toEqual({ price: -2 });
  expect(await collectCalendar(new Date('2024-12-24T00:30Z'), new Date('2024-12-24T02:00Z'))).toBe(
    2,
  );
  await db.forecastObservation.deleteMany({
    where: {
      provider: 'calendar',
      validAt: { gte: new Date('2024-12-24'), lt: new Date('2024-12-25') },
    },
  });
});
it('authenticates private RPC, retries temporary failures, bounds responses and hides upstream errors', async () => {
  config.FORECAST_ENABLED = true;
  config.FORECAST_SERVICE_TOKEN = 'test-private-forecast-token-'.repeat(2);
  const parse = z.object({ ok: z.literal(true) }).parse;
  fakeFetch
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(Response.json({ ok: true }));
  expect(await forecastService('/predict', parse, { datasetId: 'a'.repeat(64) })).toEqual({
    ok: true,
  });
  const options = (fakeFetch.mock.calls[0] as unknown as [URL, RequestInit])[1];
  expect(options.redirect).toBe('error');
  expect(options.signal).toBeInstanceOf(AbortSignal);
  fakeFetch.mockResolvedValueOnce(new Response('', { status: 401 }));
  await expect(forecastService('/accuracy', parse)).rejects.toMatchObject({
    code: 'FORECAST_SERVICE_UNAVAILABLE',
  });
  await expect(forecastService('/untrusted', parse)).rejects.toThrow('Invalid internal');
  fakeFetch
    .mockResolvedValueOnce(new Response('x'.repeat(2_000_001)))
    .mockResolvedValueOnce(Response.json({ bad: true }));
  await expect(forecastService('/predict', parse)).rejects.toMatchObject({
    code: 'FORECAST_SERVICE_UNAVAILABLE',
  });
  config.FORECAST_SERVICE_TOKEN = '';
  await expect(forecastService('/accuracy', parse)).rejects.toThrow('not configured');
  config.MOCK_MODE = true;
  await expect(forecastService('/accuracy', parse)).rejects.toThrow('not configured');
  config.MOCK_MODE = false;
});
