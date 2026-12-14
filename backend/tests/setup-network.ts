import { beforeEach, afterEach, vi } from 'vitest';
import path from 'node:path';
import { assertTestDatabase, isolatedTestEnvironment } from '../scripts/test-environment.mjs';

const urls: string[] = JSON.parse(process.env.HOMMIK_TEST_DATABASES ?? '[]');
const slot = Number(process.env.VITEST_POOL_ID ?? 1) - 1;
if (urls.length) {
  const url = urls[slot];
  if (!url || !process.env.HOMMIK_TEST_RUN_DIR)
    throw new Error('Missing isolated PostgreSQL worker');
  const directory = path.join(process.env.HOMMIK_TEST_RUN_DIR, String(slot));
  Object.assign(
    process.env,
    isolatedTestEnvironment({
      ...process.env,
      DATABASE_URL: url,
      MEDIA_DIR: path.join(directory, 'media'),
      NARRATION_DIR: path.join(directory, 'narration'),
    }),
  );
}
assertTestDatabase(process.env);
if (urls.length) {
  const { PrismaClient } = await import('@prisma/client');
  const client = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
  try {
    // Keep Prisma's migration ledger. Each pool slot owns its database for the entire run.
    await client.$executeRaw`DO $$ DECLARE targets text; BEGIN
      SELECT string_agg(format('%I.%I', schemaname, tablename), ', ') INTO targets
      FROM pg_tables WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations';
      IF targets IS NOT NULL THEN EXECUTE 'TRUNCATE ' || targets || ' RESTART IDENTITY CASCADE'; END IF;
    END $$`;
  } finally {
    await client.$disconnect();
  }
}
const { flushActivity } = await import('../src/services/activity-sketch.js');
const { clearCircuitState } = await import('../src/lib/circuit.js');
const fetchLocal = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (
    process.env.LIVE_UPSTREAM_TESTS !== 'true' &&
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  )
    return Promise.reject(new Error('External HTTP requires a test stub'));
  return fetchLocal(input, init);
};
vi.mock('undici', async (importOriginal) => ({
  ...(await importOriginal<typeof import('undici')>()),
  fetch: (...args: Parameters<typeof fetch>) => globalThis.fetch(...args),
}));
vi.mock('node:dns/promises', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:dns/promises')>()),
  lookup: vi.fn(async () => [{ address: '8.8.8.8', family: 4 }]),
}));
beforeEach(() => clearCircuitState());
// Drain the same durable aggregate batch before a file disconnects its isolated client.
afterEach(async () => {
  await flushActivity();
});
