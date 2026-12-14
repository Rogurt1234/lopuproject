import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { config } from '../../config.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../logger.js';
import { cached } from '../cache.js';
import { adminSources } from '../admin/sources.js';
import { metadata, pageRows, requireCurrentAdmin } from '../admin/common.js';
import { finishAdminAudit } from '../admin/audit.js';
import {
  qualityAlertsQuery,
  qualityAlertSchema,
  qualityCodeSchema,
  qualityQuerySchema,
  qualitySummarySchema,
} from '../../api/quality-types.js';
import { qualityOrigin } from './observe.js';
import { sourceQuality, type QualityDescriptor } from './metrics.js';
import { qualityPolicy, qualityText } from './policy.js';
import { evaluateFeature, withFeatureSubject } from '../flags/index.js';
import type { SourceQualityAlert } from '@prisma/client';

const scheduled = new Set([
  'usgs',
  'eonet',
  'gdacs',
  'firms',
  'gdelt',
  'weather-ee',
  'meteoalarm',
  'opensky',
  'elering',
  'market-data',
  'electricity',
]);
async function descriptors(): Promise<QualityDescriptor[]> {
  const [inventory, weather, electricity, currency, transport] = await Promise.all([
    adminSources(),
    evaluateFeature('data.weather', {}),
    evaluateFeature('data.electricity', {}),
    evaluateFeature('data.currency', {}),
    evaluateFeature('data.transport', {}),
  ]);
  const rows: QualityDescriptor[] = inventory.sources.map((source) => ({
    id: source.id,
    name: source.name,
    kind: source.kind === 'integration' ? 'api' : source.kind,
    available: source.available,
    paused:
      !source.configured ||
      ['FEATURE_DISABLED', 'FEATURE_FLAGS_UNAVAILABLE'].includes(source.lastError ?? ''),
    silentAfterHours: source.kind === 'rss' ? 3 : scheduled.has(source.id) ? 3 : null,
  }));
  for (const [id, name, result, silence] of [
    ['weather', 'Open-Meteo weather', weather, null],
    ['electricity', 'Elering day-ahead prices', electricity, 3],
    ['currency', 'ECB / Frankfurter', currency, null],
    ['transport', 'Tallinn departures', transport, null],
  ] as const)
    rows.push({
      id,
      name,
      kind: 'api',
      available: result.decision.available,
      paused: !result.decision.enabled,
      silentAfterHours: silence,
    });
  if (!config.JOBS_ENABLED) for (const row of rows) row.silentAfterHours = null;
  return rows.sort((a, b) => a.id.localeCompare(b.id));
}
export async function buildQualitySummary(windowHours = 24, now = new Date()) {
  const [sources, samples] = await Promise.all([
    descriptors(),
    db.sourceQualitySample.findMany({
      where: {
        origin: qualityOrigin(),
        observedAt: { gte: new Date(+now - 169 * 3600000), lte: now },
      },
      take: 200001,
    }),
  ]);
  if (samples.length > 200000)
    throw new AppError(503, 'QUALITY_CAPACITY_BOUND', 'Quality sample capacity was exceeded.');
  const bySource = new Map<string, typeof samples>();
  for (const sample of samples) {
    const list = bySource.get(sample.sourceId) ?? [];
    list.push(sample);
    bySource.set(sample.sourceId, list);
  }
  return qualitySummarySchema.parse({
    sources: sources.map((source) =>
      sourceQuality(source, bySource.get(source.id) ?? [], windowHours, now),
    ),
    windowHours,
    policy: qualityPolicy,
    updatedAt: now.toISOString(),
    stale: false,
  });
}
export async function qualitySummary(input: unknown) {
  const query = qualityQuerySchema.parse(input);
  const result = await cached(
    'quality:summary:' + qualityOrigin() + ':' + query.hours,
    30000,
    qualitySummarySchema.parse,
    () => withFeatureSubject({}, () => buildQualitySummary(query.hours)),
  );
  return {
    ...result.data,
    sources: result.data.sources.filter(
      (source) => !query.sourceId || source.id === query.sourceId,
    ),
    updatedAt: result.updatedAt,
    stale: result.stale,
  };
}
export const qualityAlertDto = (row: SourceQualityAlert) =>
  qualityAlertSchema.parse({
    id: row.id,
    sourceId: row.sourceId,
    code: row.code,
    severity: row.severity,
    text: qualityText[qualityCodeSchema.parse(row.code)],
    openedAt: row.openedAt.toISOString(),
    lastSeenAt: row.lastSeenAt.toISOString(),
    acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  });
