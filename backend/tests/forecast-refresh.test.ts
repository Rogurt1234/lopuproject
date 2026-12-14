import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { emptyForecastMetrics, getElectricityForecast } from '../src/services/forecast/read.js';
import {
  registerForecastVersion,
  refreshForecastSnapshot,
  retrainForecast,
} from '../src/services/forecast/refresh.js';
const state = vi.hoisted(() => ({
  active: '',
  failure: false,
  badVersion: false,
  inputStale: false,
  calls: [] as string[],
}));
vi.mock('../src/services/forecast/dataset.js', () => ({
  exportForecastDataset: async () => ({ id: 'a'.repeat(64), rows: 200 }),
}));
vi.mock('../src/services/forecast/current-inputs.js', () => ({
  collectCurrentForecastInputs: async () => ({ stale: state.inputStale }),
}));
vi.mock('node:timers/promises', async (original) => ({
  ...(await original<typeof import('node:timers/promises')>()),
  setTimeout: async () => undefined,
}));
vi.mock('../src/services/forecast/service.js', async () => {
  const { z } = await import('zod');
  return {
    trainingReply: z.object({ jobId: z.string(), status: z.literal('queued') }),
    forecastService: async <T>(
      route: string,
      parse: (value: unknown) => T,
      body?: { version?: string },
    ) => {
      state.calls.push(route);
      const { emptyForecastMetrics } = await import('../src/services/forecast/read.js');
      const version = state.active,
        timestamp = new Date().toISOString();
      if (route === '/train') return parse({ jobId: 'a'.repeat(32), status: 'queued' });
      if (route.startsWith('/training/'))
        return parse(
          state.failure
            ? { status: 'failed' }
            : { status: 'succeeded', version, artifactHash: 'b'.repeat(64) },
        );
      if (route === '/models/activate')
        return parse({
          baselineVersion: version,
          horizons: { '1': version },
          decisions: { '1': 'QUALIFIED' },
          metrics: emptyForecastMetrics(),
          warnings: [],
          ...(body?.version !== version
            ? {
                rejectedCandidate: body?.version,
                rejectionReasons: { '1': 'AUTO_ROLLBACK_RECENT_REGRESSION' },
              }
            : {}),
        });
      if (route === '/accuracy')
        return parse({
          report: {
            version: state.badVersion ? 'lgbm-20261201T000001Z-1111111111' : version,
            evaluatedAt: timestamp,
            trainedThrough: timestamp,
            metrics: emptyForecastMetrics(),
            warnings: [],
          },
        });
      if (route === '/predict')
        return parse({ modelVersion: version, generatedAt: timestamp, warnings: [], slots: [] });
      throw new Error('Unexpected internal route');
    },
  };
});
const version = 'lgbm-20261201T000000Z-aaaaaaaaaa',
  rejected = 'lgbm-20261201T000002Z-bbbbbbbbbb';
const previous = { MOCK_MODE: config.MOCK_MODE, FORECAST_DATA_DIR: config.FORECAST_DATA_DIR };
let folder = '';
beforeAll(async () => {
  folder = await mkdtemp(path.resolve('.test-forecast-artifacts-'));
  Object.assign(config, { MOCK_MODE: false, FORECAST_DATA_DIR: folder });
  for (const name of [version, rejected]) {
    const directory = path.join(folder, 'models', name);
    await mkdir(directory, { recursive: true });
    await writeFile(
      path.join(directory, 'report.json'),
      JSON.stringify({
        version: name,
        evaluatedAt: new Date().toISOString(),
        trainedThrough: new Date().toISOString(),
        metrics: emptyForecastMetrics(),
        warnings: [],
      }),
    );
  }
});
beforeEach(() => {
  state.active = version;
  state.failure = false;
  state.badVersion = false;
  state.inputStale = false;
  state.calls = [];
});
afterAll(async () => {
  await db.forecastModel.deleteMany({ where: { version: { in: [version, rejected] } } });
  await db.forecastSnapshot.deleteMany({ where: { modelVersion: { in: [version, rejected] } } });
  Object.assign(config, previous);
  if (!folder.startsWith(path.resolve('.test-forecast-artifacts-')))
    throw new Error('Unsafe test cleanup');
  await rm(folder, { recursive: true, force: true });
  await db.$disconnect();
});
it('registers complete text artifacts, publishes refreshes and retains the incumbent on regression', async () => {
  const registered = await registerForecastVersion(version);
  expect(registered.activated).toBe(true);
  expect((await db.forecastModel.findUniqueOrThrow({ where: { version } })).status).toBe('active');
  const decision = await registerForecastVersion(rejected, 'b'.repeat(64));
  expect(decision.activated).toBe(false);
  expect(decision.activeVersion).toBe(version);
  const row = await db.forecastModel.findUniqueOrThrow({ where: { version: rejected } });
  expect(row.status).toBe('rejected');
  expect(row.report).toMatchObject({
    activationDecision: { '1': 'AUTO_ROLLBACK_RECENT_REGRESSION' },
  });
  await refreshForecastSnapshot('a'.repeat(64));
  const second = await refreshForecastSnapshot('a'.repeat(64));
  expect(second!.changed).toBe(false);
});
it('marks a newly generated snapshot stale when it used retained input data', async () => {
  state.inputStale = true;
  await refreshForecastSnapshot();
  const data = await getElectricityForecast(7, undefined, false);
  expect(data.stale).toBe(true);
  expect(data.warnings).toContain('INPUT_REFRESH_FAILED');
});
it('runs the training/activation pipeline and records failures without replacing the active model', async () => {
  const result = await retrainForecast();
  expect(result.activated).toBe(true);
  expect(state.calls).toContain('/train');
  expect(state.calls).toContain('/predict');
  state.failure = true;
  await expect(retrainForecast()).rejects.toThrow('FORECAST_TRAINING_FAILED');
  expect(
    await db.forecastRun.count({ where: { kind: 'training', status: 'failed' } }),
  ).toBeGreaterThan(0);
  expect((await db.forecastModel.findUniqueOrThrow({ where: { version } })).status).toBe('active');
});
it('rejects invalid hashes, activation races and missing artifacts, and does no training in mock mode', async () => {
  await expect(registerForecastVersion(version, 'bad')).rejects.toThrow();
  state.badVersion = true;
  await expect(registerForecastVersion(version, 'b'.repeat(64))).rejects.toThrow('activation race');
  await expect(registerForecastVersion('lgbm-20261201T000003Z-cccccccccc')).rejects.toThrow();
  config.MOCK_MODE = true;
  expect(await refreshForecastSnapshot()).toBeUndefined();
  await expect(retrainForecast()).rejects.toThrow('real mode');
  config.MOCK_MODE = false;
});
