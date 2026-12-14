import 'dotenv/config';
import { provisionTestDatabases } from './test-postgres.mjs';
import { isolatedTestEnvironment } from './test-environment.mjs';
import { createServer } from 'node:net';
const portArgument = (name, fallback) =>
  Number(
    process.argv.find((arg) => arg.startsWith('--' + name + '='))?.slice(name.length + 3) ??
      fallback,
  );
const apiPort = portArgument('api-port', 3119),
  agentPort = portArgument('agent-port', 8798),
  controlPort = portArgument('control-port', 8799);
if (
  new Set([apiPort, agentPort, controlPort]).size !== 3 ||
  [apiPort, agentPort, controlPort].some(
    (port) => !Number.isInteger(port) || port < 1024 || port > 65535,
  )
)
  throw new Error('Soak ports must be distinct integers from 1024 to 65535');
const controlBase = 'http://127.0.0.1:' + controlPort;
for (const port of [apiPort, agentPort, controlPort])
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(new Error(`Soak port ${port} is already in use`)));
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
  });
import { spawn, spawnSync } from 'node:child_process';
import { processStats, samplingInterruption, createCpuCounter } from './soak-sampling.mjs';
import { mkdtemp, readFile, writeFile, readdir, rm, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { chromium } from '@playwright/test';
const hours = Number(process.argv.find((a) => a.startsWith('--hours='))?.slice(8) ?? 24),
  root = process.cwd();
if (!Number.isFinite(hours) || hours <= 0 || hours > 72)
  throw new Error('Use --hours=24 (0–72 hours)');
const faultSeconds = Number(
  process.argv.find((arg) => arg.startsWith('--fault-seconds='))?.slice(16) ?? 900,
);
if (!Number.isFinite(faultSeconds) || faultSeconds < 15 || (hours >= 24 && faultSeconds !== 900))
  throw new Error('24-hour runs require the 900-second fault interval');
const folder = await mkdtemp(path.join(root, '.test-e2e-soak-')),
  startedAt = new Date(),
  duration = hours * 3600000,
  output = path.resolve(
    process.argv.find((a) => a.startsWith('--output='))?.slice(9) ?? 'verification/soak-v8.json',
  );
let start = performance.now();
const database = await provisionTestDatabases(1, { e2e: true });
const env = isolatedTestEnvironment({
  ...process.env,
  DATABASE_URL: database.urls[0],
  HOMMIK_E2E_DIR: folder,
  MEDIA_DIR: path.join(folder, 'media'),
  SESSION_SECRET: 'isolated-soak-secret-over-32-characters',
  NODE_ENV: 'test',
  INTEGRATIONS_KEY: Buffer.alloc(32, 7).toString('base64'),
  JOBS_ENABLED: 'false',
  MAP_JOBS_ENABLED: 'false',
  PUBLIC_APP_URL: 'http://127.0.0.1:4180',
  VITE_ORIGIN: 'http://127.0.0.1:4180',
  E2E_API_PORT: String(apiPort),
  E2E_AGENT_PORT: String(agentPort),
  E2E_CONTROL_PORT: String(controlPort),
  SOAK: 'true',
  LOG_LEVEL: 'warn',
  HTTP_TIMEOUT_MS: '200',
  HTTP_RETRIES: '0',
  WRITE_RATE_LIMIT: '1000',
  USER_RATE_LIMIT: '100000',
});
const report = {
  status: 'starting',
  startedAt: startedAt.toISOString(),
  targetHours: hours,
  elapsedSeconds: 0,
  completed24Hours: false,
  passed: false,
  host: { platform: os.platform(), node: process.version },
  scope:
    'Isolated API and hardware-simulated agent in one Node process; actual headless Chromium display; real wall-clock duration.',
  samples: [],
  faults: [],
  sourceHashes: {},
  frozenCommit: process.env.SOAK_FROZEN_COMMIT ?? null,
  snapshot: process.env.SOAK_SNAPSHOT ?? null,
  ports: { api: apiPort, agent: agentPort, control: controlPort },
  faultFrequencySeconds: faultSeconds,
};
async function sourceHashes() {
  const hashes = {};
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(file);
      else
        hashes[path.relative(path.resolve('..'), file).replaceAll('\\', '/')] = createHash('sha256')
          .update(await readFile(file))
          .digest('hex');
    }
  }
  for (const directory of [
    'src',
    'scripts',
    'tests',
    'prisma/data',
    '../device/agent',
    '../device/system',
  ])
    await walk(path.resolve(directory));
  return hashes;
}
report.sourceHashes = await sourceHashes();
const save = () => writeFile(output, JSON.stringify(report, null, 2) + '\n');
let server,
  browser,
  session,
  stopping = false;
