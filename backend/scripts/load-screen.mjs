import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, mkdir, writeFile, readFile, stat, open } from 'node:fs/promises';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import os from 'node:os';
import { isolatedTestEnvironment, postgresUrl } from './test-environment.mjs';
import { provisionTestDatabases } from './test-postgres.mjs';
import { connection, pgTool } from './postgres-tools.mjs';

const root = process.cwd(),
  sourceUrl = process.env.DATABASE_URL;
const sourceDatabase = postgresUrl(sourceUrl);
if (
  !['127.0.0.1', 'localhost', '[::1]'].includes(sourceDatabase.hostname) ||
  /(?:mock|demo|test)/i.test(sourceDatabase.pathname)
)
  throw new Error('A real-cache source database is required.');
const directory = await mkdtemp(path.join(root, '.test-screen-load-'));
function ownedDirectory() {
  if (
    path.dirname(directory) !== root ||
    !path.basename(directory).startsWith('.test-screen-load-')
  )
    throw new Error('Refusing to clean an unverified load-test path.');
}
ownedDirectory();
const archive = path.join(directory, 'load.dump'),
  sessions = [],
  errors = [];
let child, childLog, database;
const reportFile =
  process.argv.find((arg) => arg.startsWith('--report='))?.slice(9) ??
  'verification/finalisation-screen-load.json';
