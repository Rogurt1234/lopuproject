import type { SourceQualitySample } from '@prisma/client';
import type { z } from 'zod';
import type { qualitySourceSchema, QualityCode } from '../../api/quality-types.js';
import { qualityPolicy as policy } from './policy.js';

export type QualityDescriptor = {
  id: string;
  name: string;
  kind: 'rss' | 'api' | 'map';
  available: boolean;
  paused: boolean;
  silentAfterHours: number | null;
};
const hour = 3600000;
export function sourceQuality(
  descriptor: QualityDescriptor,
  samples: readonly SourceQualitySample[],
  windowHours: number,
  now = new Date(),
): z.infer<typeof qualitySourceSchema> {
  const rows = samples.filter((row) => row.observedAt <= now),
    current = rows.filter((row) => +row.observedAt > +now - windowHours * hour),
    lastHour = rows.filter((row) => +row.observedAt > +now - hour),
    last3 = rows.filter((row) => +row.observedAt > +now - 3 * hour),
    baseline = rows.filter(
      (row) =>
        +row.observedAt <= +now - hour &&
        +row.observedAt > +now - (policy.baselineDays * 24 + 1) * hour,
    );
  const sum = (values: readonly SourceQualitySample[]) =>
      values.reduce((n, row) => n + row.itemCount, 0),
    earliest = rows.length
      ? rows.reduce((minimum, row) => Math.min(minimum, +row.observedAt), Infinity)
      : null,
    span = baseline.length
      ? Math.min(
          168,
          Math.max(
            0,
            (+now -
              hour -
              baseline.reduce((minimum, row) => Math.min(minimum, +row.observedAt), Infinity)) /
              hour,
          ),
        )
      : 0,
    baselineRate =
      span >= policy.minimumBaselineHours && baseline.length >= policy.minimumBaselineSamples
        ? sum(baseline) / span
        : null,
    knownParse = current.filter((row) => row.parseError !== null),
    knownEntries = current.filter((row) => row.inputCount !== null && row.invalidCount !== null),
    knownDup = knownEntries.filter((row) => row.duplicateCount !== null),
    inputs = knownEntries.reduce((n, row) => n + row.inputCount!, 0),
    valid = knownDup.reduce((n, row) => n + Math.max(0, row.inputCount! - row.invalidCount!), 0),
    parseRate = knownParse.length
      ? knownParse.filter((row) => row.parseError).length / knownParse.length
      : null,
    dupRate = valid
      ? Math.min(1, knownDup.reduce((n, row) => n + row.duplicateCount!, 0) / valid)
      : null,
    invalidRate = inputs
      ? Math.min(1, knownEntries.reduce((n, row) => n + row.invalidCount!, 0) / inputs)
      : null;
  const maximum = (values: Date[]) =>
      values.length
        ? new Date(values.reduce((latest, date) => Math.max(latest, +date), -Infinity))
        : null,
    success = maximum(rows.filter((row) => row.success).map((row) => row.observedAt)),
    latest = maximum(rows.flatMap((row) => (row.newestItemAt ? [row.newestItemAt] : []))),
    bad = maximum(rows.filter((row) => row.implausible).map((row) => row.observedAt));
  const issues: QualityCode[] = [];
  if (!descriptor.paused) {
    if (bad && (!success || +bad >= +success)) issues.push('implausible');
    if (knownParse.length >= 5 && parseRate !== null && parseRate >= policy.parseErrorThreshold)
      issues.push('parse-errors');
    if (valid >= 20 && dupRate !== null && dupRate >= policy.duplicateThreshold)
      issues.push('duplicates');
    if (
      baselineRate !== null &&
      sum(lastHour) >= Math.max(policy.floodMinimumItems, baselineRate * policy.floodMultiplier)
    )
      issues.push('flood');
    if (
      earliest !== null &&
      descriptor.silentAfterHours !== null &&
      +now - earliest >= descriptor.silentAfterHours * hour
    ) {
      const recent = rows.filter(
        (row) => +row.observedAt > +now - descriptor.silentAfterHours! * hour,
      );
      if (descriptor.kind === 'rss' ? sum(recent) === 0 : !recent.some((row) => row.success))
        issues.push('silent');
    }
  }
  return {
    id: descriptor.id,
    name: descriptor.name,
    kind: descriptor.kind,
    unit: descriptor.kind === 'rss' ? 'articles' : 'observations',
    available: descriptor.available && !issues.includes('implausible'),
    paused: descriptor.paused,
    state: descriptor.paused
      ? 'paused'
      : issues.includes('implausible')
        ? 'critical'
        : issues.length
          ? 'warning'
          : rows.length
            ? 'ok'
            : 'unobserved',
    issues,
    metrics: {
      itemsLastHour: sum(lastHour),
      itemsLast3Hours: sum(last3),
      baselineItemsPerHour: baselineRate,
      baselineHours: span,
      parseErrorRate: parseRate,
      duplicateRate: dupRate,
      invalidItemRate: invalidRate,
      sampleCount: current.length,
      lastSuccessAt: success?.toISOString() ?? null,
      latestItemAt: latest?.toISOString() ?? null,
      latestItemAgeSeconds: latest ? Math.max(0, (+now - +latest) / 1000) : null,
    },
  };
}
