import { z } from 'zod';
import { strict as o, timestamp } from './v4-types.js';
import { resourceId, bilingualTextSchema, adminMeta } from './admin-types.js';
export const coverageRegion = z.enum([
  'estonia',
  'europe',
  'americas',
  'asia',
  'africa',
  'oceania',
  'antarctica',
  'unknown',
]);
export const coverageAttribution = o({
  name: z.literal('mledoze/countries'),
  url: z.literal('https://github.com/mledoze/countries'),
  license: z.literal('ODbL-1.0'),
  licenseUrl: z.literal('https://opendatacommons.org/licenses/odbl/1-0/'),
  dataUrl: z.literal('/api/v1/reference/coverage-regions'),
});
export const coverageHeadline = o({
  articleId: resourceId,
  title: z.string().min(1).max(500),
  url: z.httpUrl().max(4096),
  sourceId: z.string().min(1).max(100),
  sourceName: z.string().min(1).max(200),
  language: z.string().max(20).nullable(),
  publishedAt: timestamp,
  publishedAtEstimated: z.boolean(),
  firstSeenAt: timestamp,
});
export const coverageOutlet = o({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  sourceIds: z.array(z.string()),
  sourceNames: z.array(z.string()),
  countryIso2: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable(),
  region: coverageRegion,
  firstReportedAt: timestamp,
  firstReportedEstimated: z.boolean(),
  firstObservedAt: timestamp,
  articleCount: z.number().int().positive(),
  headlines: z.array(coverageHeadline).min(1).max(10),
  headlinesTruncated: z.boolean(),
});
export const coverageResponse = o({
  storyId: resourceId,
  title: z.string().min(1).max(500),
  outletCount: z.number().int().min(1).max(100),
  articleCount: z.number().int().min(1).max(5000),
  firstReportedAt: timestamp,
  latestReportedAt: timestamp,
  outlets: z.array(coverageOutlet).min(1).max(100),
  regions: z
    .array(
      o({
        id: coverageRegion,
        name: bilingualTextSchema,
        outletCount: z.number().int().positive(),
        outletIds: z.array(z.string()).min(1),
      }),
    )
    .min(1)
    .max(8),
  notice: bilingualTextSchema,
  attribution: coverageAttribution,
  ...adminMeta,
});
export const coverageReference = o({
  version: z.literal(1),
  mappings: z
    .array(
      o({
        iso2: z.string().regex(/^[A-Z]{2}$/),
        region: z.enum(['Europe', 'Americas', 'Asia', 'Africa', 'Oceania', 'Antarctic']),
      }),
    )
    .max(300),
  attribution: coverageAttribution,
  sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
  updatedAt: timestamp,
  stale: z.literal(false),
});
export const coverageInput = o({ storyId: resourceId });
export const coverageCache = o({
  origin: z.literal('real'),
  data: coverageResponse,
  articleIds: z.array(resourceId).min(1).max(5000),
});
