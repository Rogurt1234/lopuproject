import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
const s = z.string(),
  n = z.number().finite(),
  nn = n.nullable(),
  meta = { updatedAt: t, stale: z.boolean() };
export const forecastConfidence = z.enum(['high', 'medium', 'low']),
  forecastBasis = z.enum(['official', 'forecast', 'mixed', 'unavailable']);
export const forecastSlotSchema = o({
  from: t,
  to: t,
  p10: n,
  p50: n,
  p90: n,
  finalCentsKwhP50: n,
  confidence: forecastConfidence,
  source: z.enum(['official', 'forecast']),
  modelVersion: s.nullable(),
}).refine(
  (v) => v.p10 <= v.p50 && v.p50 <= v.p90 && Date.parse(v.to) > Date.parse(v.from),
  'Invalid price quantiles or interval',
);
export const forecastSchema = o({
  forecastAvailable: z.boolean(),
  area: z.literal('ee'),
  unit: z.literal('EUR/MWh'),
  timezone: z.literal('Europe/Tallinn'),
  resolutionMinutes: z.union([z.literal(15), z.literal(60)]).nullable(),
  modelVersion: s.nullable(),
  engine: z.enum(['lightgbm', 'baseline', 'mixed', 'unavailable']),
  generatedAt: t.nullable(),
  available: z.boolean(),
  slots: z.array(forecastSlotSchema),
  missingDates: z.array(z.iso.date()),
  warnings: z.array(s),
  ...meta,
});
const baseline = o({ mae: nn, rmse: nn, cheapest3hHitRate: nn });
export const forecastMetricSchema = o({
  horizon: n.int().min(1).max(7),
  samples: n.int().nonnegative(),
  days: n.int().nonnegative(),
  mae: nn,
  rmse: nn,
  coverageP10P90: nn,
  cheapest3hHitRate: nn,
  yesterday: baseline,
  lastWeek: baseline,
  beatsBothBaselines: z.boolean(),
  deployedEngine: z.enum(['lightgbm', 'baseline', 'unavailable']),
});
export const forecastAccuracySchema = o({
  area: z.literal('ee'),
  unit: z.literal('EUR/MWh'),
  modelVersion: s.nullable(),
  evaluatedAt: t.nullable(),
  period: o({ from: z.iso.date(), to: z.iso.date() }).nullable(),
  method: z.literal('walk-forward'),
  originHourUtc: z.literal(8),
  weatherPolicy: z.literal('as-issued-only'),
  metrics: z.array(forecastMetricSchema).length(7),
  available: z.boolean(),
  warnings: z.array(s),
  ...meta,
});
export const forecastDaySchema = o({
  date: z.iso.date(),
  source: z.enum(['official', 'forecast', 'mixed']),
  avgSpotEurMwh: n,
  avgFinalCentsKwh: n,
  minFinalCentsKwh: n,
  maxFinalCentsKwh: n,
  confidence: forecastConfidence,
  outlook: z.enum(['cheap', 'typical', 'expensive']),
  text: s,
});
export const forecastSummarySchema = o({
  forecastAvailable: z.boolean(),
  language: z.enum(['et', 'en']),
  days: z.array(forecastDaySchema),
  modelVersion: s.nullable(),
  generatedAt: t.nullable(),
  available: z.boolean(),
  warnings: z.array(s),
  ...meta,
});
export const forecastWindowSchema = o({
  date: z.iso.date(),
  from: t,
  to: t,
  hours: n.positive(),
  kwh: nn,
  avgFinalCentsKwhP50: n,
  costEurP50: nn,
  costEurP10: nn,
  costEurP90: nn,
  source: z.enum(['official', 'forecast', 'mixed']),
  confidence: forecastConfidence,
});
export const forecastBestDaysSchema = o({
  forecastAvailable: z.boolean(),
  windows: z.array(forecastWindowSchema),
  modelVersion: s.nullable(),
  generatedAt: t.nullable(),
  available: z.boolean(),
  warnings: z.array(s),
  ...meta,
});
export const forecastSettingsSchema = o({
  notifyChanges: z.boolean(),
  minChangeCentsKwh: n.min(0.1).max(100),
  minChangePercent: n.min(1).max(500),
});
export const forecastSettingsResponse = o({ settings: forecastSettingsSchema, ...meta });
export const forecastSourceSchema = o({
  id: s,
  name: s,
  configured: z.boolean(),
  available: z.boolean(),
  lastAttemptAt: t.nullable(),
  lastSuccessAt: t.nullable(),
  lastError: s.nullable(),
  attribution: s,
  licenseUrl: z.url(),
  gaps: z.array(s),
});
export const forecastAdminSchema = o({
  sources: z.array(forecastSourceSchema),
  datasets: z.array(
    o({ kind: s, area: s, rows: n.int().nonnegative(), from: t.nullable(), to: t.nullable() }),
  ),
  models: z.array(
    o({
      version: s,
      status: z.enum(['candidate', 'active', 'rejected', 'retired']),
      createdAt: t,
      trainedThrough: t.nullable(),
      reason: s.nullable(),
    }),
  ),
  runs: z.array(
    o({ id: s, kind: s, status: s, startedAt: t, finishedAt: t.nullable(), error: s.nullable() }),
  ),
  ...meta,
});
export const forecastUpdatedSchema = o({
  area: z.literal('ee'),
  modelVersion: s.nullable(),
  generatedAt: t,
  dates: z.array(z.iso.date()),
  updatedAt: t,
  stale: z.literal(false),
});
export const rawForecastSlotSchema = o({
  from: t,
  to: t,
  p10: n,
  p50: n,
  p90: n,
  confidence: forecastConfidence,
  modelVersion: s,
  engine: z.enum(['lightgbm', 'baseline']),
});
export const rawForecastSchema = o({
  slots: z.array(rawForecastSlotSchema),
  modelVersion: s,
  generatedAt: t,
  warnings: z.array(s),
});
export type ForecastSlot = z.infer<typeof forecastSlotSchema>;
export type ForecastData = z.infer<typeof forecastSchema>;
export type ForecastMetric = z.infer<typeof forecastMetricSchema>;
export type ForecastWindow = z.infer<typeof forecastWindowSchema>;
export type ForecastSummary = z.infer<typeof forecastSummarySchema>;
export type ForecastSettings = z.infer<typeof forecastSettingsSchema>;
