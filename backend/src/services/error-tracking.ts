import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { publicFetch } from '../lib/public-url.js';
let lastReport = 0;
export async function trackError(error: unknown, requestId?: string) {
  if (!config.SENTRY_DSN || Date.now() - lastReport < 1000) return;
  lastReport = Date.now();
  try {
    const dsn = new URL(config.SENTRY_DSN),
      project = dsn.pathname.split('/').filter(Boolean).pop();
    if (dsn.protocol !== 'https:' || !project) return;
    const key = dsn.username;
    dsn.username = '';
    dsn.password = '';
    dsn.pathname =
      dsn.pathname.slice(0, dsn.pathname.lastIndexOf('/') + 1) + `api/${project}/envelope/`;
    dsn.search = '';
    const eventId = randomUUID().replaceAll('-', ''),
      event = {
        event_id: eventId,
        timestamp: Date.now() / 1000,
        platform: 'node',
        level: 'error',
        environment: config.NODE_ENV,
        release: 'hommik@8.0.0',
        tags: { request_id: requestId ?? 'background' },
        exception: {
          values: [
            {
              type: error instanceof Error ? error.name : 'Error',
              value: 'Internal application error',
            },
          ],
        },
      };
    await publicFetch(dsn.href, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7,sentry_client=hommik/8.0.0,sentry_key=${key}`,
      },
      body:
        JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }) +
        '\n' +
        JSON.stringify({ type: 'event' }) +
        '\n' +
        JSON.stringify(event),
      timeoutMs: 3000,
      maxBytes: 65536,
    });
  } catch {
    /* Error reporting never replaces application handling. */
  }
}
