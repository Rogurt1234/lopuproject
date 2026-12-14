import 'dotenv/config';
import { readEnvironment } from './env-schema.js';
const { result, warnings } = readEnvironment(process.env);
if (warnings.length)
  console.warn(
    JSON.stringify({
      level: 'warn',
      message: 'Invalid optional configuration disabled; core server can start',
      variables: [...new Set(warnings.map((warning) => warning.key))],
    }),
  );
if (!result.success)
  throw new Error(
    'Invalid environment:\n' +
      result.error.issues
        .map((issue) => '  ' + issue.path.join('.') + ': ' + issue.message)
        .join('\n'),
  );
export const config = result.data;

if (config.NODE_ENV === 'production' && new URL(config.PUBLIC_APP_URL).protocol !== 'https:')
  throw new Error('Production PUBLIC_APP_URL must use HTTPS.');
if (config.NODE_ENV === 'production' && config.SESSION_SECRET.startsWith('replace-'))
  throw new Error('Production requires a private SESSION_SECRET.');
