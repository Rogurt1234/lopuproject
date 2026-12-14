import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { db } from '../src/db/client.js';
import { requestContext } from '../src/lib/request-context.js';
import { jobContext, runBackgroundJob } from '../src/lib/job-context.js';
import { cached, writeCache } from '../src/services/cache.js';
import { monitoredJob } from '../src/services/monitoring.js';

const schema = z.object({ value: z.number() });
const keys: string[] = [],
  names: string[] = [];
const identity = () => {
  const key = 'worker-cache-test:' + randomUUID();
  keys.push(key);
  names.push(key);
  return key;
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
afterEach(async () => {
  await db.apiCache.deleteMany({ where: { key: { in: keys.splice(0) } } });
  await db.jobRun.deleteMany({ where: { name: { in: names.splice(0) } } });
});
afterAll(() => db.$disconnect());

it('keeps a monitored refresh running after a reader returns its persisted stale observation', async () => {
  const key = identity(),
    load = deferred<{ value: number }>(),
    started = deferred<void>(),
    entered = deferred<void>();
  const fetchedAt = await writeCache(key, { value: 9 }, -1);
  const loader = vi.fn(() => {
    started.resolve();
    return load.promise;
  });
  const reader = cached(key, 60000, schema.parse, loader);
  await started.promise;
  const job = monitoredJob(key, async () => {
    entered.resolve();
    const result = await cached(key, 60000, schema.parse, loader);
    if (result.stale) throw new Error('Worker returned before ingestion completed');
    return result;
  });
  try {
    await entered.promise;
    expect(await reader).toEqual({
      data: { value: 9 },
      updatedAt: fetchedAt.toISOString(),
      stale: true,
    });
    expect((await db.jobRun.findFirstOrThrow({ where: { name: key } })).status).toBe('running');
    load.resolve({ value: 42 });
    expect(await job).toMatchObject({ data: { value: 42 }, stale: false });
    expect(loader).toHaveBeenCalledTimes(1);
    expect((await db.jobRun.findFirstOrThrow({ where: { name: key } })).status).toBe('success');
  } finally {
    load.resolve({ value: 42 });
    await Promise.allSettled([reader, job]);
  }
});

it('keeps the short HTTP wait when a worker started the shared refresh first', async () => {
  const key = identity(),
    load = deferred<{ value: number }>(),
    started = deferred<void>();
  await writeCache(key, { value: 9 }, -1);
  const loader = vi.fn(() => {
    started.resolve();
    return load.promise;
  });
  const job = monitoredJob(key, () => cached(key, 60000, schema.parse, loader));
  try {
    await started.promise;
    const start = performance.now();
    const reader = await cached(key, 60000, schema.parse, loader);
    expect(reader).toMatchObject({ data: { value: 9 }, stale: true });
    expect(performance.now() - start).toBeLessThan(3000);
    expect((await db.jobRun.findFirstOrThrow({ where: { name: key } })).status).toBe('running');
    load.resolve({ value: 42 });
    expect(await job).toMatchObject({ data: { value: 42 }, stale: false });
    expect(loader).toHaveBeenCalledTimes(1);
  } finally {
    load.resolve({ value: 42 });
    await Promise.allSettled([job]);
  }
});

it('lets a later worker join a slow refresh without a false failure cooldown', async () => {
  const key = identity(),
    load = deferred<{ value: number }>();
  await writeCache(key, { value: 9 }, -1);
  const loader = vi.fn(() => load.promise);
  const reader = await cached(key, 60000, schema.parse, loader);
  expect(reader.stale).toBe(true);
  const worker = runBackgroundJob(key, () => cached(key, 60000, schema.parse, loader));
  try {
    load.resolve({ value: 42 });
    expect(await worker).toMatchObject({ data: { value: 42 }, stale: false });
    expect(loader).toHaveBeenCalledTimes(1);
  } finally {
    load.resolve({ value: 42 });
    await Promise.allSettled([worker]);
  }
});

it('retains the cooldown and old timestamp when the underlying load actually fails', async () => {
  const key = identity(),
    fetchedAt = await writeCache(key, { value: 9 }, -1),
    loader = vi.fn(async () => {
      throw new Error('Provider failed');
    });
  const first = await runBackgroundJob(key, () => cached(key, 60000, schema.parse, loader));
  const second = await cached(key, 60000, schema.parse, loader);
  expect(first).toEqual({ data: { value: 9 }, updatedAt: fetchedAt.toISOString(), stale: true });
  expect(second).toEqual(first);
  expect(loader).toHaveBeenCalledTimes(1);
});

it('does not inherit a requesting client deadline or cancellation into monitored work', async () => {
  const key = identity(),
    controller = new AbortController();
  controller.abort();
  const context = { requestId: 'original-request', deadlineAt: 1, signal: controller.signal };
  await requestContext.run(context, async () => {
    await monitoredJob(key, async () => {
      expect(requestContext.getStore()).toBeUndefined();
      expect(jobContext.getStore()).toEqual({ name: key });
    });
    expect(requestContext.getStore()).toBe(context);
    expect(jobContext.getStore()).toBeUndefined();
  });
});
