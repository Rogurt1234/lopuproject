import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { httpErrors, isServerErrorCode } from '../src/error-codes.generated.js';
import { HommikApiError } from '../src/client.js';
import { queryRetry } from '../src/policies.js';
it('matches the complete published catalogue without manual error DTOs', async () => {
  const document = JSON.parse(
    await readFile(new URL('../../../backend/openapi.json', import.meta.url), 'utf8'),
  ) as { 'x-hommik-errors': unknown };
  expect(httpErrors).toEqual(document['x-hommik-errors']);
  expect(isServerErrorCode('SESSION_EXPIRED')).toBe(false);
  expect(isServerErrorCode('MARKET_KEY_REQUIRED')).toBe(true);
  expect(isServerErrorCode('USD')).toBe(false);
  expect(isServerErrorCode('__proto__')).toBe(false);
});
it('exposes recovery hints and avoids retrying missing credentials or rights', () => {
  for (const code of [
    'MARKET_KEY_REQUIRED',
    'MARKET_DISPLAY_LICENSE_REQUIRED',
    'MARKET_SYMBOL_NOT_LICENSED',
  ]) {
    const error = new HommikApiError(code, 'Not configured.', 503);
    expect(error.info?.recovery).toBe('configure');
    expect(queryRetry(0, error)).toBe(false);
  }
  expect(queryRetry(0, new HommikApiError('UPSTREAM_UNAVAILABLE', 'Unavailable.', 503))).toBe(true);
  expect(queryRetry(0, new HommikApiError('NETWORK_ERROR', 'Network failure.'))).toBe(true);
  expect(new HommikApiError('NETWORK_ERROR', 'Network failure.').info).toBeUndefined();
});
