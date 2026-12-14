import { z } from 'zod';
import { NEWS_CATEGORIES } from '../lib/news-categories.js';
const o = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const count = z.number().int().nonnegative(),
  fraction = z.number().min(0).max(1),
  time = z.iso.datetime({ offset: true }),
  id = z.string().min(1).max(160);
export const classifierText = o({
  et: z.string().min(1).max(10000),
  en: z.string().min(1).max(10000),
});
export const classifierKind = z.enum(['category', 'location']);
export type ClassifierKind = z.infer<typeof classifierKind>;
export const classifierReason = z.enum([
  'INSUFFICIENT_LABELS',
  'INSUFFICIENT_CONTROLS',
  'NO_VALID_MODEL',
  'NOT_TRAINED',
  'LABELS_CHANGED',
  'BASELINE_CHANGED',
  'FEATURE_DISABLED',
  'FLAGS_UNAVAILABLE',
  'DATA_UNAVAILABLE',
]);
export const classifierDecision = z.enum([
  'INSUFFICIENT_LABELS',
  'INSUFFICIENT_CONTROLS',
  'NO_RULES',
  'NO_IMPROVEMENT',
  'REGRESSION',
  'WOULD_ACTIVATE',
  'ACTIVATED',
  'UNCHANGED',
  'LABELS_CHANGED',
]);
export type ClassifierDecision = z.infer<typeof classifierDecision>;
export const classifierMetrics = o({
  trainingSamples: count,
  evaluationSamples: count,
  trainingGroups: count,
  evaluationGroups: count,
  controlSamples: count,
  baselineAccuracy: fraction.nullable(),
  candidateAccuracy: fraction.nullable(),
  coverage: fraction.nullable(),
  changedPredictions: count,
  improvedPredictions: count,
  regressedPredictions: count,
  ruleCount: count,
});
export const classifierEvaluation = classifierMetrics.extend({
  id,
  kind: classifierKind,
  mode: z.enum(['evaluate', 'train']),
  status: z.enum(['evaluated', 'activated', 'retained', 'rejected', 'insufficient_data']),
  decision: classifierDecision,
  decisionText: classifierText,
  modelVersion: id.nullable(),
  createdAt: time,
  corpusHash: z.string().regex(/^[a-f0-9]{64}$/),
});
export const classifierModelStatus = o({
  kind: classifierKind,
  available: z.boolean(),
  reason: classifierReason.nullable(),
  reasonText: classifierText.nullable(),
  version: id.nullable(),
  ruleCount: count,
  trainedAt: time.nullable(),
  accuracy: o({ baseline: fraction, candidate: fraction, samples: count }).nullable(),
});
export const classifierStatus = o({
  enabled: z.boolean(),
  available: z.boolean(),
  reason: classifierReason.nullable(),
  reasonText: classifierText.nullable(),
  models: z.array(classifierModelStatus).length(2),
  data: o({ reviewed: count, scanned: count, current: count, truncated: z.boolean() }),
  schedule: o({
    cron: z.literal('0 4 * * 1'),
    timezone: z.literal('Europe/Tallinn'),
    lastRun: o({
      status: z.string(),
      startedAt: time,
      finishedAt: time.nullable(),
      error: z.string().nullable(),
    }).nullable(),
  }),
  notice: classifierText,
  updatedAt: time,
  stale: z.boolean(),
});
export const classifierHistory = o({
  evaluations: z.array(classifierEvaluation).max(50),
  nextCursor: z.string().nullable(),
  notice: classifierText,
  updatedAt: time,
  stale: z.boolean(),
});
export const classifierHistoryQuery = o({
  kind: classifierKind.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  cursor: z.string().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
}).superRefine((row, ctx) => {
  if (
    row.from &&
    row.to &&
    (row.from > row.to || Date.parse(row.to) - Date.parse(row.from) > 365 * 86400000)
  )
    ctx.addIssue({ code: 'custom', message: 'Choose an ordered range of at most366days.' });
});
export const classifierRetrain = o({ mode: z.enum(['evaluate', 'train']).default('evaluate') });
export const classifierRule = o({
  language: z.enum(['et', 'en', 'ru']),
  terms: z
    .array(z.string().regex(/^[\p{L}\p{M}]{2,40}$/u))
    .min(2)
    .max(3),
  label: z.string().min(2).max(30),
  support: count.min(3),
  purity: fraction.min(0.9),
});
export const classifierPayload = o({
  version: z.literal(1),
  learner: z.literal('feedback-rules-1'),
  origin: z.literal('real'),
  kind: classifierKind,
  baselineVersion: z.string().min(1).max(100),
  rules: z.array(classifierRule).max(256),
}).superRefine((model, ctx) => {
  for (const rule of model.rules)
    if (
      model.kind === 'category'
        ? !NEWS_CATEGORIES.includes(rule.label as (typeof NEWS_CATEGORIES)[number])
        : !/^[A-Z]{2}$/.test(rule.label)
    )
      ctx.addIssue({ code: 'custom', message: 'Rule label must match its classifier kind.' });
});
export type ClassifierPayload = z.infer<typeof classifierPayload>;
export type ClassifierMetrics = z.infer<typeof classifierMetrics>;
