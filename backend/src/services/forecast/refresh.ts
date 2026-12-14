import { z } from 'zod';
import { createHash } from 'node:crypto';
import { readdir, readFile, lstat } from 'node:fs/promises';
import path from 'node:path';
import { DateTime } from 'luxon';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { exportForecastDataset } from './dataset.js';
import { forecastService, trainingReply } from './service.js';
import { rawForecastSchema, forecastMetricSchema } from '../../api/forecast-types.js';
import { publishStream } from '../stream.js';
import { invalidateElectricityPlans } from '../electricity-plans.js';
import { collectCurrentForecastInputs } from './current-inputs.js';
const versionSchema = z.string().regex(/^lgbm-\d{8}T\d{6}Z-[a-f0-9]{10}$/),
  reportSchema = z
    .object({
      version: versionSchema,
      evaluatedAt: z.iso.datetime({ offset: true }),
      trainedThrough: z.iso.datetime({ offset: true }),
      metrics: z.array(forecastMetricSchema).length(7),
      warnings: z.array(z.string()),
    })
    .passthrough();
const activeModelSchema = z.object({
  baselineVersion: versionSchema,
  rejectedCandidate: versionSchema.optional(),
  rejectionReasons: z.record(z.string(), z.string()).optional(),
  horizons: z.record(z.string(), versionSchema),
  decisions: z.record(z.string(), z.string()),
  warnings: z.array(z.string()),
  metrics: z.array(forecastMetricSchema).length(7),
});
const activeReportSchema = z.object({ active: activeModelSchema, report: reportSchema });

async function activeReport() {
  return forecastService('/accuracy', activeReportSchema.parse);
}

async function availableReport() {
  const status = await forecastService('/ready', z.object({ modelLoaded: z.boolean() }).parse);
  return status.modelLoaded ? activeReport() : null;
}

export async function recoverActiveForecast() {
  const current = await availableReport().catch(() => null);
  if (!current) return false;
  await registerForecastVersion(current.active.baselineVersion);
  await refreshForecastSnapshot();
  return true;
}

