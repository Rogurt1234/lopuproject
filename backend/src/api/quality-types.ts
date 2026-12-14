import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { adminMeta, bilingualTextSchema, resourceId, pageQuery } from './admin-types.js';

const count = z.number().int().nonnegative();
const rate = z.number().min(0).max(1).nullable();
export const qualityCodeSchema = z.enum([
  'silent',
  'flood',
  'parse-errors',
  'duplicates',
  'implausible',
]);
export type QualityCode = z.infer<typeof qualityCodeSchema>;
export const qualityMetricsSchema = o({
  itemsLastHour: count,
  itemsLast3Hours: count,
  baselineItemsPerHour: z.number().nonnegative().nullable(),
  baselineHours: z.number().nonnegative(),
  parseErrorRate: rate,
  duplicateRate: rate,
  invalidItemRate: rate,
  sampleCount: count,
  lastSuccessAt: t.nullable(),
  latestItemAt: t.nullable(),
  latestItemAgeSeconds: z.number().nonnegative().nullable(),
});
export const qualitySourceSchema = o({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['rss', 'api', 'map']),
  unit: z.enum(['articles', 'observations']),
  available: z.boolean(),
  paused: z.boolean(),
  state: z.enum(['ok', 'warning', 'critical', 'unobserved', 'paused']),
  issues: z.array(qualityCodeSchema),
  metrics: qualityMetricsSchema,
});
export const qualityPolicySchema = o({
  baselineDays: z.literal(7),
  minimumBaselineHours: z.literal(24),
  minimumBaselineSamples: z.literal(12),
  silentHours: z.literal(3),
  floodMultiplier: z.literal(5),
  floodMinimumItems: z.literal(20),
  parseErrorThreshold: z.literal(0.2),
  duplicateThreshold: z.literal(0.8),
  sampleRetentionDays: z.literal(14),
  alertRetentionDays: z.literal(90),
  spotEurMwh: o({ min: z.literal(-1000), max: z.literal(10000) }),
  temperatureC: o({ min: z.literal(-100), max: z.literal(65) }),
  windMs: o({ min: z.literal(0), max: z.literal(150) }),
});
export const qualitySummarySchema = o({
  sources: z.array(qualitySourceSchema),
  windowHours: count,
  policy: qualityPolicySchema,
  ...adminMeta,
});
export const qualityAlertSchema = o({
  id: resourceId,
  sourceId: z.string(),
  code: qualityCodeSchema,
  severity: z.enum(['warning', 'critical']),
  text: bilingualTextSchema,
  openedAt: t,
  lastSeenAt: t,
  acknowledgedAt: t.nullable(),
  resolvedAt: t.nullable(),
});
export const qualityQuerySchema = o({
  sourceId: z
    .string()
    .regex(/^[a-z0-9._:-]{1,100}$/)
    .optional(),
  hours: z.coerce.number().int().min(1).max(168).default(24),
});
export const qualityAlertsQuery = o({
  ...pageQuery,
  status: z.enum(['open', 'resolved', 'all']).default('open'),
});
