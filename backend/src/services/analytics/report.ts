import { DateTime } from 'luxon';
import { db } from '../../db/client.js';
import { analyticsQuerySchema, analyticsTrendsSchema } from '../../api/analytics-types.js';
import {
  analyticsOrigin,
  analyticsPolicy,
  emptyAnalyticsTotals,
  numericCount,
  totalField,
} from './policy.js';
import { AppError } from '../../lib/errors.js';
import { cached } from '../cache.js';
import { metadata } from '../admin/common.js';

export function analyticsRange(from?: string, to?: string, now = new Date()) {
  const today = DateTime.fromJSDate(now, { zone: analyticsPolicy.timezone }).startOf('day'),
    end = to ? DateTime.fromISO(to, { zone: analyticsPolicy.timezone }) : today,
    start = from
      ? DateTime.fromISO(from, { zone: analyticsPolicy.timezone })
      : end.minus({ days: 29 });
  if (
    !start.isValid ||
    !end.isValid ||
    start > end ||
    end > today ||
    end.diff(start, 'days').days >= analyticsPolicy.maxRangeDays
  )
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Analytics dates must be ordered, recent and span at most400days.',
    );
  return { from: start.toISODate()!, to: end.toISODate()! };
}
export async function analyticsTrends(value: unknown) {
  const query = analyticsQuerySchema.parse(value),
    range = analyticsRange(query.from, query.to),
    origin = analyticsOrigin();
  const key =
    'analytics:trends:' +
    JSON.stringify([origin, range.from, range.to, query.feature ?? null, query.event ?? null]);
  const result = await cached(key, 30000, analyticsTrendsSchema.parse, async () => {
    const cutoff = DateTime.now()
      .setZone(analyticsPolicy.timezone)
      .minus({ months: analyticsPolicy.retentionMonths })
      .toISODate()!;
    const where = {
      origin,
      day: { gte: range.from > cutoff ? range.from : cutoff, lte: range.to },
      ...(query.feature ? { feature: query.feature } : {}),
      ...(query.event ? { kind: query.event } : {}),
    };
    const { dayRows, featureRows, sceneRows } = await db.$transaction(
      async (tx) => {
        const dayRows = await tx.analyticsCounter.groupBy({
          by: ['day', 'kind'],
          where,
          _sum: { count: true },
        });
        const featureRows = await tx.analyticsCounter.groupBy({
          by: ['feature', 'kind'],
          where,
          _sum: { count: true },
        });
        const sceneRows = await tx.analyticsCounter.groupBy({
          by: ['scene', 'kind'],
          where: { ...where, scene: { not: '' } },
          _sum: { count: true },
        });
        return { dayRows, featureRows, sceneRows };
      },
      { isolationLevel: 'Serializable' },
    );
    const days = new Map<string, ReturnType<typeof emptyAnalyticsTotals>>(),
      features = new Map<string, ReturnType<typeof emptyAnalyticsTotals>>(),
      scenes = new Map<string, ReturnType<typeof emptyAnalyticsTotals>>(),
      totals = emptyAnalyticsTotals();
    for (const row of dayRows) {
      const values = days.get(row.day) ?? emptyAnalyticsTotals();
      values[totalField[row.kind]!] += numericCount(row._sum.count);
      days.set(row.day, values);
      totals[totalField[row.kind]!] += numericCount(row._sum.count);
    }
    for (const row of featureRows) {
      const values = features.get(row.feature) ?? emptyAnalyticsTotals();
      values[totalField[row.kind]!] += numericCount(row._sum.count);
      features.set(row.feature, values);
    }
    for (const row of sceneRows) {
      const values = scenes.get(row.scene) ?? emptyAnalyticsTotals();
      values[totalField[row.kind]!] += numericCount(row._sum.count);
      scenes.set(row.scene, values);
    }
    return analyticsTrendsSchema.parse({
      ...range,
      timezone: analyticsPolicy.timezone,
      storage: 'daily_aggregates',
      retentionMonths: analyticsPolicy.retentionMonths,
      days: [...days]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, values]) => ({ date, ...values })),
      features: [...features]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([feature, values]) => ({ feature, ...values })),
      scenes: [...scenes]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([scene, values]) => ({ scene, ...values })),
      totals,
      ...metadata(),
    });
  });
  return { ...result.data, updatedAt: result.updatedAt, stale: result.stale };
}
