import { createHash, timingSafeEqual } from 'node:crypto';
const token = (url) => createHash('sha256').update(url).digest('hex');
export const localPostgres = 'postgresql://hommik:hommik-local@127.0.0.1:5432/hommik';
export function postgresUrl(value) {
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol))
    throw new Error('A PostgreSQL URL is required.');
  return url;
}
export function isolatedTestEnvironment(environment) {
  if (environment.NODE_ENV !== 'test' || !isTestUrl(environment.DATABASE_URL))
    throw new Error('An explicit isolated test database and NODE_ENV=test are required.');
  return { ...environment, TEST_DATABASE_ISOLATED: token(environment.DATABASE_URL) };
}
function isTestUrl(value) {
  try {
    return /^\/(?:hommik_test(?:_[0-9a-f]{12}(?:_\d+)?)?|hommik_e2e_[0-9a-f]{12})$/.test(
      postgresUrl(value).pathname,
    );
  } catch {
    return false;
  }
}
export function assertTestDatabase(environment) {
  const supplied = environment.TEST_DATABASE_ISOLATED;
  if (
    environment.NODE_ENV !== 'test' ||
    !isTestUrl(environment.DATABASE_URL) ||
    !supplied ||
    !/^[a-f0-9]{64}$/.test(supplied) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(token(environment.DATABASE_URL)))
  )
    throw new Error(
      'TEST_DATABASE_NOT_ISOLATED: use npm test, or the documented isolated PostgreSQL harness. Direct Vitest execution is refused.',
    );
}
