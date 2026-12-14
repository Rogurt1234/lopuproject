import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { within } from '../../lib/deadline.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../logger.js';
import { singleFlight } from '../cache.js';
import {
  classifierStatus,
  classifierHistory,
  classifierHistoryQuery,
  classifierMetrics,
  classifierEvaluation,
  type ClassifierKind,
} from '../../api/classifier-types.js';
import { classifierOrigin, reviewedCorpus } from './data.js';
import { classifierHeads, inspectClassifierHead } from './context.js';
import { classifierPolicy } from './policy.js';
import { classifierNotice, classifierReasonTexts, classifierDecisionTexts } from './texts.js';
import { storedEvaluationMetrics } from './train.js';

async function snapshot<T>(keySuffix: string, schema: z.ZodType<T>, load: () => Promise<T>) {
  const key = 'classifiers:v25:' + classifierOrigin() + ':' + keySuffix,
    schemaWithOrigin = z.object({ origin: z.enum(['real', 'fixture']), value: schema }).strict(),
    old = await db.apiCache.findUnique({ where: { key } }),
    parsed = schemaWithOrigin.safeParse(old?.payload),
    valid =
      old &&
      old.origin === classifierOrigin() &&
      parsed.success &&
      parsed.data.origin === classifierOrigin() &&
      Date.now() - +old.fetchedAt <= 86400000 &&
      +old.fetchedAt <= Date.now() + 60000;
  if (valid && +old.expiresAt > Date.now())
    return { value: parsed.data.value, updatedAt: old.fetchedAt.toISOString(), stale: false };
  try {
    return await within(
      singleFlight(key, async () => {
        const value = schema.parse(await load()),
          now = new Date(),
          data = {
            origin: classifierOrigin(),
            payload: { origin: classifierOrigin(), value } as Prisma.InputJsonValue,
            fetchedAt: now,
            expiresAt: new Date(+now + 60000),
          };
        await databaseWrite(() =>
          db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data }),
        );
        return { value, updatedAt: now.toISOString(), stale: false };
      }),
      4000,
    );
  } catch (error) {
    if (!valid)
      throw new AppError(
        503,
        'CLASSIFIER_STATUS_UNAVAILABLE',
        'Classifier metadata is temporarily unavailable.',
      );
    logger.warn({ err: error }, 'Reviewed classifier metadata cache used after reload failure');
    return { value: parsed.data.value, updatedAt: old.fetchedAt.toISOString(), stale: true };
  }
}
const statusSnapshotSchema = classifierStatus.omit({
  enabled: true,
  available: true,
  reason: true,
  reasonText: true,
  updatedAt: true,
  stale: true,
});
async function statusSnapshot() {
  const [heads, corpus, lastRun] = await Promise.all([
    classifierHeads(),
    reviewedCorpus(),
    db.jobRun.findFirst({
      where: { name: { in: ['classifier-training', 'classifier-evaluation'] } },
      orderBy: { startedAt: 'desc' },
    }),
  ]);
  const models = (['category', 'location'] as ClassifierKind[]).map((kind) => {
    const head = heads.find((row) => row.kind === kind),
      checked = head ? inspectClassifierHead(head) : null,
      metrics = classifierMetrics.safeParse(head?.model?.metrics),
      count = corpus.rows.filter((row) => row.kind === kind).length,
      reason =
        checked?.reason ??
        (!checked?.usable
          ? count < 32
            ? ('INSUFFICIENT_LABELS' as const)
            : ('NOT_TRAINED' as const)
          : null),
      usable = checked?.usable;
    return {
      kind,
      available: !!usable,
      reason,
      reasonText: reason ? classifierReasonTexts[reason] : null,
      version: usable?.version ?? null,
      ruleCount: usable?.payload.rules.length ?? 0,
      trainedAt: usable ? head!.model!.createdAt.toISOString() : null,
      accuracy:
        usable &&
        metrics.success &&
        metrics.data.baselineAccuracy !== null &&
        metrics.data.candidateAccuracy !== null
          ? {
              baseline: metrics.data.baselineAccuracy,
              candidate: metrics.data.candidateAccuracy,
              samples: metrics.data.evaluationSamples,
            }
          : null,
    };
  });
  return {
    models,
    data: corpus.data,
    schedule: {
      cron: '0 4 * * 1' as const,
      timezone: 'Europe/Tallinn' as const,
      lastRun: lastRun
        ? {
            status: lastRun.status,
            startedAt: lastRun.startedAt.toISOString(),
            finishedAt: lastRun.finishedAt?.toISOString() ?? null,
            error: lastRun.error,
          }
        : null,
    },
    notice: classifierNotice,
  };
}
export async function classifierStatusReport() {
  const loaded = await snapshot('status', statusSnapshotSchema, statusSnapshot),
    policy = await classifierPolicy(),
    models = loaded.value.models.map((model) =>
      !policy.enabled
        ? {
            ...model,
            available: false,
            reason: policy.reason,
            reasonText: policy.reason ? classifierReasonTexts[policy.reason] : null,
          }
        : model,
    ),
    available = policy.enabled && models.some((model) => model.available),
    reason = policy.reason ?? (!available ? models[0]!.reason : null);
  return classifierStatus.parse({
    ...loaded.value,
    models,
    enabled: policy.enabled,
    available,
    reason,
    reasonText: reason ? classifierReasonTexts[reason] : null,
    updatedAt: loaded.updatedAt,
    stale: loaded.stale,
  });
}
const historySnapshotSchema = classifierHistory.omit({ updatedAt: true, stale: true });
const cursorSchema = z
  .object({
    id: z.string().min(1).max(160),
    createdAt: z.iso.datetime(),
    filter: z.string().length(64),
  })
  .strict();
