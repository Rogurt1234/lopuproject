import type { z } from 'zod';
import { rawForecastSlotSchema, type ForecastSlot } from '../../api/forecast-types.js';
type Raw = z.infer<typeof rawForecastSlotSchema>;
export type SpotEstimate = Omit<ForecastSlot, 'finalCentsKwhP50'> & {
  engine: 'lightgbm' | 'baseline' | null;
};
export function mergeOfficialPrices(
  forecasts: Raw[],
  official: { from: string; to: string; price: number }[],
  from: Date,
  to: Date,
): SpotEstimate[] {
  const rows: SpotEstimate[] = official
    .filter((slot) => Date.parse(slot.from) >= +from && Date.parse(slot.to) <= +to)
    .map((slot) => ({
      from: slot.from,
      to: slot.to,
      p10: slot.price,
      p50: slot.price,
      p90: slot.price,
      confidence: 'high',
      source: 'official',
      modelVersion: null,
      engine: null,
    }));
  for (const slot of forecasts) {
    const start = Date.parse(slot.from),
      end = Date.parse(slot.to);
    if (
      start < +from ||
      end > +to ||
      end - start !== 3600000 ||
      ![slot.p10, slot.p50, slot.p90].every(Number.isFinite) ||
      slot.p10 > slot.p50 ||
      slot.p50 > slot.p90
    )
      continue;
    const overlaps = official.filter(
        (row) => Date.parse(row.from) < end && Date.parse(row.to) > start,
      ),
      step = overlaps.length ? 900000 : 3600000;
    for (let at = start; at < end; at += step) {
      if (overlaps.some((row) => Date.parse(row.from) <= at && Date.parse(row.to) >= at + step))
        continue;
      rows.push({
        ...slot,
        from: new Date(at).toISOString(),
        to: new Date(at + step).toISOString(),
        source: 'forecast',
      });
    }
  }
  const sorted = rows.sort((a, b) => a.from.localeCompare(b.from));
  if (sorted.some((row, i) => i > 0 && Date.parse(sorted[i - 1]!.to) > Date.parse(row.from)))
    throw new Error('OVERLAPPING_FORECAST_OR_OFFICIAL_PRICES');
  return sorted;
}
export function completeRange(rows: { from: string; to: string }[], from: Date, to: Date) {
  return (
    rows.length > 0 &&
    Date.parse(rows[0]!.from) === +from &&
    Date.parse(rows.at(-1)!.to) === +to &&
    rows.every(
      (row, index) =>
        Date.parse(row.to) > Date.parse(row.from) &&
        (index === 0 || rows[index - 1]!.to === row.from),
    )
  );
}
export function forecastBasis(rows: { source: 'official' | 'forecast' }[]) {
  return rows.every((row) => row.source === 'official')
    ? ('official' as const)
    : rows.every((row) => row.source === 'forecast')
      ? ('forecast' as const)
      : ('mixed' as const);
}
export function lowestConfidence(rows: { confidence: 'high' | 'medium' | 'low' }[]) {
  return rows.some((row) => row.confidence === 'low')
    ? ('low' as const)
    : rows.some((row) => row.confidence === 'medium')
      ? ('medium' as const)
      : ('high' as const);
}
