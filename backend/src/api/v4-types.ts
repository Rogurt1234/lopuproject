import { z } from 'zod';
export const layerIds = [
  'earthquakes',
  'natural',
  'disasters',
  'wildfires',
  'news-events',
  'conflict',
  'weather-alerts',
  'flights',
  'ships',
  'cables',
  'energy',
] as const;
export type LayerId = (typeof layerIds)[number];
export const layerIdSchema = z.enum(layerIds);
export const strict = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
export const timestamp = z.iso.datetime({ offset: true });
export const sectionMeta = { available: z.boolean(), updatedAt: timestamp, stale: z.boolean() };
export const jsonObject = z.record(z.string(), z.unknown());
export const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
export const bboxSchema = z
  .tuple([
    z.number().min(-180).max(180),
    z.number().min(-90).max(90),
    z.number().min(-180).max(180),
    z.number().min(-90).max(90),
  ])
  .refine(([w, s, e, n]) => w < e && s < n, 'Invalid bounding box');
export type BBox = z.infer<typeof bboxSchema>;
const line = z.array(position).min(2);
const ring = z
  .array(position)
  .min(4)
  .refine(
    (v) => v[0]![0] === v.at(-1)![0] && v[0]![1] === v.at(-1)![1],
    'Polygon rings must be closed',
  );
const polygon = z.array(ring).min(1);
export const geometrySchema = z.discriminatedUnion('type', [
  strict({ type: z.literal('Point'), coordinates: position }),
  strict({ type: z.literal('MultiPoint'), coordinates: z.array(position).min(1) }),
  strict({ type: z.literal('LineString'), coordinates: line }),
  strict({ type: z.literal('MultiLineString'), coordinates: z.array(line).min(1) }),
  strict({ type: z.literal('Polygon'), coordinates: polygon }),
  strict({ type: z.literal('MultiPolygon'), coordinates: z.array(polygon).min(1) }),
]);
export type Geometry = z.infer<typeof geometrySchema>;
export const featureSchema = strict({
  type: z.literal('Feature'),
  id: z.string(),
  geometry: geometrySchema,
  properties: strict({
    id: z.string(),
    layer: layerIdSchema,
    title: z.string(),
    severity: z.number().int().min(0).max(100),
    startedAt: timestamp,
    updatedAt: timestamp,
    source: z.string(),
    sourceUrl: z.url(),
    data: jsonObject,
  }),
});
export type GeoFeature = z.infer<typeof featureSchema>;
export const layerUnavailableReasonSchema = strict({
  sourceId: z.string(),
  code: z.enum([
    'KEY_NOT_CONFIGURED',
    'LICENSE_REQUIRED',
    'NOT_FETCHED',
    'UPSTREAM_FAILED',
    'SOURCE_NOT_SELECTED',
    'FEATURE_DISABLED',
    'FEATURE_FLAGS_UNAVAILABLE',
  ]),
  message_et: z.string(),
  message_en: z.string(),
});
export const collectionSchema = strict({
  type: z.literal('FeatureCollection'),
  features: z.array(featureSchema),
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
  layer: layerIdSchema.nullable(),
  query: strict({ bbox: bboxSchema.nullable(), from: timestamp, to: timestamp }),
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  truncated: z.boolean(),
  coverage: strict({ earliest: timestamp.nullable(), latest: timestamp.nullable() }),
  ...sectionMeta,
  attribution: z.string(),
  unavailableReasons: z.array(layerUnavailableReasonSchema),
  rendering: strict({
    zoom: z.number(),
    mode: z.enum(['grid', 'features']),
    cellSizeDegrees: z.number().nullable(),
    pointCount: z.number().int().nonnegative(),
  }).optional(),
});
export const layerSchema = strict({
  reason: z.string().nullable(),
  id: layerIdSchema,
  name_et: z.string(),
  name_en: z.string(),
  category: z.string(),
  updateInterval: z.number().int().nonnegative(),
  attribution: z.string(),
  available: z.boolean(),
  sourceIds: z.array(z.string()),
  unavailableReasons: z.array(layerUnavailableReasonSchema),
});
export const notificationSchema = strict({
  id: z.string(),
  type: z.enum([
    'aurora',
    'electricity',
    'layer',
    'country',
    'keyword',
    'interconnector',
    'price',
    'digest',
    'automation',
    'reminder',
    'forecast',
  ]),
  title: z.string(),
  body: z.string(),
  createdAt: timestamp,
  readAt: timestamp.nullable(),
  alertId: z.string().nullable(),
  ruleId: z.string().nullable(),
  severity: z.number().min(0).max(100).nullable(),
  data: jsonObject.nullable(),
});
export const connectorIdSchema = z.enum(['estlink-1', 'estlink-2', 'ee-lv']);
export const ruleInputSchema = z.discriminatedUnion('type', [
  strict({ type: z.literal('aurora'), params: strict({ thresholdKp: z.number().min(0).max(9) }) }),
  strict({
    type: z.literal('electricity'),
    params: strict({
      direction: z.enum(['above', 'below']),
      threshold: z.number().min(-1000).max(1e6),
    }),
  }),
  strict({
    type: z.literal('layer'),
    params: strict({ layer: layerIdSchema, bbox: bboxSchema.optional() }),
  }),
  strict({
    type: z.literal('country'),
    params: strict({
      iso2: z
        .string()
        .regex(/^[A-Za-z]{2}$/)
        .toUpperCase(),
    }),
  }),
  strict({
    type: z.literal('keyword'),
    params: strict({ keyword: z.string().trim().min(2).max(100) }),
  }),
  strict({
    type: z.literal('interconnector'),
    params: strict({
      id: connectorIdSchema,
      statuses: z
        .array(z.enum(['reduced', 'outage']))
        .min(1)
        .max(2),
    }),
  }),
  strict({
    type: z.literal('price'),
    params: z.discriminatedUnion('kind', [
      strict({
        kind: z.literal('market'),
        symbol: z.string().trim().min(1).max(20).toUpperCase(),
        direction: z.enum(['above', 'below']),
        threshold: z.number().positive().max(1e12),
      }),
      strict({
        kind: z.literal('electricity'),
        direction: z.enum(['above', 'below']),
        threshold: z.number().min(-1000).max(1e6),
      }),
    ]),
  }),
]);
export function ruleWithFields<Shape extends z.ZodRawShape>(shape: Shape) {
  const [first, ...rest] = ruleInputSchema.options;
  return z.discriminatedUnion('type', [
    first.extend(shape),
    ...rest.map((rule) => rule.extend(shape)),
  ]);
}

export const ruleSchema = ruleWithFields({
  id: z.string(),
  minSeverity: z.number().int().min(0).max(100),
  enabled: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
  lastEvaluatedAt: timestamp.nullable(),
});
export const sourceHealthSchema = strict({
  id: z.string(),
  name: z.string(),
  available: z.boolean(),
  configured: z.boolean(),
  lastAttemptAt: timestamp.nullable(),
  lastSuccessAt: timestamp.nullable(),
  lastError: z.string().nullable(),
  attribution: z.string(),
  licenseUrl: z.string(),
});
export const alertTriggeredSchema = strict({
  ruleId: z.string(),
  notification: notificationSchema,
  updatedAt: timestamp,
  stale: z.literal(false),
});