const stats = (values) => {
  const sorted = [...values].sort((a, b) => a - b),
    pick = (p) => Math.round(sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] ?? 0);
  return {
    samples: sorted.length,
    p50Ms: pick(0.5),
    p95Ms: pick(0.95),
    p99Ms: pick(0.99),
    maxMs: pick(1),
  };
};
async function mapLimit(values, limit, work) {
  let index = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, values.length) }, async () => {
      for (;;) {
        const current = index++;
        if (current >= values.length) return;
        await work(values[current], current);
      }
    }),
  );
}
const messages = [];
let blockedProviderSockets = 0;
const blockedProviderHosts = new Set();
async function message(type, timeout = 120000) {
  const existing = messages.findIndex((row) => row.type === type);
  if (existing >= 0) return messages.splice(existing, 1)[0];
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), timeout);
  try {
    for (;;) {
      const [row] = await once(child, 'message', { signal: controller.signal });
      if (row.type === type) return row;
    }
  } finally {
    clearTimeout(timer);
  }
}
try {
  console.log('Creating consistent PostgreSQL backup for isolated load test.');
  database = await provisionTestDatabases(1, { e2e: true, migrate: false });
  await pgTool(
    'pg_dump',
    ['--format=custom', '--no-owner', '--no-acl', '--file', archive],
    connection(sourceUrl),
  );
  await pgTool(
    'pg_restore',
    [
      '--exit-on-error',
      '--single-transaction',
      '--no-owner',
      '--no-acl',
      '-d',
      new URL(database.urls[0]).pathname.slice(1),
      archive,
    ],
    connection(database.urls[0]),
  );
  const cloneBytes = (await stat(archive)).size;
  const environment = { ...process.env };
  for (const key of Object.keys(environment))
    if (/(?:KEY|TOKEN|SECRET|PASS|SMTP_|VAPID_|OPENSKY_|CALENDAR_)/.test(key))
      delete environment[key];
  const env = isolatedTestEnvironment({
    ...environment,
    DATABASE_URL: database.urls[0],
    SESSION_SECRET: randomBytes(48).toString('hex'),
    NODE_ENV: 'test',
    JOBS_ENABLED: 'false',
    MAP_JOBS_ENABLED: 'false',
    FINNHUB_WS_ENABLED: 'false',
    LOG_LEVEL: 'silent',
    API_RATE_LIMIT: '100000',
    USER_RATE_LIMIT: '100000',
    STREAM_MAX_CLIENTS: '2000',
    HTTP_RETRIES: '0',
    HTTP_TIMEOUT_MS: '200',
    MEDIA_DIR: path.join(directory, 'media'),
    NARRATION_DIR: path.join(directory, 'narration'),
  });
  childLog = await open(path.join(directory, 'worker.log'), 'w');
  child = fork(path.join(root, 'scripts/load-screen-worker.ts'), [], {
    execArgv: [
      '--import',
      new URL('../tests/offline-preload.mjs', import.meta.url).href,
      '--import',
      'tsx',
    ],
    env,
    windowsHide: true,
    stdio: ['ignore', childLog.fd, childLog.fd, 'ipc'],
  });
  child.on('message', (row) => {
    if (row.type === 'blocked-upstream') {
      blockedProviderSockets++;
      blockedProviderHosts.add(row.host);
    } else messages.push(row);
  });
  const { base, tokens } = await message('ready');
  const request = async (token, validate = false) => {
    const started = performance.now();
    try {
      const response = await fetch(base + '/api/v1/screen?layout=desktop', {
        headers: { Cookie: 'hommik_session=' + token, 'Accept-Encoding': 'br' },
        signal: AbortSignal.timeout(20000),
      });
      const bytes = await response.arrayBuffer(),
        elapsed = performance.now() - started;
      if (response.status !== 200) throw new Error('HTTP ' + response.status);
      const body = validate ? JSON.parse(new TextDecoder().decode(bytes)) : undefined;
      return {
        elapsed,
        hit: response.headers.get('x-hommik-cache') === 'HIT',
        body,
        bytes: bytes.byteLength,
      };
    } catch (error) {
      errors.push(String(error));
      return null;
    }
  };
  console.log('Warming 500 distinct authenticated screen snapshots.');
  const warmStarted = performance.now();
  await mapLimit(tokens, 10, (token) => request(token));
  let ready = new Set(),
    populatedCounts = [];
  while (ready.size < 500 && performance.now() - warmStarted < 240000) {
    populatedCounts = [];
    await mapLimit(tokens, 10, async (token, index) => {
      const row = await request(token, true),
        sections = row?.body?.sections;
      const populated = sections
        ? Object.values(sections).filter((value) => 'data' in value).length
        : 0;
      populatedCounts.push(populated);
      if (
        populated >= 7 &&
        sections.news?.data?.lead &&
        sections.electricity?.data?.prices?.length &&
        sections.heatmaps?.data?.items?.length === 3
      )
        ready.add(index);
    });
    if (ready.size < 500) await delay(1000);
  }
  if (ready.size !== 500)
    throw new Error(`Only ${ready.size}/500 screens had real populated news, prices and heatmaps.`);
  const warmupMs = Math.round(performance.now() - warmStarted),
    streamStarted = performance.now();
  let heartbeats = 0,
    frames = 0,
    disconnected = 0;
  await mapLimit(tokens, 50, async (token) => {
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 20000);
    const response = await fetch(base + '/api/v1/stream?topics=screen,prices,notifications', {
      headers: { Cookie: 'hommik_session=' + token },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (
      response.status !== 200 ||
      !response.headers.get('content-type')?.includes('text/event-stream')
    ) {
      const details = await response.text();
      throw new Error(
        'SSE connection failed: ' +
          response.status +
          ' ' +
          response.headers.get('content-type') +
          ' ' +
          details.slice(0, 1000),
      );
    }
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    const session = { controller, reader };
    sessions.push(session);
    void (async () => {
      let buffer = '';
      try {
        for (;;) {
          const row = await reader.read();
          if (row.done) break;
          buffer += decoder.decode(row.value, { stream: true });
          let end;
          while ((end = buffer.indexOf('\n\n')) >= 0) {
            const frame = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            if (frame.includes(': heartbeat')) heartbeats++;
            if (frame.includes('event:')) frames++;
          }
        }
      } catch {
        if (!controller.signal.aborted) disconnected++;
      }
    })();
  });
  const connectMs = Math.round(performance.now() - streamStarted);
  child.send({ type: 'reset-metrics' });
  await message('metrics-reset');
  errors.length = 0;
  const burst = [],
    steady = [];
  let hits = 0,
    total = 0,
    responseBytes = 0;
  const sample = async (token, destination) => {
    const row = await request(token);
    if (row) {
      destination.push(row.elapsed);
      hits += Number(row.hit);
      total++;
      responseBytes += row.bytes;
    }
  };
  console.log(
    '500 streams connected; measuring a 500-request burst and 60 seconds of staggered 30-second screen polling.',
  );
  const burstStarted = performance.now();
  await Promise.all(tokens.map((token) => sample(token, burst)));
  const burstMs = Math.round(performance.now() - burstStarted),
    steadyStarted = performance.now();
  await Promise.all(
    tokens.map(async (token, index) => {
      await delay(index * 60);
      for (let iteration = 0; iteration < 2; iteration++) {
        await sample(token, steady);
        if (iteration === 0) await delay(30000);
      }
    }),
  );
  const steadyMs = Math.round(performance.now() - steadyStarted);
  child.send({ type: 'metrics' });
  const metrics = (await message('metrics')).data;
  const report = {
    measuredAt: new Date().toISOString(),
    host: {
      platform: os.platform(),
      node: process.version,
      cpu: os.cpus()[0]?.model,
      logicalCpus: os.cpus().length,
    },
    mode: 'real',
    source: 'consistent PostgreSQL backup of current real-cache database',
    cloneBytes,
    isolation: {
      identities: '500 distinct users and actual cookie sessions in disposable clone only',
      fixturesServed: false,
      upstream: 'disabled in worker; genuine cached data and honest stale/unavailable states',
      requestLimits:
        'API_RATE_LIMIT=100000 and USER_RATE_LIMIT=100000 in isolated worker only (one load-generator IP)',
      background:
        'screen refresh every 15s and normal SSE broker; external ingestion jobs disabled',
    },
    warmup: {
      durationMs: warmupMs,
      populatedScreens: ready.size,
      minimumPopulatedSections: Math.min(...populatedCounts),
    },
    sse: {
      connected: sessions.length,
      connectMs,
      heartbeats,
      dataFrames: frames,
      unexpectedDisconnects: disconnected,
      topics: ['screen', 'prices', 'notifications'],
    },
    burst: {
      ...stats(burst),
      durationMs: burstMs,
      requestsPerSecond: Math.round((burst.length * 1000) / burstMs),
    },
    steady: {
      ...stats(steady),
      durationMs: steadyMs,
      requestsPerSecond: +((steady.length * 1000) / steadyMs).toFixed(2),
      pollIntervalSecondsPerUser: 30,
    },
    delivery: {
      cacheHitPct: +((100 * hits) / total).toFixed(2),
      decodedResponseBytes: responseBytes,
    },
    errors: { count: errors.length, examples: [...new Set(errors)].slice(0, 5) },
    blockedProviderSockets,
    blockedProviderHosts: [...blockedProviderHosts].sort(),
    server: metrics,
    target: {
      screenP95Ms: 200,
      steadyPass: stats(steady).p95Ms < 200 && !errors.length && !disconnected,
      burstPass: stats(burst).p95Ms < 200 && !errors.length,
    },
  };
  await mkdir(path.dirname(reportFile), { recursive: true });
  await writeFile(reportFile, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (errors.length || disconnected || metrics.streamClients !== 500) process.exitCode = 1;
} catch (error) {
  if (childLog) {
    const diagnostic = await readFile(path.join(directory, 'worker.log'), 'utf8');
    if (diagnostic) console.error(diagnostic.slice(-8000));
  }
  throw error;
} finally {
  for (const session of sessions) session.controller.abort();
  if (child?.connected) {
    child.send({ type: 'stop' });
    const finished = await Promise.race([
      once(child, 'exit').then(() => true),
      delay(15000).then(() => false),
    ]);
    if (!finished) {
      child.kill();
      await once(child, 'exit');
    }
  }
  await childLog?.close();
  await database?.cleanup();
  ownedDirectory();
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 });
}
