import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { isolatedTestEnvironment } from './test-environment.mjs';
if (process.env.NODE_ENV === 'production')
  throw new Error('Configured tests refuse production mode.');
let url;
try {
  url = new URL(process.env.DATABASE_URL ?? 'invalid:');
} catch {
  throw new Error('Configured tests require a valid isolated PostgreSQL URL.');
}
if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.pathname !== '/hommik_test')
  throw new Error(
    'Configured tests require a dedicated PostgreSQL database whose name ends in _test.',
  );
const root = process.cwd(),
  folder = await mkdtemp(path.join(root, '.test-configured-'));
if (!path.resolve(folder).startsWith(path.join(root, '.test-configured-')))
  throw new Error('Invalid isolated test directory.');
const env = isolatedTestEnvironment({
  ...process.env,
  NODE_ENV: 'test',
  JOBS_ENABLED: 'false',
  MEDIA_DIR: path.join(folder, 'media'),
  NARRATION_DIR: path.join(folder, 'narration'),
});
let code = 1;
try {
  const result = spawnSync(
    process.execPath,
    ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)],
    { env, stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  code = result.status ?? 1;
} finally {
  await rm(folder, { recursive: true, force: true });
}
process.exit(code);
