import { z } from 'zod';
import { isDeepStrictEqual } from 'node:util';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { acquireJobLease, releaseJobLease } from '../job-leases.js';
import { classifierMetrics, classifierDecision } from '../../api/classifier-types.js';
import {
  reviewedCorpus,
  examplesForKind,
  classifierOrigin,
  exampleInclude,
  approvalHash,
  eligibleSnapshot,
} from './data.js';
import { evaluateClassifier } from './evaluate.js';
import { classifierVersion } from './rules.js';
import { assertClassifierEnabled } from './policy.js';

export const storedEvaluationMetrics = classifierMetrics.extend({
  modelVersion: z.string().nullable(),
});
export async function updateClassifiers(mode: 'evaluate' | 'train' = 'train') {
  await assertClassifierEnabled();
  const lease = await acquireJobLease('classifier-model-update');
  if (!lease) throw new AppError(503, 'CLASSIFIER_BUSY', 'Classifier update is already running.');
  try {
    const corpus = await reviewedCorpus();
    const results = [];
    for (const kind of ['category', 'location'] as const) {
      const evaluated = evaluateClassifier(
        await examplesForKind(corpus.rows, kind),
        kind,
        classifierOrigin(),
      );
      await assertClassifierEnabled();
      results.push(
        await databaseWrite(() =>
          db.$transaction(
            async (tx) => {
              if (
                !(await tx.jobLease.findFirst({
                  where: { ...lease, expiresAt: { gt: new Date() } },
                }))
              )
                throw new AppError(503, 'CLASSIFIER_BUSY', 'Classifier update lease expired.');
              const ids = evaluated.rows.map((row) => row.id),
                current = await tx.classifierExample.findMany({
                  where: { id: { in: ids } },
                  include: exampleInclude,
                }),
                byId = new Map(current.map((row) => [row.id, row])),
                changed = evaluated.rows.some((row) => {
                  const live = byId.get(row.id);
                  return !live || !eligibleSnapshot(live) || approvalHash(live) !== row.contentHash;
                });
              let decision: z.infer<typeof classifierDecision> = changed
                ? 'LABELS_CHANGED'
                : (evaluated.decision ?? (mode === 'train' ? 'ACTIVATED' : 'WOULD_ACTIVATE'));
              const version =
                evaluated.rows.length && evaluated.model.rules.length
                  ? classifierVersion(evaluated.model, evaluated.corpusHash)
                  : null;
              let modelId: string | null = null;
              if (version && !changed) {
                const model = await tx.classifierModel.upsert({
                  where: { version },
                  create: {
                    version,
                    origin: classifierOrigin(),
                    kind,
                    baselineVersion: evaluated.model.baselineVersion,
                    payload: evaluated.model,
                    metrics: evaluated.metrics,
                    expectedExamples: ids.length,
                    corpusHash: evaluated.corpusHash,
                    examples: {
                      create: evaluated.rows.map((row) => ({
                        exampleId: row.id,
                        contentHash: row.contentHash,
                      })),
                    },
                  },
                  update: {},
                });
                const links = await tx.classifierModelExample.findMany({
                  where: { modelId: model.id },
                });
                if (
                  model.origin !== classifierOrigin() ||
                  model.kind !== kind ||
                  model.corpusHash !== evaluated.corpusHash ||
                  model.expectedExamples !== ids.length ||
                  classifierVersion(evaluated.model, model.corpusHash) !== model.version ||
                  !isDeepStrictEqual(model.payload, evaluated.model) ||
                  !isDeepStrictEqual(model.metrics, evaluated.metrics) ||
                  links.length !== ids.length ||
                  links.some(
                    (link) =>
                      !evaluated.rows.some(
                        (row) => row.id === link.exampleId && row.contentHash === link.contentHash,
                      ),
                  )
                ) {
                  decision = 'LABELS_CHANGED';
                } else modelId = model.id;
                if (decision === 'ACTIVATED') {
                  const key = { origin: classifierOrigin(), kind },
                    old = await tx.classifierHead.findUnique({ where: { origin_kind: key } });
                  if (old?.modelId === model.id) decision = 'UNCHANGED';
                  else
                    await tx.classifierHead.upsert({
                      where: { origin_kind: key },
                      create: { ...key, modelId: model.id, revision: 1 },
                      update: { modelId: model.id, revision: { increment: 1 } },
                    });
                }
              }
              const status =
                decision === 'ACTIVATED'
                  ? 'activated'
                  : decision === 'UNCHANGED'
                    ? 'retained'
                    : decision.startsWith('INSUFFICIENT_')
                      ? 'insufficient_data'
                      : decision === 'WOULD_ACTIVATE'
                        ? 'evaluated'
                        : 'rejected';
              const result = await tx.classifierEvaluation.create({
                data: {
                  origin: classifierOrigin(),
                  kind,
                  mode,
                  status,
                  decision,
                  modelId,
                  corpusHash: evaluated.corpusHash,
                  metrics: {
                    ...evaluated.metrics,
                    modelVersion: decision === 'LABELS_CHANGED' ? null : version,
                  },
                },
              });
              await tx.apiCache.deleteMany({ where: { key: { startsWith: 'classifiers:v25:' } } });
              return { id: result.id, kind, status, decision };
            },
            { timeout: 30000, maxWait: 30000 },
          ),
        ),
      );
    }
    await pruneClassifierHistory();
    return results;
  } finally {
    await releaseJobLease(lease);
  }
}
export async function pruneClassifierHistory() {
  const before = new Date(Date.now() - 52 * 7 * 86400000);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.classifierEvaluation.deleteMany({
        where: { origin: classifierOrigin(), createdAt: { lt: before } },
      });
      await tx.classifierModel.deleteMany({
        where: {
          origin: classifierOrigin(),
          createdAt: { lt: before },
          heads: { none: {} },
          categoryArticles: { none: {} },
          locationArticles: { none: {} },
        },
      });
    }),
  );
}
