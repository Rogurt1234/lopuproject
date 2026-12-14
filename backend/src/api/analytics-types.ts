import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { bilingualTextSchema, adminMeta } from './admin-types.js';
import { sceneTypeSchema } from './device-types.js';
export const analyticsFeatureSchema = z.enum([
  'news',
  'weather',
  'electricity',
  'markets',
  'currency',
  'events',
  'map',
  'baltic',
  'signals',
  'countries',
  'transport',
  'calendar',
  'digest',
  'household',
  'home',
  'settings',
  'onboarding',
]);
export const analyticsKindSchema = z.enum([
  'scene.view',
  'tap',
  'scene.skip',
  'qr.scan',
  'feature.use',
]);
export const analyticsReasonSchema = z
  .enum(['CONSENT_REQUIRED', 'FEATURE_DISABLED', 'FLAGS_UNAVAILABLE'])
  .nullable();
export const analyticsSettingsSchema = o({
  enabled: z.boolean(),
  available: z.boolean(),
  reason: analyticsReasonSchema,
  notice: bilingualTextSchema,
  ...adminMeta,
});
export const analyticsEventSchema = o({
  kind: analyticsKindSchema,
  feature: analyticsFeatureSchema,
  scene: sceneTypeSchema.nullable(),
  occurredAt: t,
  count: z.number().int().min(1).max(100).default(1),
});
export const analyticsBatchSchema = o({
  batchId: z.uuid().toLowerCase(),
  consented: z.literal(true),
  events: z.array(analyticsEventSchema).min(1).max(100),
}).refine(
  (batch) => batch.events.reduce((sum, event) => sum + event.count, 0) <= 1000,
  'At most1000 event units per batch.',
);
const count = z.number().int().nonnegative();
export const analyticsTotalsSchema = o({
  sceneViews: count,
  taps: count,
  skips: count,
  qrScans: count,
  featureUses: count,
});
export const analyticsReceiptSchema = o({
  accepted: count,
  ignored: count,
  duplicate: z.boolean(),
  available: z.boolean(),
  reason: analyticsReasonSchema,
  ...adminMeta,
});
export const analyticsQuerySchema = o({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  feature: analyticsFeatureSchema.optional(),
  event: analyticsKindSchema.optional(),
});
export const analyticsTrendsSchema = o({
  from: z.iso.date(),
  to: z.iso.date(),
  timezone: z.literal('Europe/Tallinn'),
  days: z.array(analyticsTotalsSchema.extend({ date: z.iso.date() })),
  features: z.array(analyticsTotalsSchema.extend({ feature: analyticsFeatureSchema })),
  scenes: z.array(analyticsTotalsSchema.extend({ scene: sceneTypeSchema })),
  totals: analyticsTotalsSchema,
  storage: z.literal('daily_aggregates'),
  retentionMonths: z.literal(13),
  ...adminMeta,
});
