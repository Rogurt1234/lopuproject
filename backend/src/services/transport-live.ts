import { z } from 'zod';
import { db } from '../db/client.js';
import { cached } from './cache.js';
import { fetchText } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { runBackgroundJob } from '../lib/job-context.js';
import { logger } from '../logger.js';
import { distanceMeters, consentedHomePoint } from './address-lookup.js';
import { ensureTallinnRoutes, tallinnTransportSource, lineKey } from './daily/route-catalog.js';
import { transitSource } from './daily/national-transit.js';
import { transportDepartures } from './transport.js';
import {
  transportLineSchema,
  transportVehicleSchema,
  transportShapeSchema,
  type TransportType,
  type TransportDepartures,
  type TransportLine,
} from '../api/transport-types.js';

const directionSchema = z.array(z.object({ id: z.string(), headsign: z.string() }));
const filtersSchema = z.array(z.string());
const source = {
  source: 'national-gtfs+tallinn-transport',
  sourceUrl: transitSource.sourceUrl,
  attribution: transitSource.attribution + '; ' + tallinnTransportSource.attribution,
};
export async function transportCatalog() {
  const rows = await db.transitFeed.findMany({
    where: {
      id: { in: ['national-gtfs', 'tallinn-gtfs'] },
      ...{ origin: 'real' },
    },
  });
  return {
    rows,
    generations: rows.map((row) => row.generation),
    updatedAt: rows.length
      ? new Date(Math.min(...rows.map((row) => +row.importedAt))).toISOString()
      : new Date().toISOString(),
    stale:
      !rows.length ||
      rows.some(
        (row) =>
          Boolean(row.lastError) ||
          Date.now() - +row.importedAt > (row.id === 'national-gtfs' ? 21600000 : 86400000),
      ),
  };
}
const lineDto = (row: {
  id: string;
  shortName: string;
  type: string;
  color: string | null;
  directions: unknown;
}): TransportLine =>
  transportLineSchema.parse({ ...row, directions: directionSchema.parse(row.directions) });
