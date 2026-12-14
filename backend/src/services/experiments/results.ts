import { DateTime } from 'luxon';
import { db } from '../../db/client.js';
import { experimentResults, experimentRangeQuery } from '../../api/experiment-types.js';
import { AppError } from '../../lib/errors.js';
import { cached } from '../cache.js';
import { metadata } from '../admin/common.js';
import { findExperiment } from './manage.js';
import { experimentDto, experimentNotice, wilsonMetric } from './policy.js';
export function experimentRange(value: unknown, now = new Date()) {
  const query = experimentRangeQuery.parse(value),
    today = DateTime.fromJSDate(now, { zone: 'UTC' }).startOf('day'),
    to = query.to ? DateTime.fromISO(query.to, { zone: 'UTC' }) : today,
    from = query.from ? DateTime.fromISO(query.from, { zone: 'UTC' }) : to.minus({ days: 27 });
  if (
    !to.isValid ||
    !from.isValid ||
    from > to ||
    to > today ||
    to.diff(from, 'days').days >= 31 ||
    from < today.minus({ months: 13 })
  )
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Experiment results require an ordered range of at most31days within13months.',
    );
  return { from: from.toISODate()!, to: to.toISODate()! };
}
export async function getExperimentResults(id: string, value: unknown) {
  const row = await findExperiment(id),
    range = experimentRange(value),
    key =
      'experiments:results:' +
      row.origin +
      ':' +
      id +
      ':' +
      row.revision +
      ':' +
      range.from +
      ':' +
      range.to;
  const result = await cached(key, 30000, experimentResults.parse, async () => {
    const rows = await db.experimentCounter.findMany({
        where: { origin: row.origin, experimentId: id, day: { gte: range.from, lte: range.to } },
        orderBy: [{ day: 'asc' }, { variantId: 'asc' }],
      }),
      variants = (day?: string) =>
        (['a', 'b'] as const).map((variantId) => {
          const selected = rows.filter((v) => v.variantId === variantId && (!day || v.day === day));
          return wilsonMetric(
            variantId,
            Number(selected.reduce((n, v) => n + v.exposures, 0n)),
            Number(selected.reduce((n, v) => n + v.conversions, 0n)),
          );
        });
    return {
      experiment: experimentDto(row),
      ...range,
      timezone: 'UTC' as const,
      unit: 'subject_day' as const,
      variants: variants(),
      days: [...new Set(rows.map((v) => v.day))].map((day) => ({ day, variants: variants(day) })),
      confidenceMethod: 'wilson_95_descriptive' as const,
      notice: experimentNotice,
      ...metadata(),
    };
  });
  return {
    ...result.data,
    experiment: experimentDto(row),
    updatedAt: result.updatedAt,
    stale: result.stale,
  };
}
