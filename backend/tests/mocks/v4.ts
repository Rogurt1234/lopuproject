import bcrypt from 'bcryptjs';
import { DateTime } from 'luxon';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { writeCache } from '../../src/services/cache.js';
import { seedMapReference } from '../../src/db/v4-seed.js';
import { definitions } from '../../src/services/maps/sources.js';
import { saveObservations } from '../../src/services/maps/store.js';
import { countryGeometry } from '../../src/services/maps/geo.js';
import { layerIds, type LayerId } from '../../src/api/v4-types.js';
import { publishStream } from '../../src/services/stream.js';
import { serializeNotification } from '../../src/services/notifications.js';
import { commodityFixtures, mockMarketSeries } from './market-fixtures.js';
import { mockBankDecision } from './central-bank-fixtures.js';
const ttl = 86400_000;
const cache = (key: string, data: unknown) => writeCache(`v4:${key}`, data, ttl, 'fixture');
export async function loadV4Fixtures(now = new Date()) {
  if (config.NODE_ENV !== 'test' && config.NODE_ENV !== 'test')
    throw new Error('V4 fixtures require mock mode or tests.');
  await seedMapReference();
  const stamp = now.toISOString(),
    past = new Date(+now - 3600_000),
    later = new Date(+now + 86400_000),
    date = stamp.slice(0, 10);
  for (const [id] of definitions)
    await db.dataSourceState.update({
      where: { id },
      data: {
        configured: true,
        available: true,
        lastAttemptAt: now,
        lastSuccessAt: now,
        lastError: null,
      },
    });
  for (const layer of layerIds.filter((id) => !['cables', 'energy'].includes(id))) {
    const geometry =
      layer === 'conflict'
        ? countryGeometry('UA')!
        : {
            type: 'Point' as const,
            coordinates:
              layer === 'earthquakes'
                ? ([23.7, 37.9] as [number, number])
                : ([24.8, 59.7] as [number, number]),
          };
    const source: Record<string, string> = {
      earthquakes: 'usgs',
      natural: 'eonet',
      disasters: 'gdacs',
      wildfires: 'firms',
      'news-events': 'news-events',
      conflict: 'gdelt',
      'weather-alerts': 'meteoalarm',
      flights: 'adsb-lol',
      ships: 'aisstream',
    };
    await saveObservations(layer as LayerId, [
      {
        externalId: `fixture-v4-${layer}`,
        title: `Demo: ${layer}`,
        geometry,
        severity: ['flights', 'ships'].includes(layer) ? 0 : 65,
        startedAt: past,
        endedAt: later,
        updatedAt: now,
        expiresAt: later,
        source: source[layer]!,
        sourceUrl: 'https://example.org/fixture',
        countries: [layer === 'conflict' ? 'UA' : layer === 'earthquakes' ? 'GR' : 'EE'],
        data: {
          fixture: true,
          count: 12,
          icao24: 'fixture',
          shipType: 70,
          topHeadlines:
            layer === 'conflict'
              ? [{ title: 'Demo coverage', url: 'https://example.org/fixture', articleId: null }]
              : undefined,
        },
      },
    ]);
  }
  for (const id of ['inflation', 'unemployment', 'gdp-growth']) {
    const periodNow = DateTime.fromJSDate(now);
    const quarterly = id === 'gdp-growth',
      count = quarterly ? 8 : 24;
    const periods = Array.from({ length: count }, (_, index) => {
      const point = quarterly
        ? periodNow.startOf('quarter').minus({ months: (count - index) * 3 })
        : periodNow.startOf('month').minus({ months: count - index });
      return quarterly ? `${point.year}-Q${point.quarter}` : point.toFormat('yyyy-MM');
    });
    const ee = periods.map(
      (_, i) =>
        (id === 'inflation' ? 3.1 : id === 'unemployment' ? 6.5 : 0.7) + (i - count + 1) * 0.02,
    );
    const eu = periods.map(
      (_, i) =>
        (id === 'inflation' ? 2.2 : id === 'unemployment' ? 6 : 0.4) + (i - count + 1) * 0.01,
    );
    await cache(`macro:aligned:${id}:v38`, {
      class: 'dataset',
      id: ['geo', 'time'],
      size: [2, count],
      dimension: {
        geo: { category: { index: { EE: 0, EU27_2020: 1 } } },
        time: { category: { index: Object.fromEntries(periods.map((value, i) => [value, i])) } },
      },
      value: [...ee, ...eu],
    });
  }
  for (const { id, symbol, currency } of commodityFixtures) {
    const { current, changePct, dailyHistory } = mockMarketSeries(symbol, +now);
    const end = Date.parse(current.time);
    await cache(`commodity:${id}:v38`, {
      price: current.close,
      currency,
      changePct,
      observedAt: current.time,
      history: dailyHistory(end - 35 * 86400_000, end)
        .slice(-24)
        .map((row) => ({
          date: row.time.slice(0, 10),
          price: row.close,
        })),
    });
  }
  const fxRates: Record<string, { USD: number }> = {};
  for (let index = 0; index < 110; index++) {
    const fxDate = DateTime.fromJSDate(now).minus({ days: index }).toISODate()!;
    fxRates[fxDate] = { USD: 1.08 };
    await db.currencyRate.upsert({
      where: { date_code: { date: fxDate, code: 'USD' } },
      create: { date: fxDate, code: 'USD', rate: 1.08 },
      update: { rate: 1.08 },
    });
  }
  await writeCache('currency:history:USD:110:' + date, { rates: fxRates }, ttl, 'fixture');
  for (const id of ['ecb', 'fed', 'boe'] as const)
    await cache(`central-bank:${id}`, mockBankDecision(id, now));
  await cache('country:fx', {
    base: 'EUR',
    date,
    rates: { USD: 1.08, GBP: 0.85, SEK: 11.1, NOK: 11.6, PLN: 4.3, JPY: 173.91 },
  });
  const ts = Math.floor(+now / 1000);
  await cache('baltic:flows', {
    success: true,
    data: [{ timestamp: ts, finland: -800, latvia: 300, estlink_1: -300, estlink_2: -500 }],
  });
  for (const country of ['fi', 'lv'])
    await cache(`baltic:capacity:${country}`, {
      success: true,
      data: [
        {
          timestamp: ts,
          in_ntc: country === 'fi' ? 1016 : 800,
          out_ntc: country === 'fi' ? 1016 : 800,
          in_atc: 800,
          out_atc: 800,
        },
      ],
    });
  await cache('baltic:system', {
    success: true,
    data: {
      real: [
        {
          timestamp: ts,
          production: 950,
          consumption: 1100,
          system_balance: -150,
          production_renewable: 420,
          solar_energy_production: 20,
        },
      ],
    },
  });
  for (const iso of ['EE', 'FI', 'UA', 'GB', 'US', 'LV', 'LT', 'DE']) {
    const capital =
      (await db.gazetteerCountry.findUnique({ where: { iso2: iso } }))?.capital ?? null;
    const ids = [
      'NY.GDP.MKTP.CD',
      'NY.GDP.MKTP.KD.ZG',
      'FP.CPI.TOTL.ZG',
      'SL.UEM.TOTL.ZS',
      'SP.POP.TOTL',
    ];
    await cache(`country:wb:${iso}`, [
      { page: 1 },
      ids.flatMap((id, index) =>
        Array.from({ length: 5 }, (_, i) => ({
          indicator: { id, value: id },
          date: String(now.getUTCFullYear() - 1 - i),
          value:
            index === 0 ? 40000000000 * (1 - i * 0.02) : index === 4 ? 1300000 : index + 0.1 * i,
        })),
      ),
    ]);
    await cache(`country:trade:${iso}`, {
      year: now.getUTCFullYear() - 1,
      exportsEur: 230000000,
      importsEur: 180000000,
    });
    await cache(`country:advisory:${iso}`, {
      exists: iso !== 'EE',
      title: iso === 'EE' ? null : `Demo: ${iso}`,
      url: iso === 'EE' ? null : 'https://reisitargalt.vm.ee/',
    });
    await cache(`country:weather:${iso}`, {
      capital,
      tempC: 2.5,
      windMs: 4.1,
      code: 3,
      description_et: 'Pilves',
      description_en: 'Overcast',
      observedAt: stamp,
    });
  }
  await db.shipPresence.upsert({
    where: {
      mmsi_hour: { mmsi: '276000001', hour: new Date(Math.floor(+now / 3600_000) * 3600_000) },
    },
    create: {
      mmsi: '276000001',
      hour: new Date(Math.floor(+now / 3600_000) * 3600_000),
      shipType: 70,
      lastSeenAt: now,
      origin: 'fixture',
    },
    update: { lastSeenAt: now },
  });
  await db.dataSourceState.update({
    where: { id: 'aisstream' },
    data: { stats: { connected: true, coverageSince: past.toISOString() } },
  });
  const user = await db.user.upsert({
    where: { email: 'maps@hommik.example' },
    create: {
      id: 'fixture-v4-reader',
      email: 'maps@hommik.example',
      displayName: 'Map reader',
      passwordHash: await bcrypt.hash('screen-test-password-2026!', 10),
    },
    update: {},
  });
  await db.preferences.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      cityId: 'tallinn',
      sources: ['err-et', 'err-en', 'bbc'],
      topics: [],
      watchlist: ['TAL1T', 'AAPL'],
      layout: ['news', 'weather', 'electricity', 'markets', 'currency'],
      language: 'et',
    },
    update: {},
  });
  const rule = await db.alertRule.upsert({
    where: { id: 'fixture-v4-rule' },
    create: {
      id: 'fixture-v4-rule',
      userId: user.id,
      type: 'layer',
      params: { layer: 'earthquakes' },
      minSeverity: 50,
    },
    update: {},
  });
  const old = await db.notification.findUnique({ where: { id: 'fixture-v4-notification' } });
  if (!old) {
    const notification = await db.notification.create({
      data: {
        id: 'fixture-v4-notification',
        userId: user.id,
        ruleId: rule.id,
        type: 'layer',
        title: 'Demo: earthquake alert',
        body: 'Fixture notification for the map demo.',
        deliveryDate: date,
        severity: 65,
        data: { layer: 'earthquakes' },
      },
    });
    await publishStream(
      'alert.triggered',
      {
        ruleId: rule.id,
        notification: serializeNotification(notification),
        updatedAt: stamp,
        stale: false,
      },
      undefined,
      'fixture',
      user.id,
    );
  }
}
