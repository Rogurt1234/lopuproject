import { DateTime } from 'luxon';
import { analyticsBatchSchema } from '../../api/analytics-types.js';
import type { z } from 'zod';
import type { sceneTypeSchema } from '../../api/device-types.js';
import { AppError } from '../../lib/errors.js';
export const analyticsPolicy = {
  timezone: 'Europe/Tallinn',
  retentionMonths: 13,
  ledgerHours: 48,
  maxAgeHours: 48,
  futureMinutes: 5,
  maxRangeDays: 400,
} as const;
export const analyticsNotice = {
  et: 'Soovi korral loendame ainult päevaseid kasutuskordi. Isiku- ja seadmeprofiile ei koostata.',
  en: 'If you opt in, only daily usage totals are stored. No personal or device profiles are created.',
};
export const analyticsOrigin = () => 'real';
const sceneFeature: Record<z.infer<typeof sceneTypeSchema>, string> = {
  news: 'news',
  weather: 'weather',
  electricity: 'electricity',
  'electricity-week': 'electricity',
  markets: 'markets',
  'world-event': 'events',
  baltic: 'baltic',
  transport: 'transport',
  calendar: 'calendar',
  digest: 'digest',
  signals: 'signals',
};
export type AnalyticsBucket = {
  day: string;
  kind: string;
  feature: string;
  scene: string;
  count: number;
};
export function normalizeAnalytics(value: unknown, now = new Date()) {
  const input = analyticsBatchSchema.parse(value),
    groups = new Map<string, AnalyticsBucket>();
  for (const event of input.events) {
    const time = Date.parse(event.occurredAt);
    if (
      !Number.isFinite(time) ||
      time < +now - analyticsPolicy.maxAgeHours * 3600000 ||
      time > +now + analyticsPolicy.futureMinutes * 60000
    )
      throw new AppError(400, 'ANALYTICS_TIME_INVALID', 'Analytics observations must be recent.');
    if (event.scene !== null && sceneFeature[event.scene] !== event.feature)
      throw new AppError(400, 'ANALYTICS_SCENE_INVALID', 'The scene and feature do not match.');
    const bucket = {
        day: DateTime.fromMillis(time, { zone: analyticsPolicy.timezone }).toISODate()!,
        kind: event.kind,
        feature: event.feature,
        scene: event.scene ?? '',
        count: event.count,
      },
      key = JSON.stringify([bucket.day, bucket.kind, bucket.feature, bucket.scene]);
    const previous = groups.get(key);
    if (previous) previous.count += bucket.count;
    else groups.set(key, bucket);
  }
  const buckets = [...groups]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, bucket]) => bucket);
  return {
    batchId: input.batchId,
    buckets,
    units: buckets.reduce((sum, bucket) => sum + bucket.count, 0),
  };
}
export const emptyAnalyticsTotals = () => ({
  sceneViews: 0,
  taps: 0,
  skips: 0,
  qrScans: 0,
  featureUses: 0,
});
export type AnalyticsTotals = ReturnType<typeof emptyAnalyticsTotals>;
export const totalField: Record<string, keyof AnalyticsTotals> = {
  'scene.view': 'sceneViews',
  tap: 'taps',
  'scene.skip': 'skips',
  'qr.scan': 'qrScans',
  'feature.use': 'featureUses',
};
export function numericCount(value: bigint | null) {
  if (value !== null && (value > BigInt(Number.MAX_SAFE_INTEGER) || value < 0n))
    throw new AppError(
      503,
      'ANALYTICS_CAPACITY_BOUND',
      'The aggregate exceeds the response capacity.',
    );
  return Number(value ?? 0n);
}
