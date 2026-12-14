import { z } from 'zod';
const o = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const id = z.string().min(1).max(100),
  time = z.iso.datetime({ offset: true });
export const evaluationCandidate = o({
  id,
  sourceId: id,
  title: z.string().min(1).max(500),
  summary: z.string().max(1500),
  publishedAt: time,
  firstSeenAt: time,
  category: id,
  topic: id.nullable(),
  storyId: id.nullable(),
  region: z.enum(['ee', 'world']).optional(),
  normalizedUrl: z.httpUrl().nullable().optional(),
  reEmittedAt: time.nullable().optional(),
});
export const evaluationCase = o({
  id,
  asOf: time,
  candidates: z.array(evaluationCandidate).max(5000),
  filters: z
    .array(
      o({ kind: z.enum(['source', 'category', 'keyword']), value: z.string().min(1).max(200) }),
    )
    .max(100)
    .optional(),
  labels: z.record(id, z.number().int().min(0).max(3)).optional(),
  loggedSlate: z.array(id).min(1).max(20).optional(),
  outcomes: z
    .array(o({ articleId: id, kind: z.enum(['click', 'qr', 'skip']), at: time }))
    .max(1000)
    .optional(),
  observationComplete: z.literal(true).optional(),
}).superRefine((row, ctx) => {
  const ids = new Set(row.candidates.map((c) => c.id)),
    slate = new Set(row.loggedSlate);
  const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
  if (ids.size !== row.candidates.length) issue('Candidate ids must be unique.');
  if (row.labels && Object.keys(row.labels).some((key) => !ids.has(key)))
    issue('Labels must reference candidates.');
  if (row.loggedSlate) {
    if (slate.size !== row.loggedSlate.length || row.loggedSlate.some((key) => !ids.has(key)))
      issue('Logged slate must contain unique known candidates.');
    if (!row.observationComplete) issue('Replay requires a complete observation window.');
  } else if (row.outcomes || row.observationComplete) issue('Outcomes require a logged slate.');
  for (const event of row.outcomes ?? []) {
    if (!slate.has(event.articleId)) issue('Outcomes must reference shown candidates.');
    if (
      Date.parse(event.at) < Date.parse(row.asOf) ||
      Date.parse(event.at) > Date.parse(row.asOf) + 86400000
    )
      issue('Outcomes must be within24hours after the decision.');
  }
});
export const evaluationInput = o({
  version: z.literal(1),
  origin: z.enum(['fixture', 'real']),
  cases: z.array(evaluationCase).min(1).max(100),
}).superRefine((input, ctx) => {
  if (new Set(input.cases.map((c) => c.id)).size !== input.cases.length)
    ctx.addIssue({ code: 'custom', message: 'Case ids must be unique.' });
  if (input.cases.reduce((n, c) => n + c.candidates.length, 0) > 100000)
    ctx.addIssue({ code: 'custom', message: 'At most100000 candidates total.' });
});
export type EvaluationCase = z.infer<typeof evaluationCase>;
export type EvaluationInput = z.infer<typeof evaluationInput>;
const count = z.number().int().nonnegative(),
  n = z.number().finite().nonnegative(),
  rate = z.number().min(0).max(1).nullable();
export const evaluationMetrics = o({
  selected: n,
  distinctOutlets: n,
  distinctCategories: n,
  outletDiversity: rate,
  meanAgeHours: n.nullable(),
  freshWithin6hShare: rate,
  maxOutletTop20: n,
  maxConsecutiveOutlet: n,
  maxTopicTop10: n,
  duplicateStories: n,
  suppressedShown: n,
  ndcg10: rate,
});
export const evaluationEngagement = o({
  available: z.boolean(),
  reason: z.enum(['NO_CONSENTED_AGGREGATES', 'NO_HISTORICAL_SLATES']).nullable(),
  from: z.iso.date().nullable(),
  to: z.iso.date().nullable(),
  counts: o({ sceneViews: count, taps: count, qrScans: count, skips: count }).nullable(),
});
export const evaluationReport = o({
  version: z.literal(1),
  generatedAt: time,
  origin: z.enum(['fixture', 'real']),
  policies: z
    .array(
      o({
        id: z.enum(['newest-first', 'source-cap-1', 'outlet-cap-2']),
        cases: count,
        metrics: evaluationMetrics,
        replay: o({
          availability: z.enum(['matched_slates', 'no_logged_slates']),
          matchedCases: count,
          unmatchedCases: count,
          impressions: count,
          clicks: count,
          qrScans: count,
          skips: count,
          clickThroughRate: rate,
          qrScanRate: rate,
          skipRate: rate,
        }),
      }),
    )
    .length(3),
  excluded: o({ notYetAvailable: count }),
  engagement: evaluationEngagement,
  limitations: o({ et: z.string(), en: z.string() }),
});
