import { dailyDefinitions } from './definitions.js';
import type { SourceResult } from '../maps/provider.js';
export function dailyMeta(
  id: (typeof dailyDefinitions)[number][0],
  sourceUrl: string,
  result: SourceResult<unknown>,
  reason: string | null = null,
) {
  const definition = dailyDefinitions.find((row) => row[0] === id)!;
  return {
    source: definition[1],
    sourceUrl,
    attribution: definition[2],
    available: result.available,
    updatedAt: result.updatedAt,
    stale: result.stale,
    reason:
      reason ??
      (!result.data ? 'UPSTREAM_UNAVAILABLE' : result.stale ? 'CACHED_UPSTREAM_FAILED' : null),
  };
}
