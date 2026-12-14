import { databaseWrite } from '../db/write.js';
import { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { logger } from '../logger.js';
import { config } from '../config.js';
import { within } from '../lib/deadline.js';
import { jobContext } from '../lib/job-context.js';
import { observeSource, qualitySourceForCache } from './quality/observe.js';

const flights = new Map<string, Promise<unknown>>();
const retryAfter = new Map<string, number>();
export async function singleFlight<T>(key: string, load: () => Promise<T>): Promise<T> {
  const existing = flights.get(key);
  if (existing) return existing as Promise<T>;
  const promise = load().finally(() => flights.delete(key));
  flights.set(key, promise);
  return promise;
}
export async function writeCache(
  key: string,
  payload: unknown,
  ttlMs: number,
  origin: 'real' | 'fixture' = 'real',
) {
  const fetchedAt = new Date();
  const data = {
    payload: JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue,
    fetchedAt,
    expiresAt: new Date(fetchedAt.getTime() + ttlMs),
    origin,
  };
  await databaseWrite(() =>
    db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data }),
  );
  return fetchedAt;
}
export async function cached<T>(
  key: string,
  ttlMs: number,
  parse: (input: unknown) => T,
  load: () => Promise<T>,
  options: { strictOrigin?: boolean } = {},
): Promise<{ data: T; updatedAt: string; stale: boolean }> {
  const background = Boolean(jobContext.getStore());
  const policy = options.strictOrigin ? 'strict:' : '';
  return singleFlight(`${background ? 'cache-job:' : 'cache-read:'}${policy}${key}`, async () => {
    const stored = await db.apiCache.findUnique({ where: { key } });
    let entry = options.strictOrigin
      ? stored?.origin === 'real'
        ? stored
        : null
      : stored?.origin === 'fixture' && config.NODE_ENV !== 'test'
        ? null
        : stored;
    if (entry) {
      try {
        parse(entry.payload);
      } catch {
        logger.warn({ key }, 'Invalid cached observation discarded');
        entry = null;
      }
    }
    if (entry && entry.expiresAt.getTime() > Date.now())
      return { data: parse(entry.payload), updatedAt: entry.fetchedAt.toISOString(), stale: false };
    const fallback = () => {
      if (entry)
        return {
          data: parse(entry.payload),
          updatedAt: entry.fetchedAt.toISOString(),
          stale: true,
        };
      throw new AppError(
        503,
        'UPSTREAM_UNAVAILABLE',
        'The data provider is unavailable. Please try again later.',
      );
    };
    if ((retryAfter.get(key) ?? 0) > Date.now()) return fallback();
    try {
      const refresh = singleFlight('cache-load:' + policy + key, async () => {
        try {
          const sourceId = qualitySourceForCache(key);
          const work = async () => parse(await load());
          const data = sourceId ? await observeSource(sourceId, work) : await work();
          const fetchedAt = await writeCache(key, data, ttlMs, 'real');
          retryAfter.delete(key);
          return { data, updatedAt: fetchedAt.toISOString(), stale: false };
        } catch (error) {
          if (retryAfter.size >= 1000) retryAfter.delete(retryAfter.keys().next().value!);
          retryAfter.set(key, Date.now() + 30000);
          logger.warn({ key, err: error }, 'Cache refresh failed');
          throw error;
        }
      });
      return await within(refresh, background ? 60000 : 2400);
    } catch (error) {
      if (error instanceof Error && error.message === 'OPERATION_TIMEOUT')
        logger.warn({ key, background }, 'Cache refresh exceeded caller wait budget');
      return fallback();
    }
  });
}
