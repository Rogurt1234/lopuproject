import { DateTime } from 'luxon';
import { db } from '../../src/db/client.js';
import { loadImageFixtures } from './v35-images.js';
import { loadClientErrorFixtures } from './v36-client-errors.js';
import { assertTestDatabase } from '../../scripts/test-environment.mjs';
import { config } from '../../src/config.js';
import { CITIES } from '../../src/db/seed.js';
import { loadNewsFixtures } from './news-fixtures.js';
import { writeCache as saveCache } from '../../src/services/cache.js';
const writeCache = (key: string, payload: unknown, ttl: number) =>
  saveCache(key, payload, ttl, 'fixture');
import { dayRange, ZONE } from '../../src/lib/time.js';
import { loadV3Fixtures } from './v3.js';
import { loadV4Fixtures } from './v4.js';
import { loadV7Fixtures } from './v7.js';
import { loadV8Fixtures } from './v8.js';
import { loadForecastFixtures } from './v9-forecast.js';
import { precomputeNewsRankings } from '../../src/services/news.js';
import { beginProjection, completeProjection } from '../../src/services/story-projection-state.js';
import { loadDailyFixtures } from './v10-daily.js';
import { loadAdminFixtures } from './v11-admin.js';
import { loadQualityFixtures } from './v13-quality.js';
import { loadFeedbackFixtures } from './v14-feedback.js';
import { loadAnalyticsFixtures } from './v15-analytics.js';
import { loadEmailFixtures } from './v16-email.js';
import { loadPushFixtures } from './v17-push.js';
import { loadExperimentFixtures } from './v18-experiments.js';
import { loadReleaseFixtures } from './v19-releases.js';
import { loadTranslationFixtures } from './v20-translations.js';
import { loadNarrationFixtures } from './v21-narration.js';
import { loadCoverageFixtures } from './v22-coverage.js';
import { loadStorySummaryFixtures } from './v23-summary.js';
import { loadOfficialSourceFixtures } from './v24-official.js';
import { loadClassifierFixtures } from './v25-classifiers.js';

