import { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import {
  classifierPayload,
  classifierMetrics,
  type ClassifierPayload,
} from '../../api/classifier-types.js';
import { classifierOrigin, exampleInclude, approvalHash, eligibleSnapshot } from './data.js';
import { baselineVersion, classifierVersion, predictClassifier } from './rules.js';
import { classifierPolicy } from './policy.js';
import {
  NEWS_CATEGORIES,
  type EditorialInput,
  classifyEditorial,
} from '../../lib/news-categories.js';
import type { geotagArticle } from '../geotagging.js';
import { logger } from '../../logger.js';

export const headInclude = {
  model: { include: { examples: { include: { example: { include: exampleInclude } } } } },
} satisfies Prisma.ClassifierHeadInclude;
export type ClassifierHeadRow = Prisma.ClassifierHeadGetPayload<{ include: typeof headInclude }>;
export type UsableClassifier = { id: string; version: string; payload: ClassifierPayload };
export type ClassifierContext = {
  category: UsableClassifier | null;
  location: UsableClassifier | null;
};
export const emptyClassifiers = (): ClassifierContext => ({ category: null, location: null });
export function inspectClassifierHead(row: ClassifierHeadRow) {
  const model = row.model,
    parsed = classifierPayload.safeParse(model?.payload),
    metrics = classifierMetrics.safeParse(model?.metrics);
  if (
    !model ||
    !parsed.success ||
    !metrics.success ||
    model.origin !== classifierOrigin() ||
    row.origin !== classifierOrigin() ||
    model.kind !== row.kind ||
    parsed.data.kind !== row.kind ||
    parsed.data.origin !== classifierOrigin() ||
    (classifierOrigin() === 'real' && model.id.startsWith('fixture-')) ||
    classifierVersion(parsed.data, model.corpusHash) !== model.version
  )
    return { reason: 'NO_VALID_MODEL' as const, usable: null };
  if (
    model.baselineVersion !== baselineVersion(parsed.data.kind) ||
    parsed.data.baselineVersion !== model.baselineVersion
  )
    return { reason: 'BASELINE_CHANGED' as const, usable: null };
  const m = metrics.data;
  if (
    m.trainingSamples < 24 ||
    m.evaluationSamples < 8 ||
    m.controlSamples < 2 ||
    m.improvedPredictions < 3 ||
    m.regressedPredictions ||
    m.candidateAccuracy === null ||
    m.baselineAccuracy === null ||
    m.candidateAccuracy - m.baselineAccuracy < 0.05 ||
    m.ruleCount !== parsed.data.rules.length ||
    m.ruleCount === 0 ||
    m.controlSamples / m.evaluationSamples !== m.baselineAccuracy ||
    (m.controlSamples + m.improvedPredictions - m.regressedPredictions) / m.evaluationSamples !==
      m.candidateAccuracy ||
    m.changedPredictions / m.evaluationSamples !== m.coverage ||
    m.changedPredictions < m.improvedPredictions + m.regressedPredictions ||
    m.changedPredictions > m.evaluationSamples ||
    m.trainingGroups > m.trainingSamples ||
    m.evaluationGroups > m.evaluationSamples ||
    model.expectedExamples !== m.trainingSamples + m.evaluationSamples
  )
    return { reason: 'NO_VALID_MODEL' as const, usable: null };
  if (
    model.examples.length !== model.expectedExamples ||
    model.examples.some(
      (link) =>
        link.example.kind !== model.kind ||
        !eligibleSnapshot(link.example, new Date(), false) ||
        approvalHash(link.example) !== link.contentHash,
    )
  )
    return { reason: 'LABELS_CHANGED' as const, usable: null };
  return { reason: null, usable: { id: model.id, version: model.version, payload: parsed.data } };
}
export async function classifierHeads(
  client: Pick<Prisma.TransactionClient, 'classifierHead'> = db,
) {
  return client.classifierHead.findMany({
    where: { origin: classifierOrigin() },
    include: headInclude,
  });
}
export async function loadClassifierContext(): Promise<ClassifierContext> {
  try {
    if (!(await classifierPolicy()).enabled) return emptyClassifiers();
    const result = emptyClassifiers();
    for (const row of await classifierHeads()) {
      if (row.kind !== 'category' && row.kind !== 'location') continue;
      result[row.kind] = inspectClassifierHead(row).usable;
    }
    return result;
  } catch (error) {
    logger.warn({ err: error }, 'Learned classifiers unavailable; static rules retained');
    return emptyClassifiers();
  }
}
export async function recheckClassifierContext(
  tx: Prisma.TransactionClient,
  expected: ClassifierContext,
) {
  if (!expected.category && !expected.location) return expected;
  const result = emptyClassifiers();
  for (const row of await classifierHeads(tx)) {
    if (row.kind !== 'category' && row.kind !== 'location') continue;
    const current = inspectClassifierHead(row).usable;
    if (current?.id === expected[row.kind]?.id) result[row.kind] = current;
  }
  return result;
}
export function categoryWithClassifier(
  input: EditorialInput,
  language: string,
  model: UsableClassifier | null,
) {
  const base = classifyEditorial(input),
    prediction = model
      ? predictClassifier(
          {
            title: input.title,
            summary: input.summary ?? '',
            language,
            baselineLabel: base.category,
            baselineConfidence: base.confidence,
            allowedLabels: NEWS_CATEGORIES,
          },
          model.payload,
        )
      : null;
  return {
    category: prediction?.applied ? prediction.label : base.category,
    baseline: base.category,
    modelId: prediction?.applied ? model!.id : null,
  };
}
type Geography = Awaited<ReturnType<typeof geotagArticle>>;
export function geographyWithClassifier(
  base: Geography,
  title: string,
  summary: string,
  language: string,
  model: UsableClassifier | null,
  countries: ReadonlyMap<string, { nameEn: string; lat: number; lon: number }>,
) {
  const primary = base.countries.find((row) => row.iso2 === base.primaryCountry),
    prediction = model
      ? predictClassifier(
          {
            title,
            summary,
            language,
            baselineLabel: base.primaryCountry ?? '',
            baselineConfidence: primary?.confidence ?? 0,
            allowedLabels: base.countries.map((row) => row.iso2),
          },
          model.payload,
        )
      : null,
    place = prediction?.applied ? countries.get(prediction.label) : undefined;
  if (!place || !prediction) return { geo: base, modelId: null };
  const ordered = [...base.countries].sort(
    (a, b) => Number(b.iso2 === prediction.label) - Number(a.iso2 === prediction.label),
  );
  return {
    geo: {
      countries: ordered,
      primaryCountry: prediction.label,
      mentionedCountries: ordered.filter((row) => row.iso2 !== prediction.label),
      location: { name: place.nameEn, lat: place.lat, lon: place.lon },
    },
    modelId: model!.id,
  };
}
export async function classifierCountries(context: ClassifierContext) {
  return new Map(
    context.location
      ? (
          await db.gazetteerCountry.findMany({
            select: { iso2: true, nameEn: true, lat: true, lon: true },
          })
        ).map((country) => [country.iso2, country])
      : [],
  );
}
export async function persistClassifierTrace(
  tx: Prisma.TransactionClient,
  articleId: string,
  data: {
    categoryModelId: string | null;
    locationModelId: string | null;
    baselineCategory: string;
    baselineCountry: string | null;
  },
) {
  if (!data.categoryModelId && !data.locationModelId) {
    await tx.articleClassification.deleteMany({ where: { articleId } });
    return;
  }
  await tx.articleClassification.upsert({
    where: { articleId },
    create: { articleId, ...data },
    update: data,
  });
}
