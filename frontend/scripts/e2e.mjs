#!/usr/bin/env node
/**
 * Runs the Playwright suites against a private stack, never the owner's servers or database: a throwaway PostgreSQL
 * database, the isolated API test server and `vite preview` of a fresh build, all on free ports. Only processes started
 * here are stopped, and the database is dropped, at the end.
 *
 *   node scripts/e2e.mjs [--project smoke|visual|soak] [--no-build] [--no-size] [--keep] [-- <playwright args>]
 *
 * The bundle budgets are checked on the build first (`--no-size` skips that). `--keep` leaves the stack running and
 * prints its URLs; stop it with Ctrl+C or the printed stop file, so the database is dropped.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const backend = resolve(frontend, '..', 'backend');
const args = process.argv.slice(2);
const split = args.indexOf('--');
const own = split >= 0 ? args.slice(0, split) : args;
const passThrough = split >= 0 ? args.slice(split + 1) : [];
const project = own.includes('--project') ? own[own.indexOf('--project') + 1] : 'smoke';
const work = join(tmpdir(), 'hommik-e2e');
const distDir = join(work, 'dist');
const started = [];

function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

function start(name, command, commandArgs, options) {
  const child = spawn(command, commandArgs, { ...options, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
  let log = '';
  const keep = (chunk) => {
    log = (log + chunk).slice(-200_000);
  };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  started.push({ name, child, log: () => log });
  return child;
}

function stopAll() {
  for (const { child } of started.splice(0)) {
    if (child.exitCode !== null) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        // Already gone.
      }
    }
  }
}

async function waitFor(url, label, timeoutMs = 120_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  const owner = started.find((entry) => entry.name === label);
  throw new Error(`${label} did not become ready at ${url}\n${owner?.log() ?? ''}`);
}

let database = null;

/**
 * A throwaway PostgreSQL database through the backend's own isolation helper (`hommik_e2e_<random>` on the local
 * server, migrated, dropped at the end). The test server accepts only its isolated database.
 */
async function provisionDatabase() {
  const helpers = join(backend, 'scripts');
  const { provisionTestDatabases } = await import(pathToFileURL(join(helpers, 'test-postgres.mjs')).href);
  const here = process.cwd();
  process.chdir(backend);
  try {
    database = await provisionTestDatabases(1, { e2e: true });
  } finally {
    process.chdir(here);
  }
  return database.urls[0];
}

