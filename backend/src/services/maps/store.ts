import { createHash } from 'node:crypto';
import { Prisma, type GeoEvent } from '@prisma/client';
import { db } from '../../db/client.js';
import { config } from '../../config.js';
import { databaseWrite } from '../../db/write.js';
import {
  geometrySchema,
  featureSchema,
  type Geometry,
  type LayerId,
  type BBox,
} from '../../api/v4-types.js';
import { countriesForGeometry, extent, intersects } from './geo.js';
import { newsFeatureVisible, visibleNewsFeatureIds } from '../admin/curation.js';
export type Observation = {
  externalId: string;
  title: string;
  geometry: Geometry;
  severity: number;
  startedAt: Date;
  endedAt?: Date | null;
  updatedAt: Date;
  expiresAt?: Date | null;
  source: string;
  sourceUrl: string;
  data: Record<string, unknown>;
  countries?: string[];
};
export const geoOrigin = () => (config.NODE_ENV !== 'test' ? { origin: 'real' } : {});
export async function saveObservations(layer: LayerId, observations: Observation[]) {
  const existingCountries = new Set(
    (await db.gazetteerCountry.findMany({ select: { iso2: true } })).map((country) => country.iso2),
  );
  const rows = observations.map((item) => {
    const geometry = geometrySchema.parse(item.geometry),
      box = extent(geometry);
    return {
      item,
      geometry,
      box,
      countries: [...new Set(item.countries ?? countriesForGeometry(geometry))].filter((iso) =>
        existingCountries.has(iso),
      ),
    };
  });
  for (let start = 0; start < rows.length; start += 75)
    await databaseWrite(() =>
      db.$transaction(
        async (tx) => {
          for (const { item, geometry, box, countries } of rows.slice(start, start + 75)) {
            const id = `${layer}:${createHash('sha256').update(item.externalId).digest('hex').slice(0, 24)}`;
            const values = {
              title: item.title,
              geometry: geometry as Prisma.InputJsonValue,
              properties: JSON.parse(JSON.stringify(item.data)) as Prisma.InputJsonValue,
              severity: Math.round(Math.max(0, Math.min(100, item.severity))),
              startedAt: item.startedAt,
              endedAt: item.endedAt ?? null,
              updatedAt: item.updatedAt,
              expiresAt: item.expiresAt ?? null,
              source: item.source,
              sourceUrl: item.sourceUrl,
              lat: (box[1] + box[3]) / 2,
              lon: (box[0] + box[2]) / 2,
              minLon: box[0],
              minLat: box[1],
              maxLon: box[2],
              maxLat: box[3],
              fetchedAt: new Date(),
              origin: 'real',
            };
            await tx.geoEvent.upsert({
              where: { layer_externalId: { layer, externalId: item.externalId } },
              create: {
                id,
                layer,
                externalId: item.externalId,
                ...values,
                countries: { create: countries.map((iso2) => ({ iso2 })) },
              },
              update: {
                ...values,
                countries: { deleteMany: {}, create: countries.map((iso2) => ({ iso2 })) },
              },
            });
          }
        },
        { timeout: 30000, maxWait: 30000 },
      ),
    );
  return rows.length;
}
export function feature(row: GeoEvent) {
  return featureSchema.parse({
    type: 'Feature',
    id: row.id,
    geometry: row.geometry,
    properties: {
      id: row.id,
      layer: row.layer,
      title: row.title,
      severity: row.severity,
      startedAt: row.startedAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      source: row.source,
      sourceUrl: row.sourceUrl,
      data: row.properties,
    },
  });
}
export async function storedFeatures(input: {
  layer?: LayerId;
  iso2?: string;
  bbox?: BBox;
  from: Date;
  to: Date;
  limit: number;
  current?: boolean;
}) {
  const where: Prisma.GeoEventWhereInput = {
    ...geoOrigin(),
    ...(input.layer ? { layer: input.layer } : {}),
    ...(input.iso2 ? { countries: { some: { iso2: input.iso2 } } } : {}),
    startedAt: { lt: input.to },
    AND: [
      { OR: [{ endedAt: null }, { endedAt: { gte: input.from } }] },
      ...(input.current ? [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] : []),
    ],
    ...(input.bbox
      ? {
          minLon: { lte: input.bbox[2] },
          maxLon: { gte: input.bbox[0] },
          minLat: { lte: input.bbox[3] },
          maxLat: { gte: input.bbox[1] },
        }
      : {}),
  };
  const rows = await db.geoEvent.findMany({
    where,
    orderBy: [{ severity: 'desc' }, { updatedAt: 'desc' }, { id: 'asc' }],
    take: 25000,
  });
  const hidden = rows.some((row) => row.layer === 'news-events')
    ? await visibleNewsFeatureIds()
    : new Set<string>();
  const filtered = rows.filter(
    (row) =>
      (row.layer !== 'news-events' || newsFeatureVisible(row.properties, hidden)) &&
      (row.endedAt && +row.endedAt === +row.startedAt
        ? +row.startedAt >= +input.from
        : !row.endedAt || +row.endedAt > +input.from) &&
      (!input.bbox || intersects([row.minLon, row.minLat, row.maxLon, row.maxLat], input.bbox)),
  );
  const unique =
    input.current && input.layer === 'flights'
      ? [
          ...new Map(
            [...filtered]
              .sort((a, b) => +a.updatedAt - +b.updatedAt)
              .map((row) => [
                String((row.properties as Record<string, unknown>).icao24 ?? row.externalId),
                row,
              ]),
          ).values(),
        ]
      : filtered;
  const coverage = await db.geoEvent.aggregate({
    where: { ...geoOrigin(), ...(input.layer ? { layer: input.layer } : {}) },
    _min: { startedAt: true },
    _max: { updatedAt: true },
  });
  const features = unique.slice(0, input.limit).map(feature);
  const boxes = features.map((f) => extent(f.geometry));
  const box: BBox | undefined = boxes.length
    ? [
        Math.min(...boxes.map((b) => b[0])),
        Math.min(...boxes.map((b) => b[1])),
        Math.max(...boxes.map((b) => b[2])),
        Math.max(...boxes.map((b) => b[3])),
      ]
    : undefined;
  return {
    features,
    ...(box ? { bbox: box } : {}),
    total: unique.length,
    limit: input.limit,
    truncated: unique.length > input.limit || rows.length === 25000,
    coverage: {
      earliest: coverage._min.startedAt?.toISOString() ?? null,
      latest: coverage._max.updatedAt?.toISOString() ?? null,
    },
  };
}
