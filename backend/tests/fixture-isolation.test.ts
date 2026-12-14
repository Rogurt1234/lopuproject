import { afterEach, expect, it, vi } from 'vitest';
import { config } from '../src/config.js';
import { db } from '../src/db/client.js';
import { assertDatabaseMode } from '../src/services/runtime.js';
import { loadFixtures } from './mocks/fixtures.js';
const previous = {
  NODE_ENV: config.NODE_ENV,
  DATABASE_URL: config.DATABASE_URL,
};
afterEach(() => {
  Object.assign(config, previous);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it('refuses fixture setup outside the test environment before its first write', async () => {
  config.NODE_ENV = 'development';
  const write = vi.spyOn(db.apiCache, 'upsert');
  await expect(loadFixtures()).rejects.toThrow('TEST_DATABASE_NOT_ISOLATED');
  expect(write).not.toHaveBeenCalled();
});
it('binds fixture permission to the configured connection', async () => {
  config.DATABASE_URL = previous.DATABASE_URL.replace(/\/hommik_test[^?]*/, '/hommik');
  const write = vi.spyOn(db.apiCache, 'upsert');
  await expect(loadFixtures()).rejects.toThrow('TEST_DATABASE_NOT_ISOLATED');
  expect(write).not.toHaveBeenCalled();
});
it('refuses a connection change after the test marker was issued', async () => {
  config.DATABASE_URL = 'file:./unapproved.db';
  const write = vi.spyOn(db.apiCache, 'upsert');
  await expect(loadFixtures()).rejects.toThrow('TEST_DATABASE_NOT_ISOLATED');
  expect(write).not.toHaveBeenCalled();
});
it('refuses a database with legacy fixture provenance at server startup', async () => {
  vi.spyOn(db.apiCache, 'findUnique').mockResolvedValueOnce({
    key: 'system:fixtures',
    origin: 'fixture',
    payload: {},
    fetchedAt: new Date(),
    expiresAt: new Date(),
  });
  await expect(assertDatabaseMode()).rejects.toThrow('Refusing fixture-backed data');
});