// Select explicit fields; Prisma rows include generation/feed metadata outside the wire contract.
function publicLine(row: Parameters<typeof lineDto>[0]): TransportLine {
  return lineDto({
    id: row.id,
    shortName: row.shortName,
    type: row.type,
    color: row.color,
    directions: row.directions,
  });
}
let catalogRefresh: Promise<unknown> | undefined;
async function ensureCatalog() {
  const catalog = await transportCatalog();
  const local = catalog.rows.find((row) => row.id === 'tallinn-gtfs');
  if ((!local || Date.now() - +local.importedAt > 86400000) && !catalogRefresh) {
    catalogRefresh = runBackgroundJob('transport-catalog-on-demand', ensureTallinnRoutes)
      .catch(() =>
        logger.warn(
          { code: 'TRANSPORT_CATALOG_REFRESH_FAILED' },
          'Transport metadata refresh will retry',
        ),
      )
      .finally(() => {
        catalogRefresh = undefined;
      });
  }
  return catalog;
}
export async function nearbyStops(input: {
  lat: number;
  lon: number;
  radius: number;
  limit: number;
}) {
  await (await import('./flags/index.js')).assertFeatureRule('data.transport');
  const origin = { lat: input.lat, lon: input.lon };

  const catalog = await ensureCatalog(),
    latDelta = input.radius / 111000,
    lonDelta = latDelta / Math.max(0.01, Math.cos((input.lat * Math.PI) / 180));
  const rows = await db.transportStop.findMany({
    where: {
      lat: { gte: input.lat - latDelta, lte: input.lat + latDelta },
      lon: { gte: input.lon - lonDelta, lte: input.lon + lonDelta },
    },
  });
  const selected = rows
    .map((row) => ({ ...row, distanceMeters: distanceMeters(origin, row) }))
    .filter((row) => row.distanceMeters <= input.radius)
    .sort((a, b) => a.distanceMeters - b.distanceMeters || a.id.localeCompare(b.id));
  const mappings = await db.transitLineStop.findMany({
    where: {
      generation: { in: catalog.generations },
      stopId: { in: selected.map((row) => row.id) },
    },
  });
  const keys = [...new Set(mappings.map((row) => row.lineId))];
  const lines = await db.transitLine.findMany({
    where: { generation: { in: catalog.generations }, id: { in: keys } },
  });
  const byLine = new Map(lines.map((row) => [row.id, publicLine(row)]));
  const stops = selected
    .filter((row) => mappings.some((mapping) => mapping.stopId === row.id))
    .slice(0, input.limit)
    .map((row) => ({
      ...row,
      walkingMinutes: Math.ceil(row.distanceMeters / 80),
      lines: [
        ...new Set(
          mappings.filter((mapping) => mapping.stopId === row.id).map((mapping) => mapping.lineId),
        ),
      ].flatMap((id) => {
        const line = byLine.get(id);
        return line ? [line] : [];
      }),
    }));
  return {
    origin,
    radiusMeters: input.radius,
    walkingEstimate: 'straight-line' as const,
    stops,
    ...source,
    available: lines.length > 0,
    reason: lines.length ? (stops.length ? null : 'NO_STOPS') : 'NOT_IMPORTED',
    updatedAt: catalog.updatedAt,
    stale: catalog.stale,
  };
}
export function walkingEstimate(
  origin: { lat: number; lon: number } | null,
  stop: { lat: number; lon: number },
  weather: { tempC: number; precipMm: number; code: number } | null,
  originKind: 'request' | 'consented-address' = 'request',
) {
  if (!origin)
    return {
      minutes: null,
      distanceMeters: null,
      weatherExtraMinutes: 0,
      origin: null,
      reason: 'ORIGIN_REQUIRED' as const,
    };
  const distance = Math.round(distanceMeters(origin, stop) * 1.3),
    base = Math.ceil(distance / 80);
  const slippery =
    weather &&
    ([56, 57, 66, 67, 71, 73, 75, 77, 85, 86].includes(weather.code) ||
      (weather.tempC <= 1 && weather.precipMm > 0));
  const extra = slippery ? Math.ceil((distance * 1.2) / 80) - base : 0;
  return {
    minutes: base + extra,
    distanceMeters: distance,
    weatherExtraMinutes: extra,
    origin: originKind,
    reason: weather ? null : ('WEATHER_UNAVAILABLE' as const),
  };
}
export async function batchDepartures(
  ids: string[],
  userId?: string,
  requestedOrigin?: { lat: number; lon: number },
  { ignoreFavouriteFilters = false }: { ignoreFavouriteFilters?: boolean } = {},
): Promise<TransportDepartures> {
  await (await import('./flags/index.js')).assertFeatureRule('data.transport');
  const origin = requestedOrigin ?? (userId ? await consentedHomePoint(userId) : null);
  let weather: { tempC: number; precipMm: number; code: number } | null = null;
  if (origin) {
    // Use observations already collected for the user's city; never trigger weather/geolocation fanout for each stop.
    const prefs = userId ? await (await import('./preferences.js')).getPreferences(userId) : null;
    if (prefs) {
      const cachedWeather = await db.apiCache.findUnique({
        where: { key: 'weather:' + prefs.city.id },
      });
      const parsed = (await import('./weather.js')).weatherDataSchema.safeParse(
        cachedWeather?.payload,
      );
      if (
        parsed.success &&
        cachedWeather &&
        Date.now() - +cachedWeather.fetchedAt < 3600000 &&
        cachedWeather.origin === 'real'
      ) {
        const current = parsed.data.current;
        const snow = parsed.data.hourly.find(
          (hour) =>
            Date.parse(hour.time) >= Date.now() &&
            Date.parse(hour.time) <= Date.now() + 3 * 3600000 &&
            [56, 57, 66, 67, 71, 73, 75, 77, 85, 86].includes(hour.code),
        );
        weather = snow ? { ...current, tempC: snow.tempC, code: snow.code } : current;
      }
    }
  }
  const catalog = await ensureCatalog();
  const favorites =
    userId && !ignoreFavouriteFilters
      ? await db.favoriteStop.findMany({ where: { userId, stopId: { in: ids } } })
      : [];
  const [knownStops, memberships, nationalRows] = await Promise.all([
    db.transportStop.findMany({ where: { id: { in: ids } } }),
    db.transitLineStop.findMany({
      where: { generation: { in: catalog.generations }, stopId: { in: ids } },
    }),
    db.transitDeparture.findMany({
      where: {
        generation: {
          in: catalog.rows
            .filter((row) => row.id === 'national-gtfs' && +row.coverageTo > Date.now())
            .map((row) => row.generation),
        },
        stopId: { in: ids.filter((id) => id.startsWith('gtfs:')) },
        mode: { in: ['train', 'bus', 'tram', 'trolley'] },
        scheduledAt: { gte: new Date(), lt: new Date(Date.now() + 86400000) },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 3000,
    }),
  ]);
  const neededLineIds = [
    ...new Set([
      ...memberships.map((row) => row.lineId),
      ...nationalRows.map((row) => lineKey('national-gtfs', row.routeId)),
    ]),
  ];
  const lines = await db.transitLine.findMany({
    where: { generation: { in: catalog.generations }, id: { in: neededLineIds } },
  });
  const stops = await Promise.all(
    ids.map(async (id) => {
      const known = knownStops.find((row) => row.id === id);
      if (!known) throw new AppError(404, 'STOP_NOT_FOUND', 'Unknown stop.');
      const walking = walkingEstimate(
        origin,
        known,
        weather,
        requestedOrigin ? 'request' : 'consented-address',
      );
      const favorite = favorites.find((row) => row.stopId === id),
        allowedLines = filtersSchema.parse(favorite?.lineIds ?? []),
        allowedDirections = filtersSchema.parse(favorite?.directionIds ?? []);
      let updatedAt = catalog.updatedAt,
        stale = catalog.stale,
        available = true,
        reason: string | null = null;
      let departures: TransportDepartures['stops'][number]['departures'];
      if (id.startsWith('gtfs:')) {
        available = catalog.rows.some(
          (row) => row.id === 'national-gtfs' && +row.coverageTo > Date.now(),
        );
        reason = available ? null : 'OUTSIDE_COVERAGE';
        departures = nationalRows
          .filter((row) => row.stopId === id)
          .slice(0, 300)
          .map((row) => {
            const line = lines.find((line) => line.id === lineKey('national-gtfs', row.routeId));
            return {
              lineId: lineKey('national-gtfs', row.routeId),
              route: row.route,
              directionId: row.directionId,
              headsign: row.destination,
              type: row.mode as TransportType,
              color: line?.color ?? null,
              scheduledAt: row.scheduledAt.toISOString(),
              realtimeAt: null,
              minutesUntil: Math.floor((+row.scheduledAt - Date.now()) / 60000),
              isRealtime: false,
              delaySeconds: null,
              vehicleId: null,
              leaveIn: null,
            };
          });
      } else {
        try {
          const result = await transportDepartures(id);
          updatedAt = result.updatedAt;
          stale = result.stale;
          departures = result.departures.map((row) => {
            const type = (row.mode === 'trol' ? 'trolley' : row.mode) as TransportType;
            const candidates = lines.filter(
              (line) =>
                line.type === type &&
                line.shortName === row.route &&
                memberships.some((m) => m.lineId === line.id && m.stopId === id),
            );
            const exact = candidates.flatMap((line) =>
              directionSchema
                .parse(line.directions)
                .filter(
                  (d) =>
                    d.headsign.trim().toLocaleLowerCase('et') ===
                    row.destination.trim().toLocaleLowerCase('et'),
                )
                .map((direction) => ({ line, direction })),
            );
            const match = exact.length === 1 ? exact[0] : null;
            const line = match?.line ?? (candidates.length === 1 ? candidates[0] : undefined);
            return {
              lineId: line?.id ?? `tal:${type}:${row.route}`,
              route: row.route,
              directionId: match?.direction.id ?? null,
              headsign: row.destination,
              type,
              color: line?.color ?? null,
              scheduledAt: row.scheduledAt,
              realtimeAt: row.realtime ? row.expectedAt : null,
              minutesUntil: Math.floor((Date.parse(row.expectedAt) - Date.now()) / 60000),
              isRealtime: row.realtime,
              delaySeconds: row.realtime ? row.delaySeconds : null,
              vehicleId: null,
              leaveIn: null,
            };
          });
        } catch (error) {
          if (error instanceof AppError && error.status === 404) throw error;
          available = false;
          stale = true;
          reason = 'UPSTREAM_UNAVAILABLE';
          departures = [];
        }
      }
      departures = departures
        .filter((row) => row.minutesUntil >= 0)
        .filter(
          (row) =>
            (!allowedLines.length || allowedLines.includes(row.lineId)) &&
            (!allowedDirections.length ||
              (row.directionId !== null && allowedDirections.includes(row.directionId))),
        )
        .map((row) => ({
          ...row,
          leaveIn: walking.minutes === null ? null : row.minutesUntil - walking.minutes,
        }));
      return { stop: known, walking, departures, available, reason, updatedAt, stale };
    }),
  );
  return {
    stops,
    ...source,
    available: stops.some((row) => row.available),
    reason: stops.every((row) => !row.available)
      ? 'UPSTREAM_UNAVAILABLE'
      : stops.some((row) => !row.available)
        ? 'PARTIAL'
        : null,
    updatedAt: stops.length
      ? new Date(Math.min(...stops.map((row) => Date.parse(row.updatedAt)))).toISOString()
      : catalog.updatedAt,
    stale: stops.some((row) => row.stale),
  };
}
export function parseTallinnVehicles(
  text: string,
  lines: TransportLine[],
  observedAt = new Date().toISOString(),
) {
  const vehicles = new Map<string, z.infer<typeof transportVehicleSchema>>();
  for (const row of text.trim().split(/\r?\n/)) {
    const fields = row.split(','),
      code = fields[0]?.slice(-1),
      type = code === '1' ? 'trolley' : code === '3' ? 'tram' : code === '2' ? 'bus' : null;
    const lon = Number(fields[2]) / 1e6,
      lat = Number(fields[3]) / 1e6,
      id = fields[6],
      label = fields[1];
    if (
      !type ||
      !id ||
      !label ||
      !fields[2] ||
      !fields[3] ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    )
      continue;
    const matches = lines.filter((line) => line.type === type && line.shortName === label),
      line = matches.length === 1 ? matches[0] : null;
    const heading = Number(fields[5]),
      speed = Number(fields[4]);
    vehicles.set(id, {
      id: 'tallinn:' + id,
      lineId: line?.id ?? `tal:${type}:${label}`,
      line: label,
      headsign: null,
      type,
      color: line?.color ?? null,
      lat,
      lon,
      heading:
        fields[5] && Number.isFinite(heading) && heading >= 0 && heading < 360 ? heading : null,
      speedKmh: fields[4] && Number.isFinite(speed) && speed >= 0 ? speed : null,
      delaySeconds: null,
      nextStop: null,
      observedAt,
    });
  }
  if (text.trim() && !vehicles.size) throw new Error('Invalid Tallinn GPS response');
  return [...vehicles.values()].slice(0, 5000);
}
export async function transportVehicles(requested: string[] = []) {
  await (await import('./flags/index.js')).assertFeatureRule('data.transport');

  const catalog = await ensureCatalog();
  const lines = (
    await db.transitLine.findMany({
      where: { generation: { in: catalog.generations }, feedId: 'tallinn-gtfs' },
    })
  ).map(publicLine);
  try {
    const result = await cached(
      'transport:vehicles:v38',
      5000,
      z.array(transportVehicleSchema).parse,
      async () => {
        try {
          const rows = parseTallinnVehicles(
            await fetchText('https://transport.tallinn.ee/gps.txt'),
            lines,
          );
          await (await import('./maps/sources.js')).recordSource('tallinn-transport', true);
          return rows;
        } catch (error) {
          await (
            await import('./maps/sources.js')
          ).recordSource('tallinn-transport', false, 'GPS_UNAVAILABLE');
          throw error;
        }
      },
      { strictOrigin: true },
    );
    return {
      vehicles: result.data.filter(
        (row) =>
          !requested.length || requested.includes(row.lineId) || requested.includes(row.line),
      ),
      lastUpdateAt: result.updatedAt,
      ...tallinnTransportSource,
      available: true,
      reason: result.stale ? 'UPSTREAM_UNAVAILABLE' : null,
      updatedAt: result.updatedAt,
      stale: result.stale,
    };
  } catch {
    return {
      vehicles: [],
      lastUpdateAt: null,
      ...tallinnTransportSource,
      available: false,
      reason: 'UPSTREAM_UNAVAILABLE',
      updatedAt: new Date().toISOString(),
      stale: true,
    };
  }
}
export async function transportShape(id: string) {
  await (await import('./flags/index.js')).assertFeatureRule('data.transport');

  const catalog = await ensureCatalog(),
    row = await db.transitLine.findFirst({
      where: { id, generation: { in: catalog.generations } },
    });
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Unknown transport line.');
  const shapes = await db.transitShape.findMany({
    where: { lineId: id, generation: row.generation },
  });
  return transportShapeSchema.parse({
    type: 'FeatureCollection',
    line: publicLine(row),
    features: shapes.map((shape) => ({
      type: 'Feature',
      id: [id, shape.shapeId, shape.directionId].join(':'),
      geometry: { type: 'LineString', coordinates: shape.coordinates },
      properties: {
        lineId: id,
        shapeId: shape.shapeId,
        directionId: shape.directionId,
        headsign: shape.headsign,
        color: row.color,
      },
    })),
    ...source,
    available: shapes.length > 0,
    reason: shapes.length ? null : 'SHAPES_UNAVAILABLE',
    updatedAt: catalog.updatedAt,
    stale: catalog.stale,
  });
}
