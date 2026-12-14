import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { openSync, closeSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, access, copyFile, rm } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { environmentSchema } from '../src/env-schema.js';
import { provisionTestDatabases } from './test-postgres.mjs';

const root = process.cwd(),
  chaos = process.argv.includes('--chaos');
const folder = await mkdtemp(path.join(root, '.test-resilience-'));
const label = chaos ? 'chaos' : 'offline';
const defaults = environmentSchema.parse({
  SESSION_SECRET: 'isolated-resilience-test-secret-over-32-characters',
});
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, String(value)])),
  DOTENV_CONFIG_PATH: path.join(folder, 'absent.env'),
  NODE_ENV: 'test',
  JOBS_ENABLED: chaos ? 'false' : 'true',
  MAP_JOBS_ENABLED: 'false',
  FORECAST_ENABLED: 'false',
  FINNHUB_WS_ENABLED: 'false',
  LOG_LEVEL: 'warn',
  PORT: '3147',
  HTTP_TIMEOUT_MS: '300',
  HTTP_RETRIES: '1',
  MARKET_MIN_INTERVAL_MS: '0',
  API_RATE_LIMIT: '20000',
  USER_RATE_LIMIT: '20000',
  WRITE_RATE_LIMIT: '20000',
  PUBLIC_APP_URL: 'http://localhost:5173',
  VITE_ORIGIN: 'http://localhost:5173',
};
const log = openSync(path.join(folder, 'process.log'), 'a');
const pgBin =
  process.env.CHAOS_PG_BIN ??
  (process.platform === 'win32'
    ? path.join(root, '.verification-tools/node_modules/@embedded-postgres/windows-x64/native/bin')
    : '/usr/lib/postgresql/17/bin');
const exe = (name: string) => path.join(pgBin, name + (process.platform === 'win32' ? '.exe' : ''));
const data = path.join(folder, 'postgres');
let pgRunning = false,
  server: ChildProcess | undefined;
