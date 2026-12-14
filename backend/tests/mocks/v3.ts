import { DateTime } from 'luxon';
import { Prisma } from '@prisma/client';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { writeCache } from '../../src/services/cache.js';
import { GEOTAG_VERSION, geotagArticle, backfillGeotags } from '../../src/services/geotagging.js';
import { clusterStories } from '../../src/services/stories.js';
import { synchronizeEvents, eventById } from '../../src/services/events.js';
import { publishStream, publishPriceTick } from '../../src/services/stream.js';
import type { MarketRange, CandleInterval } from '../../src/services/market-candles.js';
import { fixtureChart, mockMarketSeries } from './market-fixtures.js';
export function mockFx(currency: string, date: string) {
  const base: Record<string, number> = {
    EUR: 1,
    USD: 1.08,
    GBP: 0.85,
    SEK: 11.1,
    NOK: 11.6,
    PLN: 4.3,
  };
  if (!base[currency]) throw new Error('Unknown fixture currency');
  return {
    rate:
      currency === 'EUR'
        ? 1
        : base[currency]! * (1 + Math.sin(Date.parse(date) / 86400_000 / 100) * 0.02),
    date,
  };
}
export async function mockChart(
  symbol: string,
  range: MarketRange,
  interval: CandleInterval,
  period?: { from: string; to: string },
) {
  const instrument = await db.instrument.findUniqueOrThrow({ where: { symbol } });
  return fixtureChart(instrument, Date.now(), range, interval, period);
}
export async function loadV3Fixtures(now: DateTime = DateTime.utc()) {
  if (config.NODE_ENV !== 'test' && config.NODE_ENV !== 'test')
    throw new Error('V3 fixtures require explicit mock mode or an isolated test.');
  const ttl = 24 * 3600_000;
  const groups = [
    {
      id: 'kyiv',
      title: 'Development example: Kyiv emergency teams respond after missile attack',
      summary:
        'Fictional development fixture: Kyiv emergency teams in Ukraine report a missile attack and begin rescue work.',
      category: 'conflict',
    },
    {
      id: 'paris',
      title: 'Development example: Paris opens a new railway connection',
      summary:
        'Fictional development fixture: Paris transport officials in France announce a new railway connection.',
      category: 'economy',
    },
    {
      id: 'old-kyiv',
      title: 'Development example: Kyiv council discusses emergency response funding',
      summary:
        'Fictional development fixture: Kyiv council in Ukraine discusses emergency response funding.',
      category: 'politics',
    },
  ];
  for (const [groupIndex, group] of groups.entries())
    for (const [index, sourceId] of ['err-en', 'bbc', 'npr'].entries()) {
      const id = `fixture-v3-${group.id}-${sourceId}`,
        geo = await geotagArticle(group.title, group.summary),
        publishedAt = now
          .minus(
            groupIndex === 2
              ? { days: 4, minutes: index }
              : { minutes: index * 9 + groupIndex * 7 },
          )
          .toJSDate(),
        data = {
          sourceId,
          guid: id,
          url: `https://example.com/hommik/${id}`,
          title: group.title,
          summary: group.summary,
          publishedAt,
          publishedAtEstimated: false,
          firstSeenAt: publishedAt,
          origin: 'fixture',
          category: group.category,
          region: 'world',
          countries: geo.countries,
          primaryCountry: geo.primaryCountry,
          mentionedCountries: geo.mentionedCountries,
          location: geo.location ?? Prisma.DbNull,
          geoVersion: GEOTAG_VERSION,
        };
      await db.article.upsert({ where: { id }, create: { id, ...data }, update: data });
    }
  const marketId = 'fixture-v3-aapl-news',
    geo = await geotagArticle(
      'Apple shares rise in the US',
      'Development fixture: Apple Inc. reports higher iPhone revenue.',
    );
  await db.article.upsert({
    where: { id: marketId },
    create: {
      id: marketId,
      guid: marketId,
      url: 'https://example.com/hommik/apple',
      sourceId: 'bbc-business',
      title: 'Development example: Apple shares rise in the US',
      summary: 'Fictional development fixture: Apple Inc. reports higher iPhone revenue.',
      publishedAt: now.minus({ minutes: 20 }).toJSDate(),
      origin: 'fixture',
      category: 'economy',
      region: 'world',
      countries: geo.countries,
      primaryCountry: geo.primaryCountry,
      mentionedCountries: geo.mentionedCountries,
      location: geo.location ?? Prisma.DbNull,
      geoVersion: GEOTAG_VERSION,
    },
    update: { publishedAt: now.minus({ minutes: 20 }).toJSDate() },
  });
  for (const [index, instrument] of (
    await db.instrument.findMany({ orderBy: { symbol: 'asc' } })
  ).entries()) {
    const series = mockMarketSeries(instrument.symbol, +now, instrument.kind === 'crypto');
    const base = series.current.close;
    const history = fixtureChart(instrument, +now, '1M', '1d').candles;
    const quote = {
      symbol: instrument.symbol,
      name: instrument.name,
      exchange: instrument.exchange,
      currency: instrument.currency,
      price: base,
      change: series.change,
      changePct: series.changePct,
      sparkline: history.slice(-24).map((candle) => candle.close),
    };
    await writeCache('quote:' + instrument.symbol, quote, ttl, 'fixture');
    await writeCache('market:v2:' + instrument.symbol, quote, ttl, 'fixture');
    await writeCache(
      `v3:profile:${instrument.symbol}`,
      {
        symbol: instrument.symbol,
        name: instrument.name,
        exchange: instrument.exchange,
        currency: instrument.currency,
        sector: index % 2 ? 'Technology' : 'Financials',
        marketCap: base * (10000000 + index * 100000),
        fiftyTwoWeekLow: base * 0.7,
        fiftyTwoWeekHigh: base * 1.2,
        peRatio: 18 + index / 4,
        dividendYield: 0.015,
        provider: 'fixture',
      },
      ttl,
      'fixture',
    );
    for (const range of ['1D', '5D', '1M', '6M', '1Y', '5Y'] as const) {
      const interval = range === '1D' ? '5m' : range === '5D' ? '15m' : '1d';
      const chart = fixtureChart(instrument, +now, range, interval);
      await writeCache(`v3:chart:${instrument.symbol}:${range}:${interval}`, chart, ttl, 'fixture');
      if (range !== '5D') {
        const legacyRange = range === '1D' ? 'intraday' : range;
        await writeCache(
          `history:${instrument.symbol}:${legacyRange}`,
          chart.candles,
          ttl,
          'fixture',
        );
      }
    }
  }
  const baltic = (
    await db.instrument.findMany({ where: { exchange: { in: ['TLN', 'RIG', 'VLN'] } } })
  ).map((row, index) => {
    const { current, changePct } = mockMarketSeries(row.symbol, +now);
    return {
      symbol: row.symbol,
      price: current.close,
      changePct,
      volume: current.volume,
      sector: index % 2 ? 'Financials' : 'Industrials',
    };
  });
  await writeCache('v3:baltic:daily', baltic, ttl, 'fixture');
  await writeCache(
    'v3:baltic:capitalization',
    {
      date: now.toISODate(),
      rows: baltic.map((row) => ({ symbol: row.symbol, marketCap: row.price * 100000000 })),
    },
    ttl,
    'fixture',
  );
  await backfillGeotags();
  await clusterStories();
  await db.eventOutlet.deleteMany({
    where: { story: { articles: { some: { id: { startsWith: 'fixture-v3-kyiv-' } } } } },
  });
  await synchronizeEvents();
  const historyId = 'fixture-v3-history',
    historic = await db.article.findMany({ where: { id: { startsWith: 'fixture-v3-old-kyiv-' } } });
  await db.story.upsert({
    where: { id: historyId },
    create: { id: historyId, title: groups[2]!.title },
    update: {},
  });
  await db.article.updateMany({
    where: { id: { in: historic.map((row) => row.id) } },
    data: { storyId: historyId },
  });
  const historicGeo = await geotagArticle(groups[2]!.title, groups[2]!.summary);
  const historicData = {
    storyId: historyId,
    title: groups[2]!.title,
    category: 'politics',
    importance: 40,
    isBreaking: false,
    location: historicGeo.location!,
    countries: historicGeo.countries,
    articleIds: historic.map((row) => row.id),
    outletCount: 3,
    startedAt: now.minus({ days: 4 }).toJSDate(),
    updatedAt: now.minus({ days: 4 }).toJSDate(),
    signature: 'fixture-history',
  };
  await db.worldEvent.upsert({
    where: { id: historyId },
    create: { id: historyId, ...historicData },
    update: historicData,
  });
  const existing = await db.streamMessage.findFirst({
      where: { origin: 'fixture' },
      orderBy: { id: 'desc' },
    }),
    breakingFrame = await db.streamMessage.findFirst({
      where: { origin: 'fixture', type: 'event.breaking' },
    }),
    events = await db.worldEvent.findMany({
      where: { story: { articles: { some: { id: { startsWith: 'fixture-v3-' } } } } },
      orderBy: { importance: 'desc' },
      take: 2,
    });
  for (const row of events) {
    const event = await eventById(row.id);
    await publishStream(
      event.isBreaking && !breakingFrame ? 'event.breaking' : 'event.updated',
      { event, updatedAt: event.updatedAt, stale: false },
      undefined,
      'fixture',
    );
  }
  const { current } = mockMarketSeries('AAPL', +now);
  await publishPriceTick(
    {
      symbol: 'AAPL',
      price: current.close,
      currency: 'USD',
      time: current.time,
      live: false,
      provider: 'fixture',
      updatedAt: now.toISO()!,
      stale: false,
    },
    'fixture',
  );
  if (!existing)
    await publishStream(
      'electricity.published',
      {
        area: 'ee',
        date: now.toISODate(),
        resolutionMinutes: 15,
        slotCount: 96,
        updatedAt: now.toISO()!,
        stale: false,
      },
      undefined,
      'fixture',
    );
}