export async function classifierAccuracy(query: unknown) {
  const input = classifierHistoryQuery.parse(query),
    filter = createHash('sha256')
      .update(JSON.stringify([input.kind ?? null, input.from ?? null, input.to ?? null]))
      .digest('hex');
  let cursor: z.infer<typeof cursorSchema> | null = null;
  if (input.cursor) {
    try {
      cursor = cursorSchema.parse(
        JSON.parse(Buffer.from(input.cursor, 'base64url').toString('utf8')),
      );
    } catch {
      throw new AppError(400, 'INVALID_CURSOR', 'Invalid classifier history cursor.');
    }
    if (cursor.filter !== filter)
      throw new AppError(400, 'INVALID_CURSOR', 'Classifier history filters changed.');
  }
  const where: Prisma.ClassifierEvaluationWhereInput = {
    origin: classifierOrigin(),
    ...(classifierOrigin() === 'real' ? { NOT: { id: { startsWith: 'fixture-' } } } : {}),
    ...(input.kind ? { kind: input.kind } : {}),
    createdAt: {
      ...(input.from ? { gte: new Date(input.from) } : {}),
      ...(input.to ? { lt: new Date(Date.parse(input.to) + 86400000) } : {}),
    },
    ...(cursor
      ? {
          OR: [
            { createdAt: { lt: new Date(cursor.createdAt) } },
            { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
          ],
        }
      : {}),
  };
  const key = createHash('sha256').update(JSON.stringify(input)).digest('hex'),
    loaded = await snapshot('history:' + key, historySnapshotSchema, async () => {
      const rows = await db.classifierEvaluation.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: input.limit + 1,
        }),
        page = rows.slice(0, input.limit),
        last = page.at(-1);
      return {
        evaluations: page.map((row) => {
          const { modelVersion, ...metrics } = storedEvaluationMetrics.parse(row.metrics),
            decision = classifierEvaluation.shape.decision.parse(row.decision);
          return classifierEvaluation.parse({
            ...metrics,
            id: row.id,
            kind: row.kind,
            mode: row.mode,
            status: row.status,
            decision,
            decisionText: classifierDecisionTexts[decision],
            modelVersion,
            createdAt: row.createdAt.toISOString(),
            corpusHash: row.corpusHash,
          });
        }),
        nextCursor:
          rows.length > input.limit && last
            ? Buffer.from(
                JSON.stringify({ id: last.id, createdAt: last.createdAt.toISOString(), filter }),
              ).toString('base64url')
            : null,
        notice: classifierNotice,
      };
    });
  return classifierHistory.parse({
    ...loaded.value,
    updatedAt: loaded.updatedAt,
    stale: loaded.stale,
  });
}
