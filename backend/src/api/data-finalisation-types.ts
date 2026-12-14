import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { finalSlotSchema, finalWindowSchema, fixedCostsSchema } from './energy-types.js';
import { forecastWindowSchema } from './forecast-types.js';
const n = z.number().finite(),
  nil = n.nullable(),
  s = z.string(),
  count = n.int().nonnegative();
export const dataMeta = {
  available: z.boolean(),
  reason: s.nullable(),
  updatedAt: t,
  stale: z.boolean(),
};
export const energyPackageDisplaySchema = o({
  operator: s,
  operatorName: s,
  package: s,
  packageName: s,
  displayName: s,
});
const level = z.enum(['cheap', 'normal', 'expensive']);
const reference = o({
  averageFinalCentsKwh: nil,
  differencePct: nil,
  level: level.nullable(),
  coveredHours: n.nonnegative(),
  expectedHours: n.nonnegative(),
});
export const nowSummarySchema = o({
  now: t,
  package: energyPackageDisplaySchema,
  current: finalSlotSchema.nullable(),
  level: level.nullable(),
  comparison: o({ today: reference, last30Days: reference }),
  nextCheaper: o({ from: t, to: t, finalCentsKwh: n, minutesUntil: count }).nullable(),
  cheapestWindow: finalWindowSchema.nullable(),
  tomorrow: o({
    published: z.boolean(),
    averageFinalCentsKwh: nil,
    changePct: nil,
    text: o({ et: s, en: s }),
    expectedAt: t,
    minutesUntilExpected: count,
  }),
  warnings: z.array(s),
  ...dataMeta,
});
export const electricityMonthSchema = o({
  month: s.regex(/^\d{4}-\d{2}$/),
  from: t,
  to: t,
  package: energyPackageDisplaySchema,
  averageFinalCentsKwh: nil,
  spotAverageFinalCentsKwh: nil,
  consumption: o({
    monthlyKwh: nil,
    estimatedMonthToDateKwh: nil,
    basis: z.literal('uniform-over-month-hours'),
  }),
  estimatedBillEur: nil,
  variableCostsEur: nil,
  fixedCostsEur: nil,
  monthlyFixedCosts: fixedCostsSchema,
  comparison: o({
    fixedOfferExVatCentsKwh: n,
    spotBillEur: nil,
    fixedBillEur: nil,
    savingsWithSpotEur: nil,
    text: o({ et: s, en: s }),
  }).nullable(),
  coverage: o({
    coveredHours: n.nonnegative(),
    expectedHours: n.nonnegative(),
    complete: z.boolean(),
  }),
  warnings: z.array(s),
  ...dataMeta,
});
export const electricityPlanQuerySchema = o({
  hours: z.coerce
    .number()
    .min(0.25)
    .max(24)
    .refine((value) => Number.isInteger(value * 4))
    .default(3),
  kwh: z.coerce.number().positive().max(1000).optional(),
  days: z.coerce.number().int().min(1).max(7).default(7),
});
export const electricityPlanSchema = o({
  from: t,
  to: t,
  hours: n.positive(),
  kwh: nil,
  days: n.int().min(1).max(7),
  package: energyPackageDisplaySchema,
  best: forecastWindowSchema.nullable(),
  windows: z.array(forecastWindowSchema).max(7),
  forecastAvailable: z.boolean(),
  modelVersion: s.nullable(),
  generatedAt: t.nullable(),
  missingDates: z.array(z.iso.date()),
  warnings: z.array(s),
  ...dataMeta,
});
export const commodityEnrichment = {
  priceEur: nil,
  eurUnit: s,
  fxDate: z.iso.date().nullable(),
  history: z
    .array(o({ date: z.iso.date(), price: n, priceEur: nil, fxDate: z.iso.date().nullable() }))
    .max(100),
  whyItMatters: o({ et: s, en: s }),
};
export const macroEnrichment = {
  latest: o({ period: s, ee: n, eu: n, differencePp: n }).nullable(),
  history: z.array(o({ period: s, ee: nil, eu: nil })).max(24),
};
export const euriborSchema = o({
  source: z.literal('Bank of Finland / EMMI'),
  sourceUrl: z.url(),
  attribution: s,
  delayHours: z.literal(24),
  rates: z
    .array(
      o({
        tenorMonths: z.union([z.literal(3), z.literal(6), z.literal(12)]),
        date: z.iso.date().nullable(),
        ratePct: nil,
        change1mPp: nil,
        change1yPp: nil,
        history: z.array(o({ date: z.iso.date(), ratePct: n })).max(370),
        ...dataMeta,
      }),
    )
    .length(3),
  loan: o({
    tenorMonths: z.union([z.literal(3), z.literal(6), z.literal(12)]),
    marginPct: n,
    balanceEur: n,
    remainingMonths: count,
    nextResetDate: z.iso.date().nullable(),
    previousRatePct: nil,
    latestRatePct: nil,
    paymentNowEur: nil,
    paymentAtResetEstimateEur: nil,
    monthlyChangeEur: nil,
    estimateNotFutureFixing: z.literal(true),
    assumptions: z.array(s),
    text: o({ et: s, en: s }),
  }).nullable(),
  ...dataMeta,
});