async function main() {
  mkdirSync(work, { recursive: true });
  const databaseUrl = await provisionDatabase();
  const { isolatedTestEnvironment } = await import(pathToFileURL(join(backend, 'scripts', 'test-environment.mjs')).href);

  const apiPort = await freePort();
  const webPort = await freePort();
  const origin = `http://localhost:${webPort}`;
  rmSync(join(work, 'media'), { recursive: true, force: true });
  start('backend', process.execPath, [join(backend, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'tests/e2e/web-api.ts'], {
    cwd: backend,
    env: isolatedTestEnvironment({
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: databaseUrl,
      HOST: '127.0.0.1',
      PORT: String(apiPort),
      JOBS_ENABLED: 'false',
      MAP_JOBS_ENABLED: 'false',
      SESSION_SECRET: randomBytes(32).toString('hex'),
      INTEGRATIONS_KEY: randomBytes(32).toString('base64'),
      VITE_ORIGIN: origin,
      PUBLIC_APP_URL: origin,
      MEDIA_DIR: join(work, 'media'),
      NARRATION_DIR: join(work, 'narration'),
      WRITE_RATE_LIMIT: '1000',
      // The whole suite is one address; its anonymous reads (previews, map ranges) would pass 300 per 15 minutes.
      API_RATE_LIMIT: '100000',
      USER_RATE_LIMIT: '100000',
      // As behind a reverse proxy: test helpers that sign up people or screens give each its own client address
      // (`X-Forwarded-For`), so the fixed 20-per-15-minutes limits on sign-up and device registration count per person.
      TRUST_PROXY_HOPS: '1',
      // Requests are logged, so a failed run's saved log shows the last ones the backend saw.
      LOG_LEVEL: 'info',
    }),
  });

  const vite = join(frontend, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!own.includes('--no-build') || !existsSync(join(distDir, 'index.html'))) {
    const build = spawnSync(process.execPath, [vite, 'build', '--outDir', distDir, '--emptyOutDir', '--logLevel', 'error'], {
      cwd: frontend,
      encoding: 'utf8',
    });
    if (build.status !== 0) throw new Error(`build failed\n${build.stdout}\n${build.stderr}`);
  }
  // Check bundle budgets on the same build used for testing.
  if (!own.includes('--no-size')) {
    const size = spawnSync(process.execPath, [join(frontend, 'scripts', 'bundle-report.mjs'), '--check', '--dist', distDir], { cwd: frontend, stdio: 'inherit' });
    if (size.status !== 0) throw new Error('bundle budget exceeded');
  }
  await waitFor(`http://127.0.0.1:${apiPort}/health/ready`, 'backend');
  start('preview', process.execPath, [vite, 'preview', '--outDir', distDir, '--port', String(webPort), '--strictPort'], {
    cwd: frontend,
    env: { ...process.env, VITE_API_PROXY_TARGET: `http://127.0.0.1:${apiPort}` },
  });
  await waitFor(`${origin}/`, 'preview');

  if (own.includes('--keep')) {
    // Stopping by creating the stop file (or Ctrl+C) lets the stack drop its database; a forced kill cannot.
    const stopFile = join(work, `stop-${process.pid}`);
    console.log(`backend http://127.0.0.1:${apiPort}  web ${origin}  (Ctrl+C or create ${stopFile} to stop)`);
    await new Promise((resolveStop) => {
      const timer = setInterval(() => {
        if (!existsSync(stopFile)) return;
        clearInterval(timer);
        rmSync(stopFile, { force: true });
        resolveStop();
      }, 1000);
    });
    return 0;
  }
  const result = spawnSync(
    process.execPath,
    [join(frontend, 'node_modules', '@playwright', 'test', 'cli.js'), 'test', '--config', 'e2e/playwright.config.ts', `--project=${project}`, ...passThrough],
    { cwd: frontend, stdio: 'inherit', env: { ...process.env, E2E_BASE_URL: origin, E2E_API_URL: `http://127.0.0.1:${apiPort}`, E2E_DIST: distDir } },
  );
  if (result.status !== 0) await saveLogs({ preview: `${origin}/api/v1/health`, backend: `http://127.0.0.1:${apiPort}/health/ready` });
  return result.status ?? 1;
}

/**
 * After a failed run: the end of each server's output and whether each still answers (through the preview's proxy
 * and directly), in files beside the build, not on the console. A stalled run shows which side stopped answering.
 */
async function saveLogs(probes) {
  const folder = join(work, `logs-${process.pid}`);
  mkdirSync(folder, { recursive: true });
  const lines = [];
  for (const [name, url] of Object.entries(probes)) {
    const startedAt = Date.now();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      lines.push(`${name}: ${response.status} in ${Date.now() - startedAt} ms`);
    } catch (error) {
      lines.push(`${name}: no answer (${error instanceof Error ? error.name : 'error'}) after ${Date.now() - startedAt} ms`);
    }
  }
  writeFileSync(join(folder, 'health.txt'), `${lines.join('\n')}\n`);
  for (const { name, log } of started) writeFileSync(join(folder, `${name}.log`), log());
  console.log(`server logs: ${folder}`);
}

async function finish(code) {
  stopAll();
  await database?.cleanup().catch((error) => console.error(`database cleanup: ${error.message}`));
  process.exit(code);
}

process.once('SIGINT', () => void finish(130));
main()
  .then(finish)
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    void finish(1);
  });
