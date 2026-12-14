import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { gtfsArchive } from './gtfs-archive.js';
import { cached } from '../cache.js';
import { fetchBytes } from '../../lib/http.js';
import { logger } from '../../logger.js';
import { recordSource } from '../maps/sources.js';
import type { TransportType } from '../../api/transport-types.js';

export const tallinnTransportSource = {
  source: 'tallinn-transport',
  sourceUrl: 'https://transport.tallinn.ee/',
  attribution:
    'Tallinna ühistransport / originating transport operators; redistribution terms unconfirmed',
};
export function gtfsTransportType(value: string): TransportType | null {
  if (value === '0' || /^9\d\d$/.test(value)) return 'tram';
  if (value === '2' || /^1\d\d$/.test(value)) return 'train';
  if (value === '3' || /^7\d\d$/.test(value)) return 'bus';
  if (value === '11' || value === '800') return 'trolley';
  return null;
}
const color = (value: string | undefined) =>
  value && /^[\da-f]{6}$/i.test(value) ? '#' + value : null;
export const lineKey = (feedId: string, routeId: string) =>
  (feedId === 'national-gtfs' ? 'gtfs:' : 'tal:') + routeId;
type Archive = Awaited<ReturnType<typeof gtfsArchive>>;
export async function importRouteCatalog(archive: Archive, generation: string, feedId: string) {
  const national = feedId === 'national-gtfs';
  const stops = new Map<string, string>();
  let stopBatch: Prisma.TransportStopCreateManyInput[] = [];
  const flushStops = async () => {
    const batch = stopBatch;
    stopBatch = [];
    if (batch.length)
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
  for await (const row of archive.rows('stops.txt')) {
    const id = national ? 'gtfs:' + row.stop_id : row.thoreb_id;
    const lat = Number(row.stop_lat),
      lon = Number(row.stop_lon);
    if (
      !id ||
      !row.stop_name ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    )
      continue;
    stops.set(row.stop_id!, id);
    if (!national) {
      stopBatch.push({ id, name: row.stop_name, lat, lon, code: row.stop_code || null });
      if (stopBatch.length === 100) await flushStops();
    }
  }
  await flushStops();
  const routes = new Map<
    string,
    {
      id: string;
      shortName: string;
      type: TransportType;
      color: string | null;
      directions: Map<string, string>;
    }
  >();
  const grouped = new Map<
    string,
    {
      id: string;
      shortName: string;
      type: TransportType;
      color: string | null;
      directions: Map<string, string>;
    }
  >();
  for await (const row of archive.rows('routes.txt')) {
    const type = gtfsTransportType(row.route_type!);
    if (!type || !row.route_id) continue;
    const shortName = row.route_short_name || row.route_long_name || row.route_id;
    const id = national ? lineKey(feedId, row.route_id) : `tal:${type}:${shortName}`;
    const line = grouped.get(id) ?? {
      id,
      shortName,
      type,
      color: color(row.route_color),
      directions: new Map<string, string>(),
    };
    grouped.set(id, line);
    routes.set(row.route_id, line);
  }
  const trips = new Map<string, { lineId: string; directionId: string }>();
  const shapeUses = new Map<
    string,
    { lineId: string; directionId: string; headsign: string; shapeId: string }
  >();
  for await (const row of archive.rows('trips.txt')) {
    const route = routes.get(row.route_id!);
    if (!route || !row.trip_id) continue;
    const headsign = row.trip_headsign || route.shortName;
    // An absent GTFS direction_id is distinguished by its published headsign.
    const directionId = row.direction_id || headsign;
    route.directions.set(directionId, headsign);
    trips.set(row.trip_id, { lineId: route.id, directionId });
    if (row.shape_id)
      shapeUses.set(JSON.stringify([route.id, row.shape_id, directionId]), {
        lineId: route.id,
        directionId,
        headsign,
        shapeId: row.shape_id,
      });
  }
  const lineRows = [...grouped.values()].map(({ directions, ...row }) => ({
    ...row,
    generation,
    feedId,
    directions: [...directions].map(([id, headsign]) => ({ id, headsign })),
  }));
  for (let i = 0; i < lineRows.length; i += 100)
    await databaseWrite(() => db.transitLine.createMany({ data: lineRows.slice(i, i + 100) }));
  const lineStops = new Map<string, Prisma.TransitLineStopCreateManyInput>();
  for await (const row of archive.rows('stop_times.txt')) {
    const trip = trips.get(row.trip_id!),
      stopId = stops.get(row.stop_id!);
    if (!trip || !stopId || row.pickup_type === '1') continue;
    const key = JSON.stringify([trip.lineId, stopId, trip.directionId]);
    if (!lineStops.has(key)) lineStops.set(key, { generation, ...trip, stopId });
  }
  let batch: Prisma.TransitLineStopCreateManyInput[] = [];
  for (const row of lineStops.values()) {
    batch.push(row);
    if (batch.length === 300) {
      const values = batch;
      batch = [];
      await databaseWrite(() => db.transitLineStop.createMany({ data: values }));
    }
  }
  if (batch.length) await databaseWrite(() => db.transitLineStop.createMany({ data: batch }));
  if (archive.has('shapes.txt') && shapeUses.size) {
    const wanted = new Set([...shapeUses.values()].map((row) => row.shapeId));
    const points = new Map<string, { n: number; lon: number; lat: number }[]>();
    for await (const row of archive.rows('shapes.txt')) {
      if (!row.shape_id || !wanted.has(row.shape_id)) continue;
      const lat = Number(row.shape_pt_lat),
        lon = Number(row.shape_pt_lon),
        n = Number(row.shape_pt_sequence);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        !Number.isFinite(n) ||
        Math.abs(lat) > 90 ||
        Math.abs(lon) > 180
      )
        continue;
      const values = points.get(row.shape_id) ?? [];
      values.push({ n, lat, lon });
      points.set(row.shape_id, values);
    }
    const geometry = new Map(
      [...points].map(([id, rows]) => [
        id,
        rows.sort((a, b) => a.n - b.n).map((row) => [row.lon, row.lat]),
      ]),
    );
    for (const use of shapeUses.values()) {
      const coordinates = geometry.get(use.shapeId);
      if (!coordinates || coordinates.length < 2) continue;
      await databaseWrite(() =>
        db.transitShape.create({ data: { generation, ...use, coordinates } }),
      );
    }
  }
  return { stopCount: stops.size, lineCount: routes.size };
}
export async function deleteRouteGeneration(generation: string) {
  await databaseWrite(() =>
    db.$transaction([
      db.transitShape.deleteMany({ where: { generation } }),
      db.transitLineStop.deleteMany({ where: { generation } }),
      db.transitLine.deleteMany({ where: { generation } }),
    ]),
  );
}
export async function ensureTallinnRoutes() {
  try {
    return await cached(
      'transport:route-catalog:v38',
      86400000,
      z.object({ generation: z.string() }).parse,
      async () => {
        const archive = await gtfsArchive(
          Buffer.from(await fetchBytes('https://transport.tallinn.ee/data/gtfs.zip')),
        );
        const generation = randomUUID();
        let published = false;
        try {
          const counts = await importRouteCatalog(archive, generation, 'tallinn-gtfs');
          if (!counts.lineCount) throw new Error('Empty Tallinn route catalogue');
          const now = new Date();
          const previous = await db.transitFeed.findUnique({ where: { id: 'tallinn-gtfs' } });
          const data = {
            generation,
            importedAt: now,
            coverageFrom: now,
            coverageTo: new Date(+now + 7 * 86400000),
            stopCount: counts.stopCount,
            departureCount: 0,
            lastError: null,
            origin: 'real',
          };
          await databaseWrite(() =>
            db.transitFeed.upsert({
              where: { id: 'tallinn-gtfs' },
              create: { id: 'tallinn-gtfs', ...data },
              update: data,
            }),
          );
          published = true;
          await recordSource('tallinn-transport', true);
          if (previous && previous.generation !== generation)
            await deleteRouteGeneration(previous.generation);
          return { generation };
        } catch (error) {
          if (!published) await deleteRouteGeneration(generation);
          throw error;
        } finally {
          archive.close();
        }
      },
      { strictOrigin: true },
    );
  } catch (error) {
    logger.warn(
      { code: 'TALLINN_ROUTE_CATALOG_UNAVAILABLE' },
      'Transport route catalogue unavailable',
    );
    await recordSource('tallinn-transport', false, 'ROUTE_CATALOG_UNAVAILABLE');
    return null;
  }
}
