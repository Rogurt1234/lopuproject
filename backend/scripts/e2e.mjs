import 'dotenv/config';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { isolatedTestEnvironment } from './test-environment.mjs';
import { provisionTestDatabases } from './test-postgres.mjs';
import { once } from 'node:events';
const root = process.cwd(),
  folder = await mkdtemp(path.join(root, '.test-e2e-'));
const smoke = process.argv[2] === '--smoke';
const arguments_ = process.argv.slice(smoke ? 3 : 2);
const database =
  process.env.HOMMIK_E2E_PREPARED === 'true'
    ? undefined
    : await provisionTestDatabases(1, { e2e: true });
const env = isolatedTestEnvironment({
  ...process.env,
  DATABASE_URL: database?.urls[0] ?? process.env.DATABASE_URL,
  HOMMIK_E2E_DIR: folder,
  HOMMIK_E2E_SMOKE: String(smoke),
  MEDIA_DIR: path.join(folder, 'media'),
  NARRATION_DIR: path.join(folder, 'narration'),
  SESSION_SECRET: 'isolated-browser-e2e-secret-over-32-characters',
  NODE_ENV: 'test',
  INTEGRATIONS_KEY: randomBytes(32).toString('base64'),
  JOBS_ENABLED: 'false',
  MAP_JOBS_ENABLED: 'false',
  VITE_ORIGIN: 'http://127.0.0.1:4180',
  PUBLIC_APP_URL: 'http://127.0.0.1:4180',
  E2E: 'true',
  HTTP_TIMEOUT_MS: '200',
  HTTP_RETRIES: '0',
  MARKET_MIN_INTERVAL_MS: '0',
  WRITE_RATE_LIMIT: '1000',
  LOG_LEVEL: 'warn',
});
const run = (args) => {
  const r = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (r.status !== 0) throw new Error('E2E command failed ' + args[0]);
};
let server,
  code = 0;
try {
  server = spawn(
    process.execPath,
    ['--import', 'tsx', 'tests/e2e/server.ts'],
    {
      env,
      stdio: 'inherit',
      windowsHide: true,
    },
  );
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch('http://127.0.0.1:8790/health');
      if (r.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
    if (i === 119) throw new Error('E2E server did not start');
  }
  run([
    'node_modules/@playwright/test/cli.js',
    'test',
    smoke ? 'smoke.spec.ts' : 'product.spec.ts',
    ...arguments_,
  ]);
} catch (error) {
  console.error(error.message);
  code = 1;
} finally {
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  }
  await database?.cleanup();
  if (!path.resolve(folder).startsWith(path.join(root, '.test-e2e-')))
    throw new Error('Unsafe E2E cleanup path');
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exitCode = code;
