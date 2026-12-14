import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { geoResults, orderedFavourites, stopDetails, stopViewport } from '../api/stop-picker.js';
import { transportLineSchema } from '../api/transport-types.js';
import {
  getPreferences,
  normalizePreferences,
  persistPreferencesTransaction,
} from './preferences.js';
import { invalidateDeviceFeeds } from './device-feed-updates.js';
import { transportStops } from './transport.js';
import { batchDepartures, transportCatalog } from './transport-live.js';
import { addressAttribution, searchAddresses } from './inads.js';
import { distanceMeters } from './address-lookup.js';
import { queryBox } from './maps/geo.js';

export async function searchGeo(q: string, stopsOnly = false) {
  const [stops, matches] = await Promise.all([
    transportStops(q).catch(() => ({
      stops: [],
      updatedAt: new Date().toISOString(),
      stale: false,
    })),
    stopsOnly ? null : searchAddresses(q),
  ]);
  return geoResults.parse({
    addresses: matches?.data.addresses ?? [],
    places: matches?.data.places ?? [],
    stops: stops.stops.slice(0, 10),
    addressAvailable: matches?.available ?? false,
    attribution: stopsOnly ? null : addressAttribution,
    updatedAt: matches ? new Date(matches.at).toISOString() : stops.updatedAt,
    stale: Boolean(matches?.stale || stops.stale),
  });
}

const cap = 500;
const point = (lon: number, lat: number) => ({ type: 'Point' as const, coordinates: [lon, lat] });
export async function viewportStops(rawBox: string, zoom: number) {
  const box = queryBox(rawBox);
  if (!box || box[0] >= box[2] || box[1] >= box[3])
    throw new AppError(400, 'VALIDATION_ERROR', 'Use a west,south,east,north bounding box.');
  const [west, south, east, north] = box;
  const catalog = await transportCatalog();
  const active = catalog.generations.length
    ? Prisma.sql`EXISTS (
    SELECT 1 FROM "TransitLineStop" m
      WHERE m."stopId" = stop.id AND m.generation IN (${Prisma.join(catalog.generations)})
  )`
    : Prisma.sql`FALSE`;
  const region = Prisma.sql`
    SELECT stop.id, stop.name, stop.code, stop.lat, stop.lon FROM "TransportStop" stop
      WHERE stop.lat BETWEEN ${south} AND ${north} AND stop.lon BETWEEN ${west} AND ${east}
      AND (stop.id NOT LIKE 'gtfs:%' OR ${active})
  `;
  const size = 90 / 2 ** zoom;
  const rows =
    zoom < 14
      ? await db.$queryRaw<
          {
            id: string;
            name: string;
            code: string | null;
            lat: number;
            lon: number;
            count: number;
            cell: string;
          }[]
        >`
      WITH visible AS (${region})
      SELECT MIN(id) AS id, MIN(name) AS name, MIN(code) AS code,
        AVG(lat) AS lat, AVG(lon) AS lon, COUNT(*)::int AS count,
        FLOOR((lon + 180) / ${size})::text || ':' || FLOOR((lat + 90) / ${size})::text AS cell
      FROM visible GROUP BY cell ORDER BY count DESC, cell LIMIT ${cap + 1}
    `
      : await db.$queryRaw<
          {
            id: string;
            name: string;
            code: string | null;
            lat: number;
            lon: number;
            count: number;
            cell: string;
          }[]
        >`
      SELECT visible.*, 1::int AS count, ''::text AS cell
      FROM (${region}) visible ORDER BY lat, lon, id LIMIT ${cap + 1}
    `;
  return stopViewport.parse({
    type: 'FeatureCollection',
    bbox: box,
    features: rows.slice(0, cap).map((row) => ({
      type: 'Feature',
      id: row.count > 1 ? `cluster:${zoom}:${row.cell}` : row.id,
      geometry: point(row.lon, row.lat),
      properties:
        row.count > 1
          ? { kind: 'cluster', count: row.count }
          : {
              kind: 'stop',
              stopId: row.id,
              name: row.name,
              code: row.code,
            },
    })),
    truncated: rows.length > cap,
    updatedAt: catalog.updatedAt,
    stale: catalog.stale,
  });
}

const shapeCoordinates = z.array(z.tuple([z.number(), z.number()]));
export function stopBearing(stop: { lat: number; lon: number }, candidates: unknown[]) {
  let best: { distance: number; degrees: number } | null = null;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  for (const candidate of candidates) {
    const shape = shapeCoordinates.safeParse(candidate);
    if (!shape.success) continue;
    for (let index = 0; index + 1 < shape.data.length; index++) {
      const [x, y] = shape.data[index]!;
      const [nextX, nextY] = shape.data[index + 1]!;
      if (x === nextX && y === nextY) continue;
      const distance = distanceMeters(stop, { lat: y, lon: x });
      if (distance > 180 || (best && distance >= best.distance)) continue;
      const a = toRad(y),
        b = toRad(nextY),
        diff = toRad(nextX - x);
      const degrees =
        (Math.atan2(
          Math.sin(diff) * Math.cos(b),
          Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(diff),
        ) *
          180) /
        Math.PI;
      best = { distance, degrees: (Math.round(degrees) + 360) % 360 };
    }
  }
  return best?.degrees ?? null;
}

