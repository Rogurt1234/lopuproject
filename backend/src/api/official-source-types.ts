import { z } from 'zod';
const o = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const timestamp = z.iso.datetime({ offset: true }),
  resourceId = z.string().min(1).max(100),
  bilingualTextSchema = o({
    et: z.string().min(1).max(10000),
    en: z.string().min(1).max(10000),
  }),
  adminMeta = { updatedAt: timestamp, stale: z.boolean() };
export const officialDefinitionCatalogue = o({
  label: bilingualTextSchema,
  notice: bilingualTextSchema,
});
export const officialSourceReason = z.enum([
  'RSS_NOT_VERIFIED',
  'FEATURE_DISABLED',
  'FEATURE_FLAGS_UNAVAILABLE',
  'NOT_CONFIGURED',
  'SOURCE_DISABLED',
  'UPSTREAM_UNAVAILABLE',
]);
export type OfficialSourceReason = z.infer<typeof officialSourceReason>;
export const officialFetch = o({
  status: z.enum(['running', 'success', 'failed']),
  startedAt: timestamp,
  finishedAt: timestamp.nullable(),
});
export const officialSourceDefinition = o({
  id: z.enum(['ppa', 'rescue', 'government', 'health']),
  name: bilingualTextSchema,
  official: z.literal(true),
  sourceId: resourceId.nullable(),
  websiteUrl: z.httpUrl(),
  feedUrl: z.httpUrl().nullable(),
  attribution: z.string().min(1).max(1000),
  license: o({
    name: z.string().nullable(),
    url: z.httpUrl().nullable(),
    commercialUse: z.enum(['yes', 'no', 'unclear']),
  }),
  verification: o({
    checkedAt: timestamp,
    items: z.number().int().nonnegative().nullable(),
    newestItemAt: timestamp.nullable(),
    rssSha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .nullable(),
  }),
});
export const officialSource = officialSourceDefinition.extend({
  available: z.boolean(),
  reason: officialSourceReason.nullable(),
  reasonText: bilingualTextSchema.nullable(),
  lastSuccessfulFetch: timestamp.nullable(),
  lastFetch: officialFetch.nullable(),
});
export const officialSourceCatalogue = o({
  label: bilingualTextSchema,
  notice: bilingualTextSchema,
  sources: z.array(officialSource).max(50),
  ...adminMeta,
});
export const officialStatusRow = o({
  id: resourceId,
  active: z.boolean(),
  official: z.boolean(),
  lastSuccessfulFetch: timestamp.nullable(),
  lastFetch: officialFetch.nullable(),
});
export const officialStatusCache = o({
  origin: z.literal('real'),
  rows: z.array(officialStatusRow).max(50),
});
export type OfficialStatusRow = z.infer<typeof officialStatusRow>;
