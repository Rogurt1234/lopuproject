import { HommikApiError } from './client.js';
const minute = 60_000;
export function queryPolicy(path: string) {
  if (/\/screen$/.test(path)) return { staleTime: 15000, refetchInterval: 30000 };
  if (/\/transport\/(?:vehicles|departures)$/.test(path))
    return { staleTime: 5000, refetchInterval: 10000 };
  if (/\/img\/info$/.test(path)) return { staleTime: 0, refetchInterval: false as const };
  if (/\/(?:me|devices\/[^/]+)\/images$/.test(path))
    return { staleTime: 30000, refetchInterval: minute };
  if (/\/settings\/schema$/.test(path))
    return { staleTime: 5 * minute, refetchInterval: false as const };
  if (
    /\/admin\/(jobs|status|job-requests|client-errors)|\/devices\/.+\/(status|actions)/.test(path)
  )
    return { staleTime: 5000, refetchInterval: 10000 };
  if (/\/news|\/events|\/notifications|\/me\/activity/.test(path))
    return { staleTime: minute, refetchInterval: minute };
  if (/\/electricity|\/markets|\/layers|\/baltic|\/capabilities/.test(path))
    return { staleTime: minute, refetchInterval: minute };
  if (/\/weather/.test(path)) return { staleTime: 15 * minute, refetchInterval: 5 * minute };
  if (/\/currency|\/signals/.test(path))
    return { staleTime: 6 * 60 * minute, refetchInterval: 60 * minute };
  if (/\/cities|\/catalog|\/reference|\/presets|\/tariffs|\/i18n|openapi\.json/.test(path))
    return { staleTime: 24 * 60 * minute, refetchInterval: false as const };
  return { staleTime: 30000, refetchInterval: false as const };
}
export function queryRetry(attempt: number, error: HommikApiError) {
  return (
    attempt < 2 &&
    (!error.info || error.info.recovery === 'wait') &&
    ![
      'CONTEXT_CHANGED',
      'REQUEST_ABORTED',
      'INVALID_RESPONSE',
      'FEATURE_DISABLED',
      'NOT_CONFIGURED',
      'FLAGS_UNAVAILABLE',
    ].includes(error.code) &&
    (error.status === 0 ||
      error.status === 429 ||
      error.status === 502 ||
      error.status === 503 ||
      error.status === 504) &&
    (error.retryAfter ?? 0) <= 60
  );
}
export const queryRetryDelay = (attempt: number, error: HommikApiError) =>
  Math.max(Math.min(1000 * 2 ** attempt, 30000), (error.retryAfter ?? 0) * 1000);
