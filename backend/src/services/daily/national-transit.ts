import { randomUUID, createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { DateTime } from 'luxon';
import type { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { publicFetch } from '../../lib/public-url.js';
import { AppError } from '../../lib/errors.js';
import { singleFlight } from '../cache.js';
import { recordSource } from '../maps/sources.js';
import { gtfsArchive, type GtfsRow } from './gtfs-archive.js';
import {
  importRouteCatalog,
  deleteRouteGeneration,
  gtfsTransportType,
  ensureTallinnRoutes,
} from './route-catalog.js';
export const transitSource = {
  source: 'national-gtfs',
  sourceUrl: 'https://eu-gtfs.remix.com/estonia_unified_gtfs.zip',
  attribution: 'Regionaal- ja Põllumajandusministeerium / Peatus; originating transport agencies',
};
const mode = (value: string) =>
  ({ '0': 'tram', '1': 'metro', '2': 'train', '3': 'bus', '4': 'ferry', '1100': 'aircraft' })[
    value
  ] ?? 'other';
export function gtfsServiceTime(date: string, time: string, zone = 'Europe/Tallinn') {
  const m = time.match(/^(\d{1,2}):([0-5]\d):([0-5]\d)$/);
  if (!m || Number(m[1]) > 47) throw new Error('Invalid GTFS time');
  const noon = DateTime.fromISO(date, { zone }).set({
    hour: 12,
    minute: 0,
    second: 0,
    millisecond: 0,
  });
  if (!noon.isValid) throw new Error('Invalid GTFS date/zone');
  return noon
    .minus({ hours: 12 })
    .plus({ seconds: Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) })
    .toJSDate();
}
export function serviceRuns(row: GtfsRow, date: DateTime, exceptions: Map<string, boolean>) {
  const key = `${row.service_id}:${date.toFormat('yyyyLLdd')}`;
  return (
    exceptions.get(key) ??
    (date.toFormat('yyyyLLdd') >= row.start_date! &&
      date.toFormat('yyyyLLdd') <= row.end_date! &&
      row[
        ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'][
          date.weekday - 1
        ]!
      ] === '1')
  );
}
export async function importNationalGtfs(bytes: Buffer, now = new Date()) {
  const archive = await gtfsArchive(bytes),
    generation = randomUUID(),
    today = DateTime.fromJSDate(now).setZone('Europe/Tallinn').startOf('day'),
    end = today.plus({ days: 3 });
  let departureCount = 0;
  let published = false;
  try {
    const zones = new Map<string, string>();
    for await (const r of archive.rows('agency.txt')) {
      const zone = r.agency_timezone ?? 'Europe/Tallinn';
      if (!DateTime.now().setZone(zone).isValid) throw new Error('Invalid agency timezone');
      zones.set(r.agency_id ?? '', zone);
    }
    const stops = new Set<string>();
    let stopBatch: Prisma.TransportStopCreateManyInput[] = [];
    const flushStops = async () => {
      if (!stopBatch.length) return;
      const batch = stopBatch;
      stopBatch = [];
      await databaseWrite(() =>
        db.$transaction(
          batch.map((row) =>
            db.transportStop.upsert({
              where: { id: row.id },
              create: row,
              update: { name: row.name, lat: row.lat, lon: row.lon, code: row.code },
            }),
          ),
        ),
      );
    };
    for await (const r of archive.rows('stops.txt')) {
      const lat = Number(r.stop_lat),
        lon = Number(r.stop_lon);
      if (
        !r.stop_id ||
        !r.stop_name ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        Math.abs(lat) > 90 ||
        Math.abs(lon) > 180
      )
        continue;
      stops.add(r.stop_id);
      stopBatch.push({
        id: `gtfs:${r.stop_id}`,
        name: r.stop_name,
        lat,
        lon,
        code: r.stop_code || null,
      });
      if (stopBatch.length >= 200) await flushStops();
    }
    await flushStops();
    if (!stops.size) throw new Error('Empty national stops');
    const routes = new Map<string, { name: string; mode: string; zone: string }>();
    for await (const r of archive.rows('routes.txt'))
      if (gtfsTransportType(r.route_type!) || config.LEGACY_TRAVEL_DATA_ENABLED)
        routes.set(r.route_id!, {
          name: r.route_short_name || r.route_long_name || r.route_id!,
          mode: gtfsTransportType(r.route_type!) ?? mode(r.route_type!),
          zone: zones.get(r.agency_id ?? '') ?? 'Europe/Tallinn',
        });
    const exceptions = new Map<string, boolean>();
    for await (const r of archive.rows('calendar_dates.txt'))
      exceptions.set(`${r.service_id}:${r.date}`, r.exception_type === '1');
    const calendars = new Map<string, GtfsRow>();
    for await (const r of archive.rows('calendar.txt')) calendars.set(r.service_id!, r);
    const days = Array.from({ length: 4 }, (_, i) => today.plus({ days: i - 1 }));
    const datesFor = (serviceId: string) =>
      days
        .filter((date) =>
          serviceRuns(calendars.get(serviceId) ?? { service_id: serviceId }, date, exceptions),
        )
        .map((date) => date.toISODate()!);
    const serviceDates = new Map<string, string[]>(),
      trips = new Map<
        string,
        { routeId: string; destination: string; dates: string[]; directionId: string }
      >();
    for await (const r of archive.rows('trips.txt')) {
      const id = r.service_id!;
      let dates = serviceDates.get(id);
      if (!dates) {
        dates = datesFor(id);
        serviceDates.set(id, dates);
      }
      if (dates.length && routes.has(r.route_id!))
        trips.set(r.trip_id!, {
          routeId: r.route_id!,
          destination: r.trip_headsign || routes.get(r.route_id!)!.name,
          dates,
          directionId: r.direction_id || r.trip_headsign || routes.get(r.route_id!)!.name,
        });
    }
    const bases = new Map<string, number>();
    let batch: Prisma.TransitDepartureCreateManyInput[] = [];
    const flush = async () => {
      if (!batch.length) return;
      const values = batch;
      batch = [];
      await databaseWrite(() => db.transitDeparture.createMany({ data: values }));
      departureCount += values.length;
    };
    for await (const r of archive.rows('stop_times.txt')) {
      const trip = trips.get(r.trip_id!);
      if (!trip || !stops.has(r.stop_id!) || r.pickup_type === '1') continue;
      const time = r.departure_time || r.arrival_time;
      if (!time || !/^\d{1,2}:[0-5]\d:[0-5]\d$/.test(time)) continue;
      const parts = time.split(':').map(Number);
      if (parts[0]! > 47) continue;
      const seconds = parts[0]! * 3600 + parts[1]! * 60 + parts[2]!,
        route = routes.get(trip.routeId)!;
      for (const date of trip.dates) {
        const key = date + ':' + route.zone;
        let base = bases.get(key);
        if (base === undefined) {
          base = +gtfsServiceTime(date, '00:00:00', route.zone);
          bases.set(key, base);
        }
        const scheduledAt = new Date(base + seconds * 1000);
        if (+scheduledAt < +today || +scheduledAt >= +end) continue;
        const tripKey = `${date}:${r.trip_id}`,
          id = createHash('sha256')
            .update(`${generation}:${tripKey}:${r.stop_id}:${r.stop_sequence}`)
            .digest('hex');
        batch.push({
          id,
          generation,
          tripKey,
          stopId: `gtfs:${r.stop_id}`,
          routeId: trip.routeId,
          route: route.name,
          mode: route.mode,
          destination: trip.destination,
          scheduledAt,
          directionId: trip.directionId,
        });
        if (batch.length >= 500) await flush();
      }
    }
    await flush();
    if (!departureCount) throw new Error('No current national departures');
    await importRouteCatalog(archive, generation, 'national-gtfs');
    const data = {
      generation,
      importedAt: now,
      coverageFrom: today.toJSDate(),
      coverageTo: end.toJSDate(),
      stopCount: stops.size,
      departureCount,
      sourceBytes: bytes.length,
      lastError: null,
      origin: 'real',
    };
    await databaseWrite(() =>
      db.transitFeed.upsert({
        where: { id: 'national-gtfs' },
        create: { id: 'national-gtfs', ...data },
        update: data,
      }),
    );
    published = true;
    await recordSource('national-gtfs', true);
    (await import('../search.js')).resetSearchCatalog();
    await pruneNationalDepartures(generation, new Date(+now - 86400000));
    return data;
  } catch (error) {
    if (!published) {
      await databaseWrite(() => db.transitDeparture.deleteMany({ where: { generation } }));
      await deleteRouteGeneration(generation);
    }
    throw error;
  } finally {
    archive.close();
  }
}
async function pruneNationalDepartures(generation: string, before: Date) {
  for (;;) {
    const obsolete = await db.transitDeparture.findFirst({
      where: { generation: { not: generation }, createdAt: { lt: before } },
      select: { generation: true },
    });
    if (!obsolete) return;
    for (;;) {
      const rows = await db.transitDeparture.findMany({
        where: { generation: obsolete.generation, createdAt: { lt: before } },
        select: { id: true },
        take: 2000,
      });
      if (!rows.length) break;
      await databaseWrite(() =>
        db.transitDeparture.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } }),
      );
      if (rows.length < 2000) break;
      await delay(0);
    }
  }
}
export async function refreshNationalTransit(force = false) {
  await (await import('../flags/index.js')).assertFeatureRule('data.transport', {});

  await ensureTallinnRoutes().catch(() => undefined);
  return singleFlight('national-gtfs-import', async () => {
    const row = await db.transitFeed.findUnique({ where: { id: 'national-gtfs' } });
    if (
      !force &&
      row &&
      row.origin === 'real' &&
      (await db.transitLine.count({ where: { generation: row.generation } })) > 0 &&
      Date.now() - +row.importedAt < 6 * 3600000 &&
      +row.coverageTo > Date.now() + 86400000
    )
      return;
    try {
      let bytes: Buffer | undefined;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await publicFetch(transitSource.sourceUrl, {
            maxBytes: 100_000_000,
            timeoutMs: 30000,
          });
          if (!response.ok) {
            await response.body?.cancel();
            throw new Error('GTFS_HTTP_' + response.status);
          }
          bytes = Buffer.from(await response.arrayBuffer());
          break;
        } catch (error) {
          if (attempt) throw error;
          await delay(500);
        }
      }
      if (!bytes) throw new Error('GTFS download unavailable');
      return await importNationalGtfs(bytes);
    } catch (error) {
      await recordSource('national-gtfs', false, 'IMPORT_FAILED');
      await databaseWrite(() =>
        db.transitFeed.updateMany({
          where: { id: 'national-gtfs' },
          data: { lastError: 'IMPORT_FAILED' },
        }),
      );
      throw error;
    }
  });
}
export async function transitStatus() {
  const row = await db.transitFeed.findUnique({ where: { id: 'national-gtfs' } }),
    valid = row && row.origin === 'real' ? row : null;
  return {
    feed: {
      id: 'national-gtfs' as const,
      importedAt: valid?.importedAt.toISOString() ?? null,
      coverageFrom: valid?.coverageFrom.toISOString() ?? null,
      coverageTo: valid?.coverageTo.toISOString() ?? null,
      stopCount: valid?.stopCount ?? 0,
      departureCount: valid?.departureCount ?? 0,
    },
    ...transitSource,
    available: Boolean(valid && +valid.coverageTo > Date.now()),
    updatedAt: valid?.importedAt.toISOString() ?? new Date().toISOString(),
    stale: !valid || Boolean(valid.lastError) || Date.now() - +valid.importedAt > 6 * 3600000,
    reason: !valid
      ? 'NOT_IMPORTED'
      : (valid.lastError ?? (+valid.coverageTo <= Date.now() ? 'OUTSIDE_COVERAGE' : null)),
  };
}
export async function nationalDepartures(stopId: string) {
  const status = await transitStatus();
  if (!status.available)
    throw new AppError(503, 'TRANSIT_UNAVAILABLE', 'National schedule unavailable.');
  const feed = await db.transitFeed.findUniqueOrThrow({ where: { id: 'national-gtfs' } }),
    stop = await db.transportStop.findUnique({ where: { id: stopId } });
  if (!stop) throw new AppError(404, 'STOP_NOT_FOUND', 'Unknown stop.');
  const rows = await db.transitDeparture.findMany({
    where: {
      generation: feed.generation,
      stopId,
      mode: { in: ['bus', 'train', 'tram', 'trol', 'trolley'] },
      scheduledAt: { gte: new Date() },
    },
    orderBy: { scheduledAt: 'asc' },
    take: 30,
  });
  return {
    stop,
    departures: rows.map((r) => ({
      route: r.route,
      mode: r.mode,
      destination: r.destination,
      scheduledAt: r.scheduledAt.toISOString(),
      expectedAt: r.scheduledAt.toISOString(),
      delaySeconds: 0,
      realtime: false,
    })),
    updatedAt: status.updatedAt,
    stale: status.stale,
  };
}
let passengerStopSnapshot: { key: string; expiresAt: number; ids: Set<string> } | undefined;
export async function activePassengerStops() {
  const feed = await db.transitFeed.findUnique({ where: { id: 'national-gtfs' } });
  if (!feed || feed.origin !== 'real') return new Set<string>();
  const key = feed.generation + ':' + feed.importedAt.toISOString() + ':' + feed.origin;
  if (passengerStopSnapshot?.key === key && passengerStopSnapshot.expiresAt > Date.now())
    return passengerStopSnapshot.ids;
  return singleFlight('passenger-stops:' + key, async () => {
    const catalogue = await db.transitLineStop.groupBy({
      by: ['stopId'],
      where: { generation: feed.generation },
    });
    const rows = catalogue.length
      ? catalogue
      : await db.transitDeparture.groupBy({
          by: ['stopId'],
          where: {
            generation: feed.generation,
            mode: { in: ['bus', 'train', 'tram', 'trol', 'trolley'] },
          },
        });
    const ids = new Set(rows.map((row) => row.stopId));
    passengerStopSnapshot = { key, expiresAt: Date.now() + 300000, ids };
    return ids;
  });
}
export async function ferries(date: string, q = '') {
  if (!config.LEGACY_TRAVEL_DATA_ENABLED)
    throw new AppError(410, 'FEATURE_REMOVED', 'Ferry schedules have been removed.');
  const status = await transitStatus(),
    feed = await db.transitFeed.findUnique({ where: { id: 'national-gtfs' } }),
    start = DateTime.fromISO(date, { zone: 'Europe/Tallinn' }).startOf('day'),
    end = start.plus({ days: 1 });
  const covered = Boolean(
    feed && status.available && +start >= +feed.coverageFrom && +end <= +feed.coverageTo,
  );
  const rows = covered
    ? await db.transitDeparture.findMany({
        where: {
          generation: feed!.generation,
          mode: 'ferry',
          scheduledAt: { gte: new Date(Math.max(+start, Date.now())), lt: end.toJSDate() },
        },
        orderBy: { scheduledAt: 'asc' },
        take: 10000,
        include: { stop: true },
      })
    : [];
  const selected = [...new Map(rows.map((r) => [r.tripKey, r] as const).reverse()).values()]
    .sort((a, b) => +a.scheduledAt - +b.scheduledAt)
    .filter((r) =>
      `${r.route} ${r.destination} ${r.stop.name}`
        .toLocaleLowerCase('et')
        .includes(q.toLocaleLowerCase('et')),
    );
  return {
    date,
    timezone: 'Europe/Tallinn' as const,
    routes: [
      ...new Map(selected.map((r) => [r.routeId, { id: r.routeId, name: r.destination }])).values(),
    ],
    departures: selected.slice(0, 500).map((r) => ({
      id: r.id,
      routeId: r.routeId,
      route: r.route,
      from: r.stop.name,
      to: r.destination,
      scheduledAt: r.scheduledAt.toISOString(),
      realtime: false as const,
    })),
    capacityAvailable: false as const,
    ...transitSource,
    available: covered,
    updatedAt: status.updatedAt,
    stale: status.stale,
    reason: covered
      ? (status.reason ?? (selected.length ? null : 'NO_DEPARTURES'))
      : 'OUTSIDE_COVERAGE',
  };
}