let database: Awaited<ReturnType<typeof provisionTestDatabases>> | undefined;
const blocked = new Set<string>();
const rows: {
  endpoint: string;
  status: number;
  milliseconds: number;
  pass: boolean;
  code: string | null;
}[] = [];
function run(command: string, args: string[], childEnv = env) {
  const result = spawnSync(command, args, {
    env: childEnv,
    stdio: ['ignore', log, log],
    windowsHide: true,
  });
  if (result.error || result.status !== 0)
    throw new Error(
      'Verification command failed: ' +
        path.basename(command) +
        ' ' +
        args[0] +
        '; inspect ' +
        path.join(folder, 'process.log'),
    );
}
const node = (args: string[]) => run(process.execPath, args);
const pgStart = () => {
  run(exe('pg_ctl'), [
    '-D',
    data,
    '-l',
    path.join(folder, 'postgres.log'),
    '-o',
    '-h 127.0.0.1 -p 55436 -F',
    '-w',
    'start',
  ]);
  pgRunning = true;
};
const pgStop = () => {
  run(exe('pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop']);
  pgRunning = false;
};
const base = 'http://127.0.0.1:3147';
const deadlineFetch = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(6000) });
async function waitReady() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if ((await deadlineFetch(base + '/health/ready')).ok) return;
    } catch {
      /* Wait for this owned listener. */
    }
    if (server?.exitCode !== null) throw new Error('API exited before readiness');
    await pause(500);
  }
  throw new Error('API did not recover readiness');
}
function sample(schema: Record<string, unknown>, key = ''): unknown {
  if (schema.default !== undefined) return schema.default;
  if (schema.const !== undefined) return schema.const;
  if (Array.isArray(schema.enum)) return schema.enum[0];
  if (Array.isArray(schema.anyOf)) return sample(schema.anyOf[0] as Record<string, unknown>, key);
  if (schema.type === 'object') {
    const properties = schema.properties as Record<string, Record<string, unknown>> | undefined;
    const required = Array.isArray(schema.required) ? (schema.required as string[]) : [];
    return Object.fromEntries(
      required.map((name) => [name, sample(properties?.[name] ?? {}, name)]),
    );
  }
  if (schema.type === 'array') return [];
  if (schema.type === 'boolean') return false;
  if (schema.type === 'number' || schema.type === 'integer')
    return Math.max(Number(schema.minimum ?? 1), key === 'amount' ? 100 : 1);
  if (key.toLowerCase().includes('email')) return `offline-${randomUUID()}@hommik.test`;
  if (/password/i.test(key)) return 'Unique-offline-verification-passphrase-9!';
  if (/symbol/i.test(key)) return 'AAPL';
  if (key === 'date' || schema.format === 'date') return new Date().toISOString().slice(0, 10);
  if (schema.format === 'date-time' || ['from', 'to', 'since'].includes(key))
    return new Date(Date.now() - (key === 'from' ? 86400000 : 0)).toISOString();
  if (schema.format === 'uri' || /url/i.test(key)) return 'https://unavailable.example.invalid/';
  if (key === 'q') return 'tallinn';
  if (key === 'stopId') return '1';
  if (key === 'hardwareSerial') return 'offline-device-' + randomUUID();
  return 'unavailable';
}
let evidence: Record<string, unknown> = {};
let passed = false;
try {
  await mkdir('verification', { recursive: true });
  if (chaos) {
    await access(exe('initdb'));
    run(exe('initdb'), [
      '-D',
      data,
      '--username=hommik',
      '--auth=trust',
      '--encoding=UTF8',
      '--locale=C',
    ]);
    pgStart();
    run(
      process.env.CHAOS_PSQL ??
        (process.platform === 'win32'
          ? path.join(root, '.verification-tools/pg17/pgsql/bin/psql.exe')
          : exe('psql')),
      [
        '-h',
        '127.0.0.1',
        '-p',
        '55436',
        '-U',
        'hommik',
        '-d',
        'postgres',
        '-c',
        'CREATE DATABASE hommik',
      ],
    );
    env.DATABASE_URL = 'postgresql://hommik@127.0.0.1:55436/hommik?connect_timeout=2';
    node(['scripts/database.mjs', 'migrate']);
  } else {
    database = await provisionTestDatabases(1, { e2e: true });
    env.DATABASE_URL = database.urls[0];
  }
  node(['--import', 'tsx', 'prisma/seed.ts']);
  Object.assign(process.env, env);
  const { endpoints, errorResponseSchema } = await import('../src/api/schemas.js');
  const { lifecycle } = await import('../src/services/readiness.js');
  lifecycle.ready = true;
  const started = Date.now();
  server = spawn(
    process.execPath,
    [
      '--import',
      pathToFileURL(path.join(root, 'tests/offline-preload.mjs')).href,
      '--import',
      'tsx',
      'src/server.ts',
    ],
    { env, stdio: ['ignore', log, log, 'ipc'], windowsHide: true },
  );
  server.on('message', (message) => {
    if (
      message &&
      typeof message === 'object' &&
      'host' in message &&
      typeof message.host === 'string'
    )
      blocked.add(message.host);
  });
  await waitReady();
  const startupMs = Date.now() - started;
  if (chaos) {
    const pid = server.pid;
    const streamController = new AbortController();
    const stream = await fetch(base + '/api/v1/stream', { signal: streamController.signal });
    const reader = stream.body!.getReader();
    await reader.read();
    pgStop();
    const outageStarted = Date.now();
    const live = await deadlineFetch(base + '/live');
    const health = await deadlineFetch(base + '/health');
    const healthBody: unknown = await health.json();
    const ready = await deadlineFetch(base + '/health/ready');
    await pause(Math.max(0, 10000 - (Date.now() - outageStarted)));
    pgStart();
    await waitReady();
    const cities = await deadlineFetch(base + '/api/v1/cities');
    const heartbeat = await Promise.race([
      reader.read(),
      pause(26000).then(() => {
        throw new Error('SSE heartbeat lost during DB outage');
      }),
    ]);
    const alive = new TextDecoder().decode(heartbeat.value).includes(': heartbeat');
    await reader.cancel();
    streamController.abort();
    const recovered =
      live.status === 200 &&
      health.status === 503 &&
      ready.status === 503 &&
      cities.status === 200 &&
      server.pid === pid &&
      server.exitCode === null &&
      alive;
    evidence = {
      startupMs,
      stoppedDatabaseSeconds: 10,
      liveStatusDuringOutage: live.status,
      healthDuringOutage: healthBody,
      readyStatusDuringOutage: ready.status,
      citiesAfterRecovery: cities.status,
      sameApiPid: server.pid === pid,
      sseHeartbeatSurvived: alive,
    };
    if (!recovered) throw new Error('Database chaos acceptance failed');
  } else {
    for (const endpoint of [
      ...endpoints,
      ...Array.from(
        { length: 10 },
        () => endpoints.find((endpoint) => endpoint.path === '/layers/:id')!,
      ),
    ]) {
      let route = endpoint.path.replace(
        /:([A-Za-z][A-Za-z0-9_]*)/g,
        (_match, name: string) =>
          ({ symbol: 'AAPL', iso2: 'EE', z: '0', x: '0', y: '0', time: '1' })[name] ??
          'unavailable',
      );
      if (endpoint.path === '/layers/:id')
        route =
          '/layers/' +
          [
            'earthquakes',
            'natural',
            'disasters',
            'wildfires',
            'news-events',
            'conflict',
            'weather-alerts',
            'flights',
            'ships',
            'cables',
            'energy',
          ][rows.filter((row) => row.endpoint.startsWith('GET /api/v1/layers/')).length];
      if (endpoint.query) {
        const query = sample(z.toJSONSchema(endpoint.query) as Record<string, unknown>);
        if (query && typeof query === 'object' && !Array.isArray(query)) {
          const parameters = new URLSearchParams(
            Object.entries(query).map(([key, value]) => [key, String(value)]),
          );
          if (parameters.size) route += '?' + parameters;
        }
      }
      const body = endpoint.body
        ? sample(z.toJSONSchema(endpoint.body) as Record<string, unknown>)
        : undefined;
      const at = performance.now();
      let status = 0,
        pass = false,
        code: string | null = null;
      const controller = new AbortController();
      try {
        const response = await fetch(base + '/api/v1' + route, {
          method: endpoint.method.toUpperCase(),
          headers: {
            Origin: 'http://localhost:5173',
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          redirect: 'manual',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]),
        });
        status = response.status;
        if (status >= 400) {
          const result: unknown = await response.json();
          pass =
            errorResponseSchema.safeParse(result).success &&
            status !== 500 &&
            (status < 500 || status === 503);
          if (result && typeof result === 'object' && 'error' in result)
            code = z.object({ code: z.string() }).parse(result.error).code;
        } else if (endpoint.stream) {
          pass = response.headers.get('content-type')?.includes('text/event-stream') ?? false;
          await response.body?.cancel();
        } else if (endpoint.binary) {
          pass = Boolean(response.headers.get('content-type')?.includes(endpoint.binary));
          await response.body?.cancel();
        } else if (status === 204 || status === 302) pass = true;
        else {
          const result: unknown = await response.json();
          pass = Boolean(endpoint.response?.safeParse(result).success);
        }
      } catch {
        code = 'HANG_OR_TRANSPORT_FAILURE';
      } finally {
        controller.abort();
      }
      rows.push({
        endpoint: endpoint.method.toUpperCase() + ' /api/v1' + route,
        status,
        milliseconds: Math.round(performance.now() - at),
        pass,
        code,
      });
    }
    evidence = {
      startupMs,
      sourceFault:
        'Every public provider socket fails with ECONNREFUSED in a test-only preload; no real outbound provider connection is permitted.',
      blockedProviderHosts: [...blocked].sort(),
      optionalKeys: 'all empty; no private .env is loaded',
      fixtureData: false,
      note: 'Public reads exercise missing-source behavior. Private writes are also checked for normalized validation/authentication errors; full authenticated behavior belongs to integration tests.',
      rows,
    };
    if (rows.some((row) => !row.pass)) throw new Error('Offline endpoint smoke failed');
  }
  passed = true;
} catch (error) {
  evidence = {
    ...evidence,
    error: error instanceof Error ? error.message : 'Verification failed',
    logs: path.relative(root, path.join(folder, 'process.log')),
    rows,
  };
  process.exitCode = 1;
} finally {
  if (server && server.exitCode === null) {
    server.kill();
    await Promise.race([
      new Promise<void>((resolve) => server!.once('exit', () => resolve())),
      pause(3000),
    ]);
    if (server.exitCode === null && server.signalCode === null) {
      server.kill('SIGKILL');
      await new Promise<void>((resolve) => server!.once('exit', () => resolve()));
    }
  }
  if (pgRunning) pgStop();
  await database?.cleanup();
  closeSync(log);
  await mkdir('verification', { recursive: true });
  await writeFile(
    `verification/resilience-${label}.json`,
    JSON.stringify({ checkedAt: new Date().toISOString(), passed, ...evidence }, null, 2) + '\n',
  );
  const table =
    '| Endpoint | HTTP | ms | Code | Result |\n|---|---:|---:|---|---|\n' +
    rows
      .map(
        (row) =>
          `| ${row.endpoint} | ${row.status} | ${row.milliseconds} | ${row.code ?? '—'} | ${row.pass ? 'pass' : 'FAIL'} |`,
      )
      .join('\n');
  await writeFile(`verification/resilience-${label}.md`, table + '\n');
  console.log(
    JSON.stringify({
      passed,
      mode: label,
      rows: rows.length,
      failed: rows.filter((row) => !row.pass),
      ...(chaos
        ? {
            outageSeconds: 10,
            sameApiPid: evidence.sameApiPid,
            sseHeartbeatSurvived: evidence.sseHeartbeatSurvived,
          }
        : {}),
    }),
  );
  if (!folder.startsWith(path.join(root, '.test-resilience-')))
    throw new Error('Unexpected resilience output path');
  if (passed) {
    await copyFile(path.join(folder, 'process.log'), `verification/resilience-${label}.log`);
    await rm(folder, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}