export async function loadStopDetails(id: string, userId?: string, language: 'et' | 'en' = 'et') {
  const result = await batchDepartures([id], userId, undefined, { ignoreFavouriteFilters: true });
  const row = result.stops[0];
  if (!row) throw new AppError(404, 'STOP_NOT_FOUND', 'Unknown stop.');
  const catalog = await transportCatalog();
  const memberships = await db.transitLineStop.findMany({
    where: { stopId: id, generation: { in: catalog.generations } },
    select: { lineId: true, directionId: true },
  });
  const lineIds = [
    ...new Set(
      memberships.map(({ lineId }) => lineId).concat(row.departures.map(({ lineId }) => lineId)),
    ),
  ];
  const [lines, shapes] = await Promise.all([
    db.transitLine.findMany({
      where: { id: { in: lineIds }, generation: { in: catalog.generations } },
    }),
    db.transitShape.findMany({
      where: { lineId: { in: lineIds }, generation: { in: catalog.generations } },
      select: { lineId: true, directionId: true, coordinates: true },
      orderBy: { shapeId: 'asc' },
      take: 500,
    }),
  ]);
  const visible = lineIds.flatMap((lineId) => {
    const item = lines.find((line) => line.id === lineId);
    const departures = row.departures.filter((entry) => entry.lineId === lineId).slice(0, 3);
    const first = departures[0];
    if (!item && !first) return [];
    const directionIds = new Set(
      memberships.filter((m) => m.lineId === lineId).map((m) => m.directionId),
    );
    const parsed = item
      ? transportLineSchema.parse({
          id: item.id,
          shortName: item.shortName,
          type: item.type,
          color: item.color,
          directions: item.directions,
        })
      : null;
    const dirs = parsed?.directions.filter((dir) => directionIds.has(dir.id)) ?? [];
    const destinations = [
      ...new Set([
        ...dirs.map((dir) => dir.headsign),
        ...departures.map((entry) => entry.headsign),
      ]),
    ];
    return [
      {
        id: lineId,
        label: parsed?.shortName ?? first!.route,
        mode: parsed?.type ?? first!.type,
        destinations,
        directions: dirs.map(({ id, headsign }) => ({
          id,
          label: (language === 'en' ? 'towards ' : 'suunaga ') + headsign,
          bearingDegrees: stopBearing(
            row.stop,
            shapes
              .filter((shape) => shape.lineId === lineId && shape.directionId === id)
              .map(({ coordinates }) => coordinates),
          ),
        })),
        departures,
      },
    ];
  });
  return stopDetails.parse({
    stop: row.stop,
    lines: visible,
    walking: userId && row.walking.origin === 'consented-address' ? row.walking : null,
    updatedAt: row.updatedAt,
    stale: row.stale,
  });
}

const stringArray = z.array(z.string());
export async function getOrderedStops(userId: string) {
  const preferences = await getPreferences(userId);
  const ids = preferences.transport.favouriteStops.slice(0, 25);
  const rows = await db.favoriteStop.findMany({ where: { userId, stopId: { in: ids } } });
  return orderedFavourites.parse({
    favourites: ids.map((stopId) => {
      const filters = rows.find((row) => row.stopId === stopId);
      const lines = stringArray.parse(filters?.lineIds ?? []);
      const directions = stringArray.parse(filters?.directionIds ?? []);
      const direction =
        directions.length === 1 && /^[01]$/.test(directions[0]!)
          ? Number(directions[0])
          : undefined;
      return {
        stopId,
        ...(lines.length === 1 ? { lineId: lines[0] } : {}),
        ...(direction === undefined ? {} : { direction }),
      };
    }),
  });
}

export async function saveOrderedStops(userId: string, body: z.infer<typeof orderedFavourites>) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const stopIds = body.favourites.map(({ stopId }) => stopId);
    if ((await tx.transportStop.count({ where: { id: { in: stopIds } } })) !== stopIds.length)
      throw new AppError(400, 'VALIDATION_ERROR', 'Select stops from the transport catalogue.');
    const previous = await getPreferences(userId, tx);
    const preferences = await normalizePreferences(previous, {
      transport: { favouriteStops: stopIds },
    });
    await persistPreferencesTransaction(tx, userId, preferences);
    for (const item of body.favourites)
      await tx.favoriteStop.update({
        where: { userId_stopId: { userId, stopId: item.stopId } },
        data: {
          lineIds: item.lineId ? [item.lineId] : [],
          directionIds: item.direction === undefined ? [] : [String(item.direction)],
        },
      });
  });
  await invalidateDeviceFeeds('preferences', userId);
  return body;
}
