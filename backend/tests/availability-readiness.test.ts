import { afterEach, expect, it, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { checkDatabaseReadiness, databaseReadiness } from '../src/services/database-readiness.js';
import { healthStatus } from '../src/services/health.js';
afterEach(() => vi.restoreAllMocks());
it('rejects missing migrations instead of treating SELECT 1 as readiness', async () => {
  vi.spyOn(db, '$queryRaw').mockResolvedValueOnce([1]).mockResolvedValueOnce([]);
  expect(await checkDatabaseReadiness()).toBe(false);
  expect(databaseReadiness.reason).toBe('MIGRATIONS_PENDING');
});
it('recognizes database loss and recovers after the dependency returns', async () => {
  const failure = vi.spyOn(db, '$queryRaw').mockRejectedValueOnce(new Error('offline'));
  expect(await checkDatabaseReadiness()).toBe(false);
  expect(databaseReadiness.reason).toBe('DATABASE_UNAVAILABLE');
  failure.mockRestore();
  expect(await checkDatabaseReadiness()).toBe(true);
  expect(databaseReadiness.reason).toBe('ok');
});
it('a failed source-health read does not misreport a healthy database', async () => {
  vi.spyOn(db.dataSourceState, 'findMany').mockRejectedValue(
    new Error('one source monitor failed'),
  );
  const result = await healthStatus();
  expect(result.database).toBe('ok');
  expect(result.jobs.length).toBeGreaterThan(0);
  expect(result.integrations.length).toBeGreaterThan(0);
});