export async function qualityAlerts(input: unknown) {
  const query = qualityAlertsQuery.parse(input),
    origin = qualityOrigin();
  const cursor = query.cursor
    ? await db.sourceQualityAlert.findFirst({ where: { id: query.cursor, origin } })
    : null;
  if (query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown quality alert cursor.');
  const rows = await db.sourceQualityAlert.findMany({
    where: {
      origin,
      ...(query.status === 'open'
        ? { resolvedAt: null }
        : query.status === 'resolved'
          ? { resolvedAt: { not: null } }
          : {}),
      ...(cursor
        ? {
            OR: [
              { openedAt: { lt: cursor.openedAt } },
              { openedAt: cursor.openedAt, id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ openedAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
  });
  const page = pageRows(rows, query.limit, (row) => row.id);
  return { alerts: page.rows.map(qualityAlertDto), nextCursor: page.nextCursor, ...metadata() };
}
export async function acknowledgeQualityAlert(actorId: string, id: string, auditId?: string) {
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const alert = await tx.sourceQualityAlert.findFirst({
        where: { id, origin: qualityOrigin() },
      });
      if (!alert) throw new AppError(404, 'QUALITY_ALERT_NOT_FOUND', 'Quality alert not found.');
      const updated = alert.acknowledgedAt
        ? alert
        : await tx.sourceQualityAlert.update({
            where: { id },
            data: { acknowledgedAt: new Date() },
          });
      await finishAdminAudit(tx, auditId, 200);
      return updated;
    }),
  );
  return { alert: qualityAlertDto(row), ...metadata() };
}
export async function backfillQuality(now = new Date()) {
  const since = new Date(+now - 8 * 86400000),
    origin = qualityOrigin();

  const [fetches, existing] = await Promise.all([
    db.feedFetch.findMany({
      where: { finishedAt: { gte: since, lte: now }, status: { in: ['success', 'failed'] } },
      select: {
        id: true,
        sourceId: true,
        createdCount: true,
        finishedAt: true,
        status: true,
        upstreamNewestAt: true,
      },
      take: 50001,
    }),
    db.sourceQualitySample.findMany({
      where: { origin, id: { startsWith: 'feed:' }, observedAt: { gte: since } },
      select: { id: true },
      take: 50001,
    }),
  ]);
  if (fetches.length > 50000 || existing.length > 50000)
    throw new AppError(503, 'QUALITY_CAPACITY_BOUND', 'Quality backfill capacity was exceeded.');
  const ids = new Set(existing.map((row) => row.id)),
    missing = fetches.filter((row) => !ids.has('feed:' + row.id));
  for (let offset = 0; offset < missing.length; offset += 100)
    await databaseWrite(() =>
      db.$transaction(
        missing.slice(offset, offset + 100).map((row) =>
          db.sourceQualitySample.upsert({
            where: { id: 'feed:' + row.id },
            create: {
              id: 'feed:' + row.id,
              sourceId: row.sourceId,
              origin,
              observedAt: row.finishedAt!,
              itemCount: row.createdCount,
              success: row.status === 'success',
              newestItemAt: row.upstreamNewestAt,
            },
            update: {},
          }),
        ),
      ),
    );
}
export async function checkDataQuality(now = new Date()) {
  return withFeatureSubject({}, async () => {
    await backfillQuality(now);
    const summary = await buildQualitySummary(24, now),
      origin = qualityOrigin();
    const previous = await db.sourceQualityAlert.findMany({ where: { origin } });
    const newlyOpened: string[] = [];
    await databaseWrite(() =>
      db.$transaction(
        async (tx) => {
          for (const source of summary.sources) {
            for (const code of source.issues) {
              const old = previous.find((row) => row.sourceId === source.id && row.code === code),
                severity = code === 'implausible' ? 'critical' : 'warning';
              if (!old || old.resolvedAt) newlyOpened.push(source.id + ':' + code);
              await tx.sourceQualityAlert.upsert({
                where: { origin_sourceId_code: { origin, sourceId: source.id, code } },
                create: {
                  origin,
                  sourceId: source.id,
                  code,
                  severity,
                  openedAt: now,
                  lastSeenAt: now,
                },
                update: {
                  severity,
                  lastSeenAt: now,
                  ...(old?.resolvedAt
                    ? { openedAt: now, acknowledgedAt: null, resolvedAt: null }
                    : {}),
                },
              });
            }
          }
          for (const old of previous.filter((row) => !row.resolvedAt)) {
            const source = summary.sources.find((row) => row.id === old.sourceId);
            if (source && !source.issues.some((code) => code === old.code))
              await tx.sourceQualityAlert.update({
                where: { id: old.id },
                data: { resolvedAt: now },
              });
          }
          await tx.sourceQualitySample.deleteMany({
            where: {
              observedAt: { lt: new Date(+now - qualityPolicy.sampleRetentionDays * 86400000) },
            },
          });
          await tx.sourceQualityAlert.deleteMany({
            where: {
              resolvedAt: { lt: new Date(+now - qualityPolicy.alertRetentionDays * 86400000) },
            },
          });
          await tx.apiCache.deleteMany({ where: { key: { startsWith: 'quality:summary:' } } });
        },
        { timeout: 15000, maxWait: 10000 },
      ),
    );
    for (const incident of newlyOpened)
      logger.warn({ incident }, 'Source data quality alert opened');
    return {
      checkedSources: summary.sources.length,
      openAlerts: summary.sources.reduce((n, source) => n + source.issues.length, 0),
    };
  });
}
