import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { resourceId, bilingualTextSchema, adminMeta } from './admin-types.js';
export const translationLanguage = z.enum(['et', 'en']);
export const translationReason = z
  .enum([
    'FEATURE_DISABLED',
    'FLAGS_UNAVAILABLE',
    'NOT_CONFIGURED',
    'UPSTREAM_UNAVAILABLE',
    'MODEL_NOT_INSTALLED',
    'UNSUPPORTED_LANGUAGE',
  ])
  .nullable();
export const translatedText = o({
  title: z.string().min(1).max(8000),
  summary: z.string().max(8000),
  language: translationLanguage,
  machineTranslated: z.literal(true),
  provider: z.enum(['tartunlp', 'argos']),
  attribution: o({ name: z.string().min(1).max(100), url: z.url() }),
});
export const translationItem = o({
  articleId: resourceId,
  original: o({
    title: z.string().max(500),
    summary: z.string().max(1500),
    language: z.string().max(20).nullable(),
  }),
  targetLanguage: translationLanguage,
  translation: translatedText.nullable(),
  available: z.boolean(),
  reason: translationReason,
  ...adminMeta,
});
export const translationSingle = translationItem.extend({ notice: bilingualTextSchema });
export const translationBatch = o({
  items: z.array(translationItem),
  notFound: z.array(resourceId),
  notice: bilingualTextSchema,
  ...adminMeta,
});
export const translationInput = o({
  articleIds: z
    .array(resourceId)
    .min(1)
    .max(20)
    .refine((ids) => new Set(ids).size === ids.length, 'Article ids must be unique.'),
  language: translationLanguage,
});
export const translationQuery = o({ language: translationLanguage });
export const translationCache = translatedText.extend({ generatedAt: t });
