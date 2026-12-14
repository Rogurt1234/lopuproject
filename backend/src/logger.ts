import pino from 'pino';
import { config } from './config.js';
import { requestContext } from './lib/request-context.js';
export function safeError(value: unknown) {
  const code = value && typeof value === 'object' && 'code' in value ? String(value.code) : '';
  return {
    type: value instanceof Error ? value.constructor.name : 'Error',
    code: /^[A-Z][A-Z0-9_]{0,63}$/.test(code) ? code : undefined,
    frames:
      value instanceof Error
        ? value.stack
            ?.split('\n')
            .filter((line) => /^\s+at\s/.test(line))
            .slice(0, 30)
            .map((line) => line.slice(0, 500))
            .join('\n')
        : undefined,
  };
}
export const logger = pino({
  level: config.LOG_LEVEL,
  mixin: () => ({ requestId: requestContext.getStore()?.requestId }),
  serializers: {
    err: safeError,
  },
  redact: [
    'password',
    'passwordHash',
    'token',
    'cookie',
    'headers.cookie',
    'headers.authorization',
    'headers["x-hommik-draft-token"]',
    '*.password',
    '*.passwordHash',
    '*.token',
    '*.accessToken',
    '*.refreshToken',
    '*.deviceToken',
    '*.draftToken',
    '*.clientSecret',
    '*.authorization',
    '*.cookie',
  ],
});
