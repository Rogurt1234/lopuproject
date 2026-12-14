import { setTimeout as delay } from 'node:timers/promises';
import { config } from '../../config.js';
import { cached } from '../cache.js';
import { recordUpstream } from '../monitoring.js';
import { recordSource, sourceConfigured, type SourceId } from './sources.js';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { publicFetch } from '../../lib/public-url.js';
import { observeSource } from '../quality/observe.js';
import { licensedMarketMode } from '../market-policy.js';
class RateLimit extends Error {
  constructor(public until: Date) {
    super('HTTP_429');
  }
}
export async function sourceText(
  url: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    headers?: Record<string, string>;
    maxBytes?: number;
  } = {},
) {
  const host = new URL(url).host;
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await publicFetch(url, {
        maxBytes: options.maxBytes ?? 5_000_000,
        method: options.method ?? 'GET',
        signal: AbortSignal.timeout(config.MAP_HTTP_TIMEOUT_MS),
        headers: {
          'User-Agent': 'Hommik/4.0 personal educational dashboard',
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...options.headers,
        },
        ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      });
      if (!response.ok) {
        const retry = response.headers.get('retry-after');
        await response.body?.cancel();
        if (response.status === 429)
          throw new RateLimit(
            new Date(
              Date.now() +
                (Number.isFinite(Number(retry)) && retry
                  ? Math.max(1, Number(retry)) * 1000
                  : 3600_000),
            ),
          );
        throw new Error(`HTTP_${response.status}`);
      }
      const body = await response.text();
      if (Buffer.byteLength(body) > (options.maxBytes ?? 5_000_000))
        throw new Error('RESPONSE_TOO_LARGE');
      await recordUpstream(host, true);
      return body;
    } catch (error) {
      last = error;
      if (error instanceof RateLimit || (error instanceof Error && /^HTTP_4/.test(error.message)))
        break;
      if (attempt === 0) await delay(250);
    }
  }
  await recordUpstream(host, false);
  throw last instanceof Error ? last : new Error('UPSTREAM_UNAVAILABLE');
}
export async function sourceJson(
  url: string,
  options?: Parameters<typeof sourceText>[1],
): Promise<unknown> {
  return JSON.parse(await sourceText(url, options)) as unknown;
}
export type SourceResult<T> = {
  data: T | null;
  available: boolean;
  updatedAt: string;
  stale: boolean;
};
export async function provider<T>(
  id: SourceId,
  key: string,
  ttl: number,
  parse: (value: unknown) => T,
  load: () => Promise<T>,
): Promise<SourceResult<T>> {
  for (const key of (await import('../flags/sources.js')).sourceRuleKeys(id))
    await (await import('../flags/index.js')).assertFeatureRule(key);
  if (!sourceConfigured(id)) {
    await recordSource(
      id,
      false,
      id === 'commodities' && licensedMarketMode()
        ? 'MARKET_DISPLAY_LICENSE_REQUIRED'
        : id === 'opensky' || id === 'euribor'
          ? 'LICENSE_REQUIRED'
          : 'KEY_NOT_CONFIGURED',
    );
    return { data: null, available: false, updatedAt: new Date().toISOString(), stale: false };
  }
  try {
    const result = await cached(`v4:${key}`, ttl, parse, async () => {
      try {
        const state = await db.dataSourceState.findUnique({ where: { id } });
        if (state?.nextRequestAt && +state.nextRequestAt > Date.now())
          throw new Error('SOURCE_COOLDOWN');
        const value = await observeSource(id, async () => parse(await load()));
        await recordSource(id, true);
        return value;
      } catch (error) {
        await recordSource(
          id,
          false,
          error instanceof Error && /^(HTTP_\d+|SOURCE_COOLDOWN|RATE_BUDGET)$/.test(error.message)
            ? error.message
            : 'INVALID_OR_UNAVAILABLE_RESPONSE',
        );
        if (error instanceof RateLimit)
          await databaseWrite(() =>
            db.dataSourceState.update({ where: { id }, data: { nextRequestAt: error.until } }),
          );
        throw error;
      }
    });
    return { ...result, available: !result.stale };
  } catch {
    return { data: null, available: false, updatedAt: new Date().toISOString(), stale: true };
  }
}
