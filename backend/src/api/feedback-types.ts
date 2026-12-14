import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { adminMeta, feedbackSchema, pageQuery, resourceId } from './admin-types.js';
import { NEWS_CATEGORIES } from '../lib/news-categories.js';
export const feedbackSubmissionSchema = feedbackSchema
  .pick({ itemType: true, itemId: true, issue: true, comment: true, context: true })
  .extend({ requestId: z.uuid().toLowerCase(), comment: z.string().trim().max(2000) })
  .strict()
  .refine(
    (input) =>
      input.itemType !== 'electricity' ||
      z.iso.datetime({ offset: true }).safeParse(input.itemId).success,
    'Electricity itemId must be an ISO timestamp.',
  );
export const correctionLocation = o({
  name: z.string().trim().min(1).max(200),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export const classifierCorrectionSchema = z.discriminatedUnion('kind', [
  o({ kind: z.literal('category'), category: z.enum(NEWS_CATEGORIES) }),
  o({
    kind: z.literal('location'),
    countryIso2: z.string().regex(/^[A-Z]{2}$/),
    location: correctionLocation.nullable(),
  }),
]);
export const classifierLabelInput = z.union([
  o({ articleId: resourceId, correction: classifierCorrectionSchema }),
  o({ clear: z.literal(true) }),
]);
export const classifierExampleCoreSchema = o({
  id: resourceId,
  feedbackId: resourceId,
  articleId: resourceId,
  kind: z.enum(['category', 'location']),
  category: z.enum(NEWS_CATEGORIES).nullable(),
  countryIso2: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable(),
  location: correctionLocation.nullable(),
  language: z.string().min(2).max(20),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  createdAt: t,
  updatedAt: t,
});
export const classifierExampleSchema = classifierExampleCoreSchema.extend({
  title: z.string(),
  summary: z.string(),
  current: z.boolean(),
});
export const feedbackHistoryQuery = o(pageQuery);
export const classifierExamplesQuery = o({
  ...pageQuery,
  feedbackId: resourceId.optional(),
  kind: z.enum(['category', 'location']).optional(),
});
export const feedbackSubmissionResponse = o({ feedback: feedbackSchema, ...adminMeta });
export const classifierLabelResponse = o({
  example: classifierExampleSchema.nullable(),
  ...adminMeta,
});
