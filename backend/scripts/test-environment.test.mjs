import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertTestDatabase,
  isolatedTestEnvironment,
} from './test-environment.mjs';
const base = { NODE_ENV: 'test', DATABASE_URL: 'postgresql://test@localhost/hommik_test' };
test('only an explicitly marked target is accepted', () => {
  assert.throws(() => assertTestDatabase(base), /TEST_DATABASE_NOT_ISOLATED/);
  assert.doesNotThrow(() => assertTestDatabase(isolatedTestEnvironment(base)));
});
test('changing the database invalidates a marker', () => {
  const marked = isolatedTestEnvironment(base);
  assert.throws(
    () => assertTestDatabase({ ...marked, DATABASE_URL: 'file:./dev.db' }),
    /TEST_DATABASE_NOT_ISOLATED/,
  );
});
test('the marker cannot be created for production', () => {
  assert.throws(() => isolatedTestEnvironment({ ...base, NODE_ENV: 'production' }));
});
test('errors never print connection strings or passwords', () => {
  const environment = {
    ...base,
    DATABASE_URL: 'postgresql://user:private-password@example.invalid/production',
  };
  assert.throws(
    () => assertTestDatabase(environment),
    (error) =>
      !String(error).includes('private-password') && !String(error).includes('example.invalid'),
  );
});
test('fixture loading refuses an ordinary local database', () => {
  assert.throws(() => assertTestDatabase({ ...base, DATABASE_URL: 'postgresql://test@localhost/hommik' }));
});
