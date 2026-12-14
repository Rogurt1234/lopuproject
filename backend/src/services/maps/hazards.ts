import { z } from 'zod';
import { parse } from 'csv-parse/sync';
import { config } from '../../config.js';
import { geometrySchema, type Geometry } from '../../api/v4-types.js';
import { provider, sourceJson, sourceText } from './provider.js';
import { magnitudeSeverity, gdacsSeverity, severity, validDate, publicUrl } from './geo.js';
import type { Observation } from './store.js';
const object = z.record(z.string(), z.unknown());
const observationSchema = z.object({
  externalId: z.string(),
  title: z.string(),
  geometry: geometrySchema,
  severity: z.number(),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date().nullable().optional(),
  updatedAt: z.coerce.date(),
  expiresAt: z.coerce.date().nullable().optional(),
  source: z.string(),
  sourceUrl: z.string(),
  data: object,
  countries: z.array(z.string()).optional(),
});
export const observationsSchema = z.array(observationSchema);
export function parseEarthquakes(value: unknown): Observation[] {
  const response = z
    .object({
      type: z.literal('FeatureCollection'),
      features: z.array(
        z.object({
          id: z.string(),
          geometry: z.object({ type: z.literal('Point'), coordinates: z.array(z.number()).min(2) }),
          properties: z.object({
            title: z.string(),
            mag: z.number().nullable(),
            time: z.number(),
            updated: z.number(),
            url: z.string(),
            status: z.string().optional(),
            tsunami: z.number().optional(),
          }),
        }),
      ),
    })
    .parse(value);
  return response.features.map((f) => ({
    externalId: f.id,
    title: f.properties.title,
    geometry: {
      type: 'Point',
      coordinates: [f.geometry.coordinates[0]!, f.geometry.coordinates[1]!],
    },
    severity: magnitudeSeverity(f.properties.mag ?? 0),
    startedAt: new Date(f.properties.time),
    endedAt: new Date(f.properties.time),
    updatedAt: new Date(f.properties.updated),
    expiresAt: new Date(f.properties.time + 86400_000),
    source: 'usgs',
    sourceUrl: publicUrl(f.properties.url, 'https://earthquake.usgs.gov/'),
    data: {
      magnitude: f.properties.mag,
      depthKm: f.geometry.coordinates[2] ?? null,
      tsunami: f.properties.tsunami ?? null,
      status: f.properties.status ?? null,
    },
  }));
}
export async function earthquakes() {
  return provider('usgs', 'layer:earthquakes', 300_000, observationsSchema.parse, async () =>
    parseEarthquakes(
      await sourceJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson'),
    ),
  );
}
const categoryWeights: Record<string, number> = {
  wildfires: 60,
  severeStorms: 70,
  volcanoes: 75,
  floods: 70,
  seaLakeIce: 30,
  drought: 55,
  landslides: 70,
  earthquakes: 65,
};
export function parseNatural(value: unknown): Observation[] {
  const response = z
    .object({
      events: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          link: z.string(),
          closed: z.string().nullable(),
          categories: z.array(z.object({ id: z.string(), title: z.string() })),
          sources: z.array(z.object({ id: z.string(), url: z.string() })),
          geometry: z.array(
            z.object({ date: z.string(), type: z.string(), coordinates: z.unknown() }),
          ),
        }),
      ),
    })
    .parse(value);
  return response.events.flatMap((event) => {
    const geometries = event.geometry
        .flatMap((g) => {
          const parsed = geometrySchema.safeParse({ type: g.type, coordinates: g.coordinates });
          return parsed.success ? [{ date: validDate(g.date), geometry: parsed.data }] : [];
        })
        .sort((a, b) => +a.date - +b.date),
      last = geometries.at(-1);
    if (!last) return [];
    const category = event.categories[0]?.id ?? 'unknown';
    return [
      {
        externalId: event.id,
        title: event.title,
        geometry: last.geometry,
        severity: categoryWeights[category] ?? 40,
        startedAt: geometries[0]!.date,
        endedAt: event.closed ? validDate(event.closed) : null,
        updatedAt: last.date,
        expiresAt: event.closed ? validDate(event.closed) : new Date(Date.now() + 24 * 3600_000),
        source: 'eonet',
        sourceUrl: publicUrl(event.sources[0]?.url, event.link),
        data: {
          category,
          categories: event.categories,
          originalSources: event.sources,
          closed: event.closed,
        },
      },
    ];
  });
}
export async function natural() {
  const primary = await provider(
    'eonet',
    'layer:natural',
    900_000,
    observationsSchema.parse,
    async () =>
      parseNatural(
        await sourceJson('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=300'),
      ),
  );
  if (primary.data) return primary;
  const fallback = await disasters();
  return {
    ...fallback,
    data:
      fallback.data
        ?.filter((row) => row.data.eventType !== 'EQ')
        .map((row) => ({
          ...row,
          externalId: `gdacs:${row.externalId}`,
          data: { ...row.data, fallbackFor: 'eonet' },
        })) ?? null,
  };
}
export function parseDisasters(value: unknown): Observation[] {
  const response = z
    .object({
      type: z.literal('FeatureCollection'),
      features: z.array(z.object({ geometry: geometrySchema, properties: object })),
    })
    .parse(value);
  return response.features.flatMap((f) => {
    const p = f.properties;
    if (!p.eventid || !p.eventtype) return [];
    const startedAt = validDate(p.fromdate),
      endedAt = p.todate ? validDate(p.todate) : new Date(+startedAt + 4 * 86400_000);
    return [
      {
        externalId: `${p.eventtype}:${p.eventid}`,
        title: String(p.name ?? p.description ?? 'GDACS alert'),
        geometry: f.geometry,
        severity: gdacsSeverity(String(p.alertlevel ?? '')),
        startedAt,
        endedAt,
        updatedAt: validDate(p.datemodified ?? p.todate, p.fromdate ? startedAt : new Date()),
        expiresAt: new Date(Math.max(+endedAt, +startedAt + 4 * 86400_000)),
        source: 'gdacs',
        sourceUrl: publicUrl(
          typeof p.url === 'object' && p.url !== null && 'report' in p.url
            ? p.url.report
            : undefined,
          'https://www.gdacs.org/',
        ),
        data: {
          alertLevel: p.alertlevel ?? null,
          eventType: p.eventtype,
          eventId: p.eventid,
          country: p.country ?? null,
          iso3: p.iso3 ?? null,
        },
      },
    ];
  });
}
export async function disasters() {
  return provider('gdacs', 'layer:disasters', 900_000, observationsSchema.parse, async () => {
    const result = await Promise.allSettled(
      ['EQ', 'TC', 'FL', 'VO', 'WF', 'DR'].map(async (type) =>
        parseDisasters(
          await sourceJson(
            `https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP?eventtype=${type}`,
          ),
        ),
      ),
    );
    if (result.every((r) => r.status === 'rejected')) throw new Error('GDACS_UNAVAILABLE');
    if (result.some((r) => r.status === 'rejected')) throw new Error('GDACS_PARTIAL_RESPONSE');
    return result.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  });
}
export function clusterFires(text: string): Observation[] {
  const records = z
    .array(
      z.object({
        latitude: z.coerce.number().min(-90).max(90),
        longitude: z.coerce.number().min(-180).max(180),
        acq_date: z.string(),
        acq_time: z.coerce.string(),
        frp: z.coerce.number().nonnegative().optional(),
        confidence: z.coerce.string().optional(),
      }),
    )
    .parse(parse(text, { columns: true, skip_empty_lines: true, trim: true }));
  const groups = new Map<
    string,
    { count: number; lat: number; lon: number; frp: number; from: Date; to: Date }
  >();
  for (const row of records) {
    const time = row.acq_time.padStart(4, '0'),
      date = validDate(`${row.acq_date}T${time.slice(0, 2)}:${time.slice(2)}:00Z`),
      key = `${row.acq_date}:${Math.floor(row.latitude * 4)}:${Math.floor(row.longitude * 4)}`,
      old = groups.get(key);
    if (old) {
      old.count++;
      old.lat += row.latitude;
      old.lon += row.longitude;
      old.frp = Math.max(old.frp, row.frp ?? 0);
      old.from = new Date(Math.min(+old.from, +date));
      old.to = new Date(Math.max(+old.to, +date));
    } else
      groups.set(key, {
        count: 1,
        lat: row.latitude,
        lon: row.longitude,
        frp: row.frp ?? 0,
        from: date,
        to: date,
      });
  }
  return [...groups].map(([key, g]) => ({
    externalId: key,
    title: `VIIRS active fire detections: ${g.count}`,
    geometry: { type: 'Point', coordinates: [g.lon / g.count, g.lat / g.count] } as Geometry,
    severity: severity(20 + 15 * Math.log10(1 + g.count) + 15 * Math.log10(1 + g.frp)),
    startedAt: g.from,
    endedAt: g.to,
    updatedAt: g.to,
    expiresAt: new Date(+g.to + 86400_000),
    source: 'firms',
    sourceUrl: 'https://firms.modaps.eosdis.nasa.gov/map/',
    data: {
      detectionCount: g.count,
      maxFrpMw: g.frp,
      cellDegrees: 0.25,
      sensor: 'VIIRS NOAA-20 NRT',
      notIndividualIncidents: true,
    },
  }));
}
export async function wildfires() {
  return provider('firms', 'layer:wildfires', 900_000, observationsSchema.parse, async () =>
    clusterFires(
      await sourceText(
        `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(config.FIRMS_MAP_KEY)}/VIIRS_NOAA20_NRT/world/1`,
        { maxBytes: 25_000_000 },
      ),
    ),
  );
}
