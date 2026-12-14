import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { forecastSettingsSchema } from '../../api/forecast-types.js';
import { dataMeta } from '../../lib/data.js';
import { forecastSourceDefinitions, forecastSourceConfigured } from './sources.js';
import { forecastDatasets } from './observations.js';
import { effectiveFeatures } from '../flags/index.js';
export async function forecastSettings(userId: string) {
  const row = await db.forecastSettings.findUnique({ where: { userId } });
  return {
    settings: forecastSettingsSchema.parse(
      row
        ? {
            notifyChanges: row.notifyChanges,
            minChangeCentsKwh: row.minChangeCentsKwh,
            minChangePercent: row.minChangePercent,
          }
        : { notifyChanges: false, minChangeCentsKwh: 2, minChangePercent: 25 },
    ),
    ...dataMeta(),
    updatedAt: row?.updatedAt.toISOString() ?? new Date().toISOString(),
  };
}
export async function saveForecastSettings(
  userId: string,
  input: z.input<ReturnType<typeof forecastSettingsSchema.partial>>,
) {
  const settings = forecastSettingsSchema.parse({
    ...(await forecastSettings(userId)).settings,
    ...forecastSettingsSchema.partial().parse(input),
  });
  await databaseWrite(() =>
    db.forecastSettings.upsert({
      where: { userId },
      create: { userId, ...settings },
      update: settings,
    }),
  );
  return forecastSettings(userId);
}
export async function forecastHealth() {
  const stored = new Map((await db.forecastSource.findMany()).map((row) => [row.id, row]));
  const decisions = new Map((await effectiveFeatures()).flags.map((row) => [row.key, row]));
  return forecastSourceDefinitions.map((source) => {
    const row = stored.get(source.id);
    const required = [
      'integration.forecast',
      ...(source.id === 'entsoe'
        ? ['integration.entsoe']
        : source.id === 'fingrid'
          ? ['integration.fingrid']
          : []),
    ];
    const blocked = required
      .map((key) => decisions.get(key))
      .find((decision) => decision && !decision.enabled);
    return {
      id: 'forecast.' + source.id,
      name: source.name,
      configured: forecastSourceConfigured(source.id),
      available: !blocked && forecastSourceConfigured(source.id) && Boolean(row?.available),
      lastAttemptAt: row?.lastAttemptAt?.toISOString() ?? null,
      lastSuccessAt: row?.lastSuccessAt?.toISOString() ?? null,
      lastError:
        (blocked
          ? blocked.reason === 'FLAGS_UNAVAILABLE'
            ? 'FEATURE_FLAGS_UNAVAILABLE'
            : 'FEATURE_DISABLED'
          : row?.lastError) ??
        (forecastSourceConfigured(source.id) ? null : 'NOT_CONFIGURED_OR_UNAVAILABLE'),
      attribution: source.attribution,
      licenseUrl: source.licenseUrl,
    };
  });
}
export async function forecastAdmin() {
  const [sources, datasets, models, runs] = await Promise.all([
    db.forecastSource.findMany({ orderBy: { id: 'asc' } }),
    forecastDatasets(),
    db.forecastModel.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { version: true, status: true, createdAt: true, trainedThrough: true, reason: true },
    }),
    db.forecastRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 30,
      select: {
        id: true,
        kind: true,
        status: true,
        startedAt: true,
        finishedAt: true,
        error: true,
      },
    }),
  ]);
  return {
    sources: sources.map((row) => ({
      ...row,
      lastAttemptAt: row.lastAttemptAt?.toISOString() ?? null,
      lastSuccessAt: row.lastSuccessAt?.toISOString() ?? null,
    })),
    datasets,
    models: models.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      trainedThrough: row.trainedThrough?.toISOString() ?? null,
    })),
    runs: runs.map((row) => ({
      ...row,
      startedAt: row.startedAt.toISOString(),
      finishedAt: row.finishedAt?.toISOString() ?? null,
    })),
    ...dataMeta(),
  };
}