export async function registerForecastVersion(version: string, artifactHash?: string) {
  versionSchema.parse(version);
  if (!artifactHash) {
    const root = path.resolve(config.FORECAST_DATA_DIR, 'models', version),
      hash = createHash('sha256');
    let total = 0;
    for (const name of (await readdir(root)).sort()) {
      const file = path.join(root, name),
        info = await lstat(file);
      total += info.size;
      if (!info.isFile() || info.isSymbolicLink() || total > 128_000_000)
        throw new Error('Invalid model artifact');
      hash.update(name);
      hash.update(await readFile(file));
    }
    artifactHash = hash.digest('hex');
  }
  z.string()
    .regex(/^[a-f0-9]{64}$/)
    .parse(artifactHash);
  const current = await availableReport().catch(() => null);
  const alreadyActive = current?.active.baselineVersion === version;
  const active = alreadyActive
    ? current.active
    : await forecastService('/models/activate', activeModelSchema.parse, { version });
  const report = alreadyActive ? current.report : (await activeReport()).report;
  if (active.baselineVersion !== version) {
    const candidate = reportSchema.parse(
      JSON.parse(
        await readFile(
          path.resolve(config.FORECAST_DATA_DIR, 'models', version, 'report.json'),
          'utf8',
        ),
      ),
    );
    await databaseWrite(() =>
      db.forecastModel.upsert({
        where: { version },
        create: {
          version,
          status: 'rejected',
          trainedThrough: new Date(candidate.trainedThrough),
          reason: 'INCUMBENT_RETAINED_BY_VALIDATION',
          artifactHash: artifactHash!,
          report: JSON.parse(
            JSON.stringify({ ...candidate, activationDecision: active.rejectionReasons }),
          ) as object,
          horizons: {},
        },
        update: { status: 'rejected', reason: 'INCUMBENT_RETAINED_BY_VALIDATION' },
      }),
    );
    return {
      version,
      activeVersion: active.baselineVersion,
      activated: false,
      horizons: active.horizons,
      metrics: report.metrics,
      rejectionReasons: active.rejectionReasons ?? {},
    };
  }
  if (report.version !== version) throw new Error('Forecast model activation race');
  const versions = [...new Set([version, ...Object.values(active.horizons)])];
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.forecastModel.updateMany({
        where: { status: 'active', version: { notIn: versions } },
        data: { status: 'retired' },
      });
      await tx.forecastModel.upsert({
        where: { version },
        create: {
          version,
          status: 'active',
          trainedThrough: new Date(report.trainedThrough),
          reason: Object.keys(active.horizons).length < 7 ? 'SOME_HORIZONS_USE_BASELINE' : null,
          artifactHash: artifactHash!,
          report: JSON.parse(JSON.stringify(report)) as object,
          horizons: active.horizons,
        },
        update: {
          status: 'active',
          reason: Object.keys(active.horizons).length < 7 ? 'SOME_HORIZONS_USE_BASELINE' : null,
          report: JSON.parse(JSON.stringify(report)) as object,
          horizons: active.horizons,
        },
      });
    }),
  );
  return {
    version,
    activeVersion: version,
    activated: true,
    horizons: active.horizons,
    metrics: report.metrics,
  };
}
export async function refreshForecastSnapshot(datasetId?: string, inputsStale = false) {
  if (!datasetId) inputsStale = (await collectCurrentForecastInputs()).stale;
  const dataset = datasetId ?? (await exportForecastDataset()).id,
    raw = await forecastService('/predict', rawForecastSchema.parse, { datasetId: dataset }),
    old = await db.forecastSnapshot.findFirst({
      where: { origin: 'real' },
      orderBy: { generatedAt: 'desc' },
    }),
    prior = old ? rawForecastSchema.parse(old.payload) : null,
    changed =
      JSON.stringify(prior?.slots) !== JSON.stringify(raw.slots) ||
      prior?.modelVersion !== raw.modelVersion;
  if (inputsStale) raw.warnings.push('INPUT_REFRESH_FAILED');
  await databaseWrite(() =>
    db.forecastSnapshot.create({
      data: {
        modelVersion: raw.modelVersion,
        generatedAt: new Date(raw.generatedAt),
        expiresAt: new Date(Date.parse(raw.generatedAt) + 2 * 3600000),
        payload: raw,
        origin: 'real',
      },
    }),
  );
  if (changed) await invalidateElectricityPlans('forecast');
  if (changed)
    await publishStream('electricity.forecast.updated', {
      area: 'ee',
      modelVersion: raw.modelVersion,
      generatedAt: raw.generatedAt,
      dates: [
        ...new Set(
          raw.slots.map(
            (row) => DateTime.fromISO(row.from, { zone: 'Europe/Tallinn' }).toISODate()!,
          ),
        ),
      ],
      updatedAt: raw.generatedAt,
      stale: false,
    });
  return {
    modelVersion: raw.modelVersion,
    slots: raw.slots.length,
    generatedAt: raw.generatedAt,
    changed,
  };
}
export async function retrainForecast() {
  const row = await databaseWrite(() => db.forecastRun.create({ data: { kind: 'training' } }));
  try {
    const inputs = await collectCurrentForecastInputs();
    const dataset = await exportForecastDataset(),
      reply = await forecastService('/train', trainingReply.parse, { datasetId: dataset.id }),
      deadline = Date.now() + 45 * 60000;
    while (Date.now() < deadline) {
      await delay(2000);
      const status = await forecastService(
        '/training/' + reply.jobId,
        z.object({
          status: z.enum(['queued', 'running', 'succeeded', 'failed']),
          version: versionSchema.optional(),
          artifactHash: z.string().optional(),
        }).parse,
      );
      if (status.status === 'failed') throw new Error('FORECAST_TRAINING_FAILED');
      if (status.status === 'succeeded') {
        if (!status.version || !status.artifactHash) throw new Error('INVALID_TRAINING_RESULT');
        const result = await registerForecastVersion(status.version, status.artifactHash);
        await refreshForecastSnapshot(dataset.id, inputs.stale);
        await databaseWrite(() =>
          db.forecastRun.update({
            where: { id: row.id },
            data: {
              status: 'success',
              finishedAt: new Date(),
              details: {
                version: result.version,
                activeVersion: result.activeVersion,
                activated: result.activated,
                horizons: result.horizons,
                datasetId: dataset.id,
              },
            },
          }),
        );
        return result;
      }
    }
    throw new Error('FORECAST_TRAINING_TIMEOUT');
  } catch (error) {
    await databaseWrite(() =>
      db.forecastRun.update({
        where: { id: row.id },
        data: { status: 'failed', finishedAt: new Date(), error: 'TRAINING_OR_ACTIVATION_FAILED' },
      }),
    );
    throw error;
  }
}
