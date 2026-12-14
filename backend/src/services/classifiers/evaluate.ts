import { createHash } from 'node:crypto';
import {
  type ClassifierKind,
  type ClassifierMetrics,
  type ClassifierDecision,
} from '../../api/classifier-types.js';
import {
  learnRules,
  predictClassifier,
  type ReviewedExample,
  type ClassifierFeatures,
} from './rules.js';

export function splitClassifierExamples(rows: readonly ReviewedExample[]) {
  const latest = new Map<string, number>();
  for (const row of rows)
    latest.set(row.group, Math.max(latest.get(row.group) ?? 0, +row.updatedAt));
  const groups = [...latest].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)),
    cut = Math.floor(groups.length * 0.75),
    trainGroups = new Set(groups.slice(0, cut).map((row) => row[0]));
  return {
    train: rows.filter((row) => trainGroups.has(row.group)),
    test: rows.filter((row) => !trainGroups.has(row.group)),
  };
}
export function evaluateClassifier(
  rows: readonly ReviewedExample[],
  kind: ClassifierKind,
  origin: 'real' | 'fixture',
) {
  const { train, test } = splitClassifierExamples(rows),
    model = learnRules(train, kind, origin);
  let baselineCorrect = 0,
    candidateCorrect = 0,
    changed = 0,
    improved = 0,
    regressed = 0;
  for (const row of test) {
    const features: ClassifierFeatures = {
        language: row.language,
        title: row.title,
        summary: row.summary,
        baselineLabel: row.baselineLabel,
        baselineConfidence: row.baselineConfidence,
        allowedLabels: row.allowedLabels,
      },
      predicted = predictClassifier(features, model),
      base = row.baselineLabel === row.label,
      correct = predicted.label === row.label;
    if (base) baselineCorrect++;
    if (correct) candidateCorrect++;
    if (predicted.applied) changed++;
    if (!base && correct) improved++;
    if (base && !correct) regressed++;
  }
  const metrics: ClassifierMetrics = {
    trainingSamples: train.length,
    evaluationSamples: test.length,
    trainingGroups: new Set(train.map((row) => row.group)).size,
    evaluationGroups: new Set(test.map((row) => row.group)).size,
    controlSamples: baselineCorrect,
    baselineAccuracy: test.length ? baselineCorrect / test.length : null,
    candidateAccuracy: test.length ? candidateCorrect / test.length : null,
    coverage: test.length ? changed / test.length : null,
    changedPredictions: changed,
    improvedPredictions: improved,
    regressedPredictions: regressed,
    ruleCount: model.rules.length,
  };
  const decision: ClassifierDecision | null =
    train.length < 24 || test.length < 8
      ? 'INSUFFICIENT_LABELS'
      : baselineCorrect < 2
        ? 'INSUFFICIENT_CONTROLS'
        : !model.rules.length
          ? 'NO_RULES'
          : regressed
            ? 'REGRESSION'
            : improved < 3 || candidateCorrect / test.length - baselineCorrect / test.length < 0.05
              ? 'NO_IMPROVEMENT'
              : null;
  const corpusHash = createHash('sha256')
    .update(
      JSON.stringify(
        [...rows]
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .map((row) => [
            row.id,
            row.contentHash,
            row.label,
            row.group,
            row.updatedAt.toISOString(),
            row.baselineLabel,
            row.baselineConfidence,
            row.allowedLabels,
          ]),
      ),
    )
    .digest('hex');
  return { model, metrics, decision, corpusHash, rows };
}
