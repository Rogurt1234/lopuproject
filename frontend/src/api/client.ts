import { createHommikClient, HommikApiError } from '@hommik/api-client';
import { clockSync } from '../clock/sync';

/**
 * The one generated API client for this browser tab. Requests go to the same-origin `/api/v1`, which the Vite
 * dev/preview server proxies to `VITE_API_PROXY_TARGET`. Set `VITE_API_ORIGIN` (e.g. `http://localhost:3001`) to call
 * the API directly; the backend's CORS/CSRF origin must then match this page's origin.
 */
const ORIGIN = (import.meta.env.VITE_API_ORIGIN || window.location.origin).replace(/\/$/, '');

/** An API address for an element that loads it itself (an image), on the same origin as the client. */
export const apiUrl = (path: string) => `${ORIGIN}/api/v1${path}`;

export const hommik = createHommikClient({
  baseUrl: ORIGIN,
  fetch: async (request) => {
    // Server-localised text follows the page language, which can change without a new client.
    request.headers.set('Accept-Language', document.documentElement.lang || 'et');
    const sentAt = Date.now();
    const response = await fetch(request);
    // Feed, screen and heartbeat replies carry the server's clock: each one is a sample for the wall clock.
    const serverMs = Number(response.headers.get('X-Server-Time-Ms'));
    if (serverMs > 0) clockSync.record(serverMs, sentAt, Date.now());
    return response;
  },
});

export { HommikApiError as ApiError };

/** Abort and account-change rejections are not failures the reader should see. */
export const isSilentError = (error: unknown): boolean =>
  error instanceof HommikApiError && (error.code === 'CONTEXT_CHANGED' || error.code === 'REQUEST_ABORTED');

/** Query retry policy for every entry: no retries for silent cancellations or client errors, two for the rest. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (isSilentError(error)) return false;
  if (error instanceof HommikApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 2;
}
