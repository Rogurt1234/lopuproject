import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import proj4 from 'proj4';
import { roadsDataSchema } from '../../api/daily-types.js';
import { provider, sourceJson } from '../maps/provider.js';
import { recordSource } from '../maps/sources.js';
import { dailyMeta } from './meta.js';
import { plain } from '../signals/central-banks.js';
const base = 'https://tarktee.ee/tarktee/rest/services/tram/';
const est97 =
  '+proj=lcc +lat_0=57.5175539305556 +lon_0=24 +lat_1=59.3333333333333 +lat_2=58 +x_0=500000 +y_0=6375000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';
const rawSchema = z.object({
  spatialReference: z.object({ wkid: z.number() }).optional(),
  features: z.array(
    z.object({
      attributes: z.record(z.string(), z.unknown()),
      geometry: z
        .object({ x: z.number().optional(), y: z.number().optional() })
        .passthrough()
        .nullable()
        .optional(),
    }),
  ),
});
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const text = (v: unknown) => (typeof v === 'string' ? plain(v) : '');
const stamp = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 8.64e15
    ? new Date(v).toISOString()
    : null;
export function roadCoordinates(x: number, y: number, wkid: number) {
  const result = wkid === 3301 ? proj4(est97, 'EPSG:4326', [x, y]) : wkid === 4326 ? [x, y] : null;
  if (
    !result ||
    !Number.isFinite(result[0]) ||
    !Number.isFinite(result[1]) ||
    Math.abs(result[0]!) > 180 ||
    Math.abs(result[1]!) > 90
  )
    throw new Error('Unsupported road coordinates');
  return { lon: result[0]!, lat: result[1]! };
}
export function parseRoadSection(value: unknown, kind: 'weather' | 'warnings' | 'iceRoads') {
  const raw = rawSchema.parse(value),
    result: z.infer<typeof roadsDataSchema> = { weather: [], warnings: [], iceRoads: [] };
  for (const row of raw.features) {
    const a = row.attributes,
      id = String(a.objectid ?? '');
    if (!id) continue;
    if (kind === 'weather') {
      if (row.geometry?.x === undefined || row.geometry.y === undefined) continue;
      const coords = roadCoordinates(
        row.geometry.x,
        row.geometry.y,
        raw.spatialReference?.wkid ?? 3301,
      );
      result.weather.push({
        id,
        name: text(a.site_name),
        ...coords,
        airTempC: num(a.air_temp),
        roadTempC: num(a.road_temp),
        surface: text(a.road_status) || null,
        observedAt: stamp(a.measurement_time),
      });
    }
    if (kind === 'warnings') {
      const coords =
        row.geometry?.x !== undefined && row.geometry.y !== undefined
          ? roadCoordinates(row.geometry.x, row.geometry.y, raw.spatialReference?.wkid ?? 3301)
          : { lat: null, lon: null };
      result.warnings.push({
        id,
        title: text(a.event_type ?? a.name ?? a.description),
        description: text(a.description ?? a.additional_info),
        ...coords,
        updatedAt: stamp(a.modified_at ?? a.created_at),
      });
    }
    if (kind === 'iceRoads')
      result.iceRoads.push({
        id,
        description: text(a.description),
        open: a.isopen === 1 ? true : a.isopen === 0 ? false : null,
        maxWeightTonnes: num(a.maxweight) && Number(a.maxweight) > 0 ? Number(a.maxweight) : null,
        updatedAt: stamp(a.modified_at),
      });
  }
  return roadsDataSchema.parse(result);
}
export async function roads() {
  if (!(await import('../../config.js')).config.LEGACY_TRAVEL_DATA_ENABLED)
    throw new AppError(410, 'FEATURE_REMOVED', 'Road conditions have been removed.');
  const sections = [
    ['weather', 'road_weather_stations'],
    ['warnings', 'emergency_events'],
    ['iceRoads', 'ice_roads'],
  ] as const;
  const results = await Promise.all(
    sections.map(async ([kind, layer]) => ({
      kind,
      ...(await provider('roads-ee', `daily:roads:${kind}`, 300000, roadsDataSchema.parse, () =>
        sourceJson(
          `${base}${layer}/MapServer/0/query?f=json&where=1%3D1&outFields=*&outSpatialReference=4326`,
        ).then((raw) => parseRoadSection(raw, kind)),
      )),
    })),
  );
  const failed = results.filter((row) => !row.available).map((row) => row.kind);
  if (failed.length) await recordSource('roads-ee', false, 'PARTIAL_OR_UNAVAILABLE');
  const oldest = results.map((row) => row.updatedAt).sort()[0]!;
  return {
    weather: results.flatMap((row) => row.data?.weather ?? []),
    iceRoadsReason: failed.includes('iceRoads')
      ? 'UPSTREAM_UNAVAILABLE'
      : results.some((row) => row.kind === 'iceRoads' && row.data?.iceRoads.length)
        ? null
        : 'NO_ACTIVE_ICE_ROADS',
    warnings: results.flatMap((row) => row.data?.warnings ?? []),
    iceRoads: results.flatMap((row) => row.data?.iceRoads ?? []),
    ...dailyMeta(
      'roads-ee',
      'https://tarktee.ee/',
      {
        data: results.some((row) => row.data) ? {} : null,
        available: results.some((row) => row.available),
        updatedAt: oldest,
        stale: failed.length > 0,
      },
      failed.length ? `UNAVAILABLE_SECTIONS:${failed.join(',')}` : null,
    ),
  };
}
