import { expect, it } from 'vitest';
import { readEnvironment } from '../src/env-schema.js';
const required = { SESSION_SECRET: 'test-secret-with-more-than-32-characters' };
it('lists required invalid settings without exposing their values', () => {
  const result = readEnvironment({ PORT: 'invalid' });
  expect(result.result.success).toBe(false);
  if (!result.result.success)
    expect(result.result.error.issues.map((issue) => issue.path[0]).sort()).toEqual([
      'PORT',
      'SESSION_SECRET',
    ]);
});
it('disables optional forecast and SMTP settings instead of blocking startup', () => {
  const parsed = readEnvironment({
    ...required,
    FORECAST_SERVICE_URL: 'broken-url',
    SMTP_PORT: 'invalid',
    SMTP_HOST: 'mail.example.com',
    SMTP_FROM: 'test@example.com',
  });
  expect(parsed.result.success).toBe(true);
  if (parsed.result.success) {
    expect(parsed.result.data.FORECAST_ENABLED).toBe(false);
    expect(parsed.result.data.SMTP_HOST).toBe('');
  }
  expect(parsed.warnings.map((row) => row.key).sort()).toEqual([
    'FORECAST_SERVICE_URL',
    'SMTP_PORT',
  ]);
});
it('caps all configured HTTP deadlines at eight seconds', () => {
  const parsed = readEnvironment({
    ...required,
    HTTP_TIMEOUT_MS: '60000',
    FORECAST_HTTP_TIMEOUT_MS: '120000',
    MAP_HTTP_TIMEOUT_MS: '30000',
  });
  expect(parsed.result.success).toBe(true);
  if (parsed.result.success)
    expect([
      parsed.result.data.HTTP_TIMEOUT_MS,
      parsed.result.data.MAP_HTTP_TIMEOUT_MS,
      parsed.result.data.FORECAST_HTTP_TIMEOUT_MS,
    ]).toEqual([8000, 8000, 8000]);
});