export async function loadFixtures({ expanded = false } = {}) {
  assertTestDatabase({
    ...process.env,
    NODE_ENV: config.NODE_ENV,
    DATABASE_URL: config.DATABASE_URL,
  });
  await writeCache('system:fixtures', { mode: 'fixtures' }, 365 * 86400_000);
  const now = DateTime.now().setZone(ZONE),
    hour = now.startOf('hour');
  const ttl = 24 * 60 * 60_000;
  await loadNewsFixtures(now, ttl);
  for (const city of CITIES) {
    await writeCache(
      `air:${city.id}`,
      { pm25: 5.2, pm10: 9.8, europeanAqi: 22, alderPollen: 0, birchPollen: 0, grassPollen: 0 },
      ttl,
    );
    await writeCache(`uv:${city.id}`, { uvIndexMax: 0.8 }, ttl);
    await writeCache(
      `weather:${city.id}`,
      {
        current: {
          tempC: 2.4,
          feelsLikeC: -1.2,
          windMs: 5.3,
          windDir: 240,
          precipMm: 0.1,
          code: 3,
        },
        hourly: Array.from({ length: 48 }, (_, i) => ({
          time: hour.plus({ hours: i }).toUTC().toISO(),
          tempC: Math.round((2 + 3 * Math.sin(i / 5)) * 10) / 10,
          precipProb: (i % 6) * 10,
          code: i % 4 === 0 ? 61 : 3,
        })),
        daily: Array.from({ length: 7 }, (_, i) => {
          const date = now.startOf('day').plus({ days: i });
          return {
            date: date.toISODate(),
            minC: -2 + i / 2,
            maxC: 4 + i / 2,
            precipMm: i % 3,
            code: i % 2 ? 3 : 61,
            sunrise: date.plus({ hours: 8, minutes: 30 }).toISO(),
            sunset: date.plus({ hours: 16, minutes: 5 }).toISO(),
          };
        }),
      },
      ttl,
    );
  }
  for (const language of ['et', 'en']) await writeCache(`warnings:${language}`, [], ttl);
  const stop = { id: '1627', name: 'Estonia', lat: 59.4329, lon: 24.7503, code: '21201-1' };
  await db.transportStop.upsert({ where: { id: stop.id }, create: stop, update: stop });
  await writeCache('transport:stops', { count: 1 }, ttl);
  await writeCache(
    'transport:departures:1627',
    [
      {
        route: '18',
        mode: 'bus',
        destination: 'Viru keskus',
        scheduledAt: now.plus({ minutes: 4 }).toUTC().toISO(),
        expectedAt: now.plus({ minutes: 5 }).toUTC().toISO(),
        delaySeconds: 60,
        realtime: true,
      },
    ],
    ttl,
  );
  for (const day of ['today', 'tomorrow'] as const) {
    const { start, end } = dayRange(day);
    const slots = Array.from({ length: (end.getTime() - start.getTime()) / 900_000 }, (_, i) => ({
      from: new Date(start.getTime() + i * 900_000),
      to: new Date(start.getTime() + (i + 1) * 900_000),
      price: Math.round((45 + 35 * Math.sin((i - 20) / 15)) * 100) / 100,
    }));
    await db.$transaction(
      slots.map((slot) =>
        db.electricityPrice.upsert({
          where: { area_from: { area: 'ee', from: slot.from } },
          create: { area: 'ee', from: slot.from, to: slot.to, priceEurMwh: slot.price },
          update: { to: slot.to, priceEurMwh: slot.price },
        }),
      ),
    );
    await writeCache(`electricity:${start.toISOString()}`, { resolutionMinutes: 15 }, ttl);
  }
  await writeCache(
    'currency:EUR',
    {
      base: 'EUR',
      date: now.toISODate(),
      rates: [
        { code: 'USD', rate: 1.0957, changePct: -0.164 },
        { code: 'GBP', rate: 0.83504, changePct: -0.3 },
        { code: 'SEK', rate: 11.208, changePct: 0.049 },
        { code: 'NOK', rate: 10.685, changePct: -0.308 },
        { code: 'PLN', rate: 4.4678, changePct: -0.357 },
      ],
    },
    ttl,
  );
  const rateHistory: Record<string, Record<string, number>> = {};
  for (let i = 29; i >= 0; i--) {
    const date = now.minus({ days: i });
    if (date.weekday > 5) continue;
    const key = date.toISODate()!;
    rateHistory[key] = {
      USD: 1.09 + i / 10000,
      GBP: 0.83 + i / 10000,
      SEK: 11.2 + i / 1000,
      NOK: 10.6 + i / 1000,
      PLN: 4.4 + i / 1000,
    };
  }
  for (const [date, rates] of Object.entries(rateHistory))
    await db.$transaction(
      Object.entries(rates).map(([code, rate]) =>
        db.currencyRate.upsert({
          where: { date_code: { date, code } },
          create: { date, code, rate },
          update: { rate },
        }),
      ),
    );
  for (const code of ['USD', 'GBP', 'SEK', 'NOK', 'PLN'])
    for (const days of [7, 30, 365, 1826])
      await writeCache(
        `currency:history:${code}:${days}:${now.toISODate()}`,
        {
          rates: Object.fromEntries(
            Object.entries(rateHistory)
              .slice(-days)
              .map(([date, rates]) => [date, { [code]: rates[code] }]),
          ),
        },
        ttl,
      );
  await loadV3Fixtures(now.toUTC());
  await loadV4Fixtures(now.toJSDate());
  await loadV7Fixtures();
  await loadV8Fixtures();
  if (expanded) {
    await loadForecastFixtures();
    await loadDailyFixtures();
    await loadAdminFixtures();
    await loadQualityFixtures();
    await loadFeedbackFixtures();
    await loadAnalyticsFixtures();
    await loadEmailFixtures();
    await loadPushFixtures();
    await loadExperimentFixtures();
    await loadReleaseFixtures();
    await loadTranslationFixtures();
    await loadNarrationFixtures();
    await loadCoverageFixtures();
    await loadStorySummaryFixtures();
    await loadOfficialSourceFixtures();
    await loadClassifierFixtures();
    await loadImageFixtures();
    await loadClientErrorFixtures();
    await (await import('./v38-transport.js')).loadTransportFixtures();
    for (const kind of ['stories', 'events'] as const)
      await completeProjection(kind, await beginProjection(kind, new Date()));
  }
  await precomputeNewsRankings();
}
