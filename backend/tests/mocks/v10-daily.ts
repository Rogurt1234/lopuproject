import { DateTime } from 'luxon';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { writeCache } from '../../src/services/cache.js';
import { recordSource } from '../../src/services/maps/sources.js';
import fixture from './data/v10-daily.json' with { type: 'json' };
export async function loadDailyFixtures(origin: 'real' | 'fixture' = 'fixture') {
  if (config.NODE_ENV !== 'test') throw new Error('Daily fixtures require explicit mock mode');
  const now = DateTime.now().setZone('Europe/Tallinn'),
    date = now.toISODate()!,
    ttl = 3600000,
    stamp = now.toUTC().toISO()!;
  const cache = (key: string, value: unknown) => writeCache(key, value, ttl, origin);
  for (const stop of fixture.stops)
    await db.transportStop.upsert({ where: { id: stop.id }, create: stop, update: stop });
  const generation = 'fixture-national';
  for (const [i, stop] of fixture.stops.entries())
    for (let day = 0; day < 3; day++) {
      if (i === 2 && !config.LEGACY_TRAVEL_DATA_ENABLED) continue;
      const id = `fixture-national-${i}-${day}`,
        data = {
          generation,
          stopId: stop.id,
          tripKey: id,
          routeId: i === 2 ? 'fixture-saaremaa' : 'fixture-tartu',
          route: i === 2 ? 'Virtsu - Kuivastu' : '1',
          mode: i === 2 ? 'ferry' : 'bus',
          destination: i === 2 ? 'Kuivastu' : 'Kesklinn',
          scheduledAt: now.plus({ days: day, minutes: 20 + i * 10 }).toJSDate(),
        };
      await db.transitDeparture.upsert({ where: { id }, create: { id, ...data }, update: data });
    }
  if (!config.LEGACY_TRAVEL_DATA_ENABLED)
    await db.transitDeparture.deleteMany({ where: { generation, mode: 'ferry' } });
  const feed = {
    generation,
    importedAt: now.toJSDate(),
    coverageFrom: now.startOf('day').toJSDate(),
    coverageTo: now.startOf('day').plus({ days: 4 }).toJSDate(),
    stopCount: config.LEGACY_TRAVEL_DATA_ENABLED ? fixture.stops.length : fixture.stops.length - 1,
    departureCount: await db.transitDeparture.count({ where: { generation } }),
    lastError: null,
    origin,
  };
  await db.transitFeed.upsert({
    where: { id: 'national-gtfs' },
    create: { id: 'national-gtfs', ...feed },
    update: feed,
  });
  await cache('v4:daily:airport', {
    dates: [date],
    flights: fixture.airport.flatMap((row) =>
      ['departures', 'arrivals'].map((direction) => ({
        ...row,
        id: row.id + direction,
        date,
        direction,
        scheduledAt: now.plus({ minutes: 30 }).toUTC().toISO(),
      })),
    ),
  });
  for (const kind of config.LEGACY_TRAVEL_DATA_ENABLED
    ? (['weather', 'warnings', 'iceRoads'] as const)
    : [])
    await cache(`v4:daily:roads:${kind}`, {
      weather: [],
      warnings: [],
      iceRoads: [],
      [kind]: fixture.roads[kind].map((row) => ({
        ...row,
        ...('observedAt' in row ? { observedAt: stamp } : {}),
      })),
    });
  const time = Math.floor(+now / 600000) * 600;
  await cache('v4:daily:radar', {
    ...fixture.radar,
    generated: Math.floor(+now / 1000),
    radar: { past: [{ time, path: '/v2/radar/fixture' }] },
  });
  await cache(`daily:radar-tile:${time}:0:0:0`, fixture.radarTile);
  await cache('v4:daily:kp', {
    ...fixture.kp,
    current: { ...fixture.kp.current, time: now.minus({ hours: 1 }).toUTC().toISO() },
    forecast: fixture.kp.forecast.map((row) => ({
      ...row,
      time: now.plus({ hours: 2 }).toUTC().toISO(),
    })),
  });
  const cities = await db.city.findMany();
  for (const city of cities) {
    await cache(`v4:daily:air:${city.id}`, fixture.air);
    const lat = Number(city.lat.toFixed(3)),
      lon = Number(city.lon.toFixed(3)),
      start = Math.ceil(+now / 900000) * 900000;
    await cache(
      `v4:daily:nowcast:${lat}:${lon}`,
      Array.from({ length: 12 }, (_, i) => ({
        time: new Date(start + i * 900000).toISOString(),
        precipMm: i === 2 ? 0.2 : 0,
      })),
    );
  }
  for (const id of [
    'national-gtfs',
    'airport-tll',
    'roads-ee',
    'radar',
    'nowcast',
    'kp',
    'air-ee',
  ] as const)
    await recordSource(id, true);
}
