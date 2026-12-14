import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { adminMeta, bilingualTextSchema, resourceId, pageQuery } from './admin-types.js';
import { sceneTypeSchema } from './device-types.js';
export const experimentStatus = z.enum(['draft', 'running', 'paused', 'completed']);
export const experimentVariant = o({
  id: z.enum(['a', 'b']),
  weightBps: z.number().int().min(1).max(9999),
  sceneOrder: z
    .array(sceneTypeSchema)
    .min(1)
    .max(11)
    .refine((a) => new Set(a).size === a.length)
    .nullable(),
  durationSec: z.number().int().min(5).max(600).nullable(),
});
const definition = {
  key: z.string().regex(/^[a-z][a-z0-9-]{2,63}$/),
  title: o({
    et: z.string().trim().min(1).max(160),
    en: z.string().trim().min(1).max(160),
  }),
  unit: z.enum(['user', 'device']),
  kind: z.enum(['scene_order', 'scene_duration']),
  conversion: z.enum(['tap', 'qr.scan', 'feature.use']),
  startsAt: t,
  endsAt: t,
  variants: z.tuple([experimentVariant, experimentVariant]),
};
const consistent = (v: z.infer<z.ZodObject<typeof definition>>) =>
  v.variants[0].id !== v.variants[1].id &&
  v.variants.reduce((sum, row) => sum + row.weightBps, 0) === 10000 &&
  +new Date(v.endsAt) > +new Date(v.startsAt) &&
  +new Date(v.endsAt) - +new Date(v.startsAt) <= 28 * 86400000 &&
  v.variants.every((row) =>
    v.kind === 'scene_order'
      ? row.sceneOrder !== null && row.durationSec === null
      : row.sceneOrder === null && row.durationSec !== null,
  );
export const experimentInput = o(definition).refine(
  consistent,
  'Inconsistent dates, weights or scene variants.',
);
export const experimentSchema = o({
  ...definition,
  id: resourceId,
  status: experimentStatus,
  active: z.boolean(),
  revision: z.number().int().positive(),
  createdAt: t,
  updatedAt: t,
}).refine(consistent);
export const experimentListQuery = o({
  ...pageQuery,
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: experimentStatus.optional(),
});
export const experimentList = o({
  experiments: z.array(experimentSchema),
  nextCursor: resourceId.nullable(),
  ...adminMeta,
});
export const experimentEnvelope = o({ experiment: experimentSchema, ...adminMeta });
export const experimentPatch = o({
  status: z.enum(['running', 'paused', 'completed']),
  expectedRevision: z.number().int().positive(),
});
export const experimentReason = z
  .enum(['CONSENT_REQUIRED', 'FEATURE_DISABLED', 'FLAGS_UNAVAILABLE', 'EXPERIMENT_INACTIVE'])
  .nullable();
export const experimentAssignment = o({
  experimentId: resourceId,
  key: definition.key,
  title: definition.title,
  unit: definition.unit,
  kind: definition.kind,
  variant: experimentVariant,
  conversion: definition.conversion,
  endsAt: t,
  revision: z.number().int().positive(),
});
export const experimentAssignments = o({
  assignments: z.array(experimentAssignment),
  available: z.boolean(),
  reason: experimentReason,
  notice: bilingualTextSchema,
  ...adminMeta,
});
export const experimentEvent = o({ day: z.iso.date(), kind: z.enum(['exposure', 'conversion']) });
export const experimentReceipt = o({
  counted: z.boolean(),
  duplicate: z.boolean(),
  available: z.boolean(),
  reason: experimentReason,
  ...adminMeta,
});
export const experimentRangeQuery = o({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export const experimentMetric = o({
  variantId: z.enum(['a', 'b']),
  exposures: z.number().int().nonnegative(),
  conversions: z.number().int().nonnegative(),
  conversionRate: z.number().min(0).max(1).nullable(),
  confidence95: o({ low: z.number().min(0).max(1), high: z.number().min(0).max(1) }).nullable(),
  sufficientSample: z.boolean(),
});
export const experimentResults = o({
  experiment: experimentSchema,
  from: z.iso.date(),
  to: z.iso.date(),
  timezone: z.literal('UTC'),
  unit: z.literal('subject_day'),
  variants: z.array(experimentMetric),
  days: z.array(o({ day: z.iso.date(), variants: z.array(experimentMetric) })),
  confidenceMethod: z.literal('wilson_95_descriptive'),
  notice: bilingualTextSchema,
  ...adminMeta,
});