process.on('SIGINT', () => {
  stopping = true;
});
process.on('SIGTERM', () => {
  stopping = true;
});
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const stopFile = process.argv.find((a) => a.startsWith('--stop-file='))?.slice(12);
const controlFetch = (route, options = {}) =>
  fetch(controlBase + route, { ...options, signal: AbortSignal.timeout(10000) });
try {
  server = spawn(process.execPath, ['--import', 'tsx', 'tests/e2e/server.ts'], {
    env,
    stdio: 'inherit',
    windowsHide: true,
  });
  for (let i = 0; i < 120; i++) {
    try {
      if ((await controlFetch('/health')).ok) break;
    } catch {}
    await pause(500);
    if (i === 119) throw new Error('Soak simulation failed to boot');
  }
  browser = await chromium.launch({
    headless: true,
    channel: process.platform === 'win32' ? 'chrome' : undefined,
  });
  session = await browser.newBrowserCDPSession();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + agentPort + '/ekraan');
  await page.waitForFunction(() => window.displayTest.rotations > 0);
  start = performance.now();
  report.startedAt = new Date().toISOString();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  report.status = 'running';
  const browserCpu = createCpuCounter();
  let nextFault = performance.now() + faultSeconds * 1000;
  while (!stopping && performance.now() - start < duration) {
    const interruption = samplingInterruption(
      report.samples.length ? Date.parse(report.samples.at(-1).at) : null,
      Date.now(),
    );
    if (interruption) {
      report.interruption = interruption;
      stopping = true;
      break;
    }
    if (
      stopFile &&
      (await access(stopFile).then(
        () => true,
        () => false,
      ))
    ) {
      stopping = true;
      break;
    }
    const health = await controlFetch('/health').then((r) => r.json()),
      display = await page.evaluate(() => window.displayTest),
      performanceMetrics = await cdp.send('Performance.getMetrics'),
      processes = await session.send('SystemInfo.getProcessInfo');
    report.elapsedSeconds = (performance.now() - start) / 1000;
    report.samples.push({
      at: new Date().toISOString(),
      ...health,
      display,
      jsHeapBytes:
        performanceMetrics.metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? null,
      processes: await processStats([
        server.pid,
        ...processes.processInfo.map((p) => Number(p.id)),
      ]),
      browserCpuSeconds: browserCpu(processes.processInfo),
    });
    await save();
    if (performance.now() >= nextFault) {
      const fault = {
        at: new Date().toISOString(),
        kind: 'test-network-outage',
        seconds: 5,
        upstreamConnectionsBefore: health.upstreamConnections,
        recovered: false,
        offlineCache: false,
      };
      report.faults.push(fault);
      await controlFetch('/offline', { method: 'POST' });
      fault.offlineCache = await page.evaluate(async () => {
        const status = await fetch('/local/status').then((r) => r.json()),
          response = await fetch('/api/v1/devices/' + status.deviceId + '/feed');
        return response.ok && response.headers.get('X-Hommik-Offline') === 'true';
      });
      await pause(5000);
      await controlFetch('/online', { method: 'POST' });
      for (let attempt = 0; attempt < 90; attempt++) {
        const current = await controlFetch('/health').then((r) => r.json());
        if (current.upstreamConnections > health.upstreamConnections) {
          fault.recovered = true;
          fault.upstreamConnectionsAfter = current.upstreamConnections;
          break;
        }
        await pause(500);
      }
      await save();
      nextFault = performance.now() + faultSeconds * 1000;
    }
    await pause(
      Math.min(60000, faultSeconds * 1000, Math.max(1, duration - (performance.now() - start))),
    );
  }
  report.elapsedSeconds = (performance.now() - start) / 1000;
  const finalGap = samplingInterruption(
    report.samples.length ? Date.parse(report.samples.at(-1).at) : null,
    Date.now(),
  );
  if (finalGap) {
    report.interruption ??= finalGap;
    stopping = true;
  }
  report.completed24Hours =
    report.elapsedSeconds >= 86400 && report.samples.length >= 2 && !report.interruption;
  report.sourcesUnchanged =
    JSON.stringify(report.sourceHashes) === JSON.stringify(await sourceHashes());
  report.status = stopping ? 'interrupted' : report.completed24Hours ? 'complete' : 'short-run';
  const warm = report.samples.slice(Math.min(5, Math.floor(report.samples.length / 2))),
    first = warm[0],
    last = warm.at(-1);
  report.growth =
    first && last
      ? {
          nodeRssBytes: last.agent.rss - first.agent.rss,
          chromiumHeapBytes: last.jsHeapBytes - first.jsHeapBytes,
          handles:
            first.processes.windowsHandles === null
              ? null
              : last.processes.windowsHandles - first.processes.windowsHandles,
          fileDescriptors:
            first.processes.fileDescriptors === null
              ? null
              : last.processes.fileDescriptors - first.processes.fileDescriptors,
        }
      : null;
  const sampledSeconds = first && last ? (Date.parse(last.at) - Date.parse(first.at)) / 1000 : 0;
  report.resources = {
    samples: report.samples.length,
    browserCpuBasis:
      'Observed per-process CPU increments; exited processes retain their last sampled CPU.',
    peakNodeRssBytes: report.samples.length
      ? Math.max(...report.samples.map((sample) => sample.agent.rss))
      : null,
    peakProcessTreeRssBytes: report.samples.length
      ? Math.max(...report.samples.map((sample) => sample.processes.rss))
      : null,
    nodeCpuPercentOneCore:
      sampledSeconds > 0
        ? ((last.cpu.user + last.cpu.system - first.cpu.user - first.cpu.system) /
            1e6 /
            sampledSeconds) *
          100
        : null,
    browserCpuPercentOneCore:
      sampledSeconds > 0
        ? ((last.browserCpuSeconds - first.browserCpuSeconds) / sampledSeconds) * 100
        : null,
  };
  report.passed =
    report.completed24Hours &&
    Boolean(report.frozenCommit) &&
    report.sourcesUnchanged &&
    !stopping &&
    Boolean(last?.display.rotations > 100) &&
    Boolean(last?.upstreamReconnects > 0) &&
    report.faults.length >= 90 &&
    report.faults.every((fault) => fault.recovered && fault.offlineCache) &&
    report.samples.every((s) => s.sseClients <= 2) &&
    Boolean(
      report.growth &&
        report.growth.nodeRssBytes < 128 * 1024 * 1024 &&
        report.growth.chromiumHeapBytes < 64 * 1024 * 1024 &&
        (report.growth.handles ?? report.growth.fileDescriptors ?? 0) < 100,
    );
  if (hours >= 24 && !report.passed) process.exitCode = 1;
} catch (error) {
  report.status = 'failed';
  report.error = error.message;
  process.exitCode = 1;
} finally {
  await save();
  await browser?.close().catch(() => {});
  server?.kill();
  await pause(1000);
  if (!path.resolve(folder).startsWith(path.join(root, '.test-e2e-soak-')))
    throw new Error('Unsafe soak cleanup path');
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  await database.cleanup();
  console.log(
    JSON.stringify({
      status: report.status,
      elapsedSeconds: report.elapsedSeconds,
      completed24Hours: report.completed24Hours,
      passed: report.passed,
      interruption: report.interruption ?? null,
      output,
    }),
  );
}
