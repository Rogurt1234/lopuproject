/**
 * The wall's image cache (`public/display-sw.js`): a service worker for /ekraan only that keeps scene images on the
 * device, at most the feed's `cacheBudgetMb`, least recently used first out.
 */
export function startImageCache(): void {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/display-sw.js', { scope: '/ekraan' }).catch(() => undefined);
}

/** The feed's budget for the device cache; the worker evicts down to it. */
export function setImageCacheBudget(megabytes: number | undefined): void {
  if (!megabytes || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage({ type: 'budget', mb: megabytes })).catch(() => undefined);
}
