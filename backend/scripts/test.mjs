import 'dotenv/config';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { availableParallelism, tmpdir } from 'node:os';
import { provisionTestDatabases, runNode } from './test-postgres.mjs';
import { isolatedTestEnvironment } from './test-environment.mjs';

const args = process.argv.slice(2);
const tier = args[0]?.startsWith('--tier=') ? args.shift().slice(7) : 'core';
if (!['core', 'full', 'slow'].includes(tier)) throw new Error('Choose core, full or slow.');
const related = args[0] === 'related';
if (related) args.shift();
const core = [
  'electricity.test.ts',
  'public-release.test.ts',
  'electricity-data.test.ts',
  'wall-clock.test.ts',
  'finalisation-accounts.test.ts',
  'finalisation-languages.test.ts',
  'reset-accounts.test.ts',
  'availability-readiness.test.ts',
  'availability-pairing.test.ts',
  'phone-setup.test.ts',
  'registration-drafts.test.ts',
  'remote-display.test.ts',
  'calendar-ics.test.ts',
  'calendar-providers.test.ts',
  'household-api.test.ts',
  'v5-v7.test.ts',
  'device-feed-bounds.test.ts',
  'rss.test.ts',
  'v10-clustering.test.ts',
  'v10-categories.test.ts',
  'v10-geotags.test.ts',
  'news-ranking-revision.test.ts',
  'stream-session-cohort.test.ts',
];
const workers = Number(process.env.HOMMIK_TEST_WORKERS ?? Math.min(6, availableParallelism()));
const folder = await mkdtemp(path.join(tmpdir(), 'hommik-test-run-'));
const start = performance.now();
let databases;
let passed = false;
try {
  databases = await provisionTestDatabases(workers + Number(tier === 'full'));
  const env = {
    ...databases.env,
    DOTENV_CONFIG_PATH: path.join(folder, 'absent.env'),
    HOMMIK_TEST_TIER: tier,
    HOMMIK_TEST_WORKERS: String(workers),
    HOMMIK_TEST_DATABASES: JSON.stringify(databases.urls.slice(0, workers)),
    HOMMIK_TEST_RUN_DIR: folder,
    SESSION_SECRET: randomBytes(32).toString('hex'),
    INTEGRATIONS_KEY: randomBytes(32).toString('base64'),
    ADMIN_EMAILS: '',
    JOBS_ENABLED: 'false',
    MAP_JOBS_ENABLED: 'false',
    FORECAST_ENABLED: 'true',
    FORECAST_SERVICE_URL: 'http://127.0.0.1:1',
    FORECAST_SERVICE_TOKEN: randomBytes(32).toString('hex'),
    LOG_LEVEL: 'silent',
    HTTP_RETRIES: '0',
    HTTP_TIMEOUT_MS: '200',
    MARKET_MIN_INTERVAL_MS: '0',
    DB_POOL_SIZE: '4',
    SMTP_HOST: '',
    SMTP_FROM: '',
    VAPID_SUBJECT: '',
    VAPID_PUBLIC_KEY: '',
    VAPID_PRIVATE_KEY: '',
    FINNHUB_KEY: '',
    TWELVE_DATA_KEY: '',
    AISSTREAM_KEY: '',
    ALPHAVANTAGE_KEY: '',
  };
  const targeted = args.some((arg) => !arg.startsWith('-'));
  const selected = !targeted && tier === 'core' ? core.map((file) => 'tests/' + file) : [];
  await runNode(['--test', '--test-reporter=dot', 'scripts/test-environment.test.mjs'], env);
  await runNode(
    [
      'node_modules/vitest/vitest.mjs',
      ...(related ? ['related', '--run'] : ['run']),
      ...selected,
      ...args,
    ],
    env,
  );
  if (tier === 'full' && !targeted) {
    await runNode(
      ['scripts/e2e.mjs', '--smoke'],
      isolatedTestEnvironment({
        ...env,
        DATABASE_URL: databases.urls[workers],
        HOMMIK_E2E_PREPARED: 'true',
      }),
    );
  }
  if (tier === 'slow' && !targeted) {
    await runNode(['--import', 'tsx', 'scripts/resilience.ts', '--chaos'], env);
    await runNode(['scripts/load-devices.mjs'], env);
  }
  passed = true;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  try {
    await databases?.cleanup();
  } finally {
    if (path.dirname(folder) !== path.resolve(tmpdir()) || !path.basename(folder).startsWith('hommik-test-run-'))
      throw new Error('Invalid test run directory');
    await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}
if (passed) {
  const elapsedMs = Math.round(performance.now() - start);
  console.log(`${tier} tier finished in ${(elapsedMs / 1000).toFixed(2)} s`);
}
