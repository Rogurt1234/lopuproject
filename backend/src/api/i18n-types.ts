import { z } from 'zod';
import { uiLocaleSchema } from '../lib/ui-locale.js';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.number().int().nonnegative();
export const i18nParamsSchema = object({ lang: uiLocaleSchema });
const bundle = object({ keys: count, hash });
const languageCoverage = object({
  translatedKeys: count,
  missingKeys: z.array(z.string()),
  invalidKeys: z.array(z.string()),
});
export const i18nCoverageSchema = object({
  complete: z.literal(true),
  totalKeys: count,
  locales: object({
    et: languageCoverage,
    en: languageCoverage,
  }),
});
export const i18nBundleSchema = object({
  language: uiLocaleSchema,
  messages: z.record(z.string().min(1), z.string().min(1)),
  bundleVersion: hash,
  bundles: object({ core: bundle, settings: bundle, activity: bundle, search: bundle }),
  coverage: i18nCoverageSchema,
  updatedAt: z.iso.datetime({ offset: true }),
  stale: z.boolean(),
  source: object({
    id: z.literal('hommik:i18n'),
    type: z.literal('derived'),
    observedAt: z.iso.datetime({ offset: true }),
  }),
});
