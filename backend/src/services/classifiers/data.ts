import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { NEWS_CATEGORIES, classifyEditorial } from '../../lib/news-categories.js';
import { articleContentHash } from '../feedback/examples.js';
import { geotagArticle } from '../geotagging.js';
import { visibleArticleWhere } from '../admin/curation.js';
import { classifierLanguage, type ReviewedExample } from './rules.js';
import type { ClassifierKind } from '../../api/classifier-types.js';

export const classifierOrigin = () => 'real' as const;
export const exampleInclude = {
  article: {
    select: {
      id: true,
      title: true,
      summary: true,
      origin: true,
      url: true,
      sourceId: true,
      storyId: true,
      firstSeenAt: true,
      source: { select: { active: true, language: true, category: true } },
      story: { select: { curation: { select: { mode: true, expiresAt: true } } } },
    },
  },
  feedback: { select: { status: true } },
} satisfies Prisma.ClassifierExampleInclude;
export type ExampleSnapshot = Prisma.ClassifierExampleGetPayload<{
  include: typeof exampleInclude;
}>;
export const approvalHash = (row: ExampleSnapshot) =>
  createHash('sha256')
    .update(
      JSON.stringify([
        row.id,
        row.contentHash,
        row.kind,
        row.category,
        row.countryIso2,
        row.location,
        row.language,
        row.updatedAt.toISOString(),
      ]),
    )
    .digest('hex');
export function eligibleSnapshot(row: ExampleSnapshot, now = new Date(), current = true) {
  const article = row.article,
    hidden = article.story?.curation;
  if (
    row.origin !== classifierOrigin() ||
    article.origin !== classifierOrigin() ||
    !article.source.active ||
    row.feedback.status !== 'reviewed' ||
    !classifierLanguage(row.language) ||
    +row.updatedAt > +now ||
    +article.firstSeenAt > +now ||
    (hidden?.mode === 'hide' && +hidden.expiresAt > +now)
  )
    return false;
  if (row.id.startsWith('fixture-') || article.id.startsWith('fixture-')) return false;
  if (
    row.kind === 'category'
      ? !NEWS_CATEGORIES.includes(row.category as (typeof NEWS_CATEGORIES)[number])
      : row.kind !== 'location' || !row.countryIso2 || !/^[A-Z]{2}$/.test(row.countryIso2)
  )
    return false;
  if (articleContentHash(row.language, row.title, row.summary) !== row.contentHash) return false;
  return (
    !current ||
    articleContentHash(article.source.language, article.title, article.summary) === row.contentHash
  );
}
export async function reviewedCorpus(now = new Date()) {
  const where: Prisma.ClassifierExampleWhereInput = {
    origin: classifierOrigin(),
    updatedAt: { lte: now },
    feedback: { status: 'reviewed' },
    article: { origin: classifierOrigin(), source: { active: true }, ...visibleArticleWhere() },
  };
  const [reviewed, scanned] = await Promise.all([
    db.classifierExample.count({ where }),
    db.classifierExample.findMany({
      where,
      include: exampleInclude,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: 2000,
    }),
  ]);
  const seen = new Set<string>();
  const rows = scanned.filter((row) => {
    const key = row.articleId + ':' + row.kind;
    if (seen.has(key)) return false;
    seen.add(key);
    return eligibleSnapshot(row, now);
  });
  return {
    rows,
    data: {
      reviewed,
      scanned: scanned.length,
      current: rows.length,
      truncated: reviewed > scanned.length,
    },
  };
}
export async function examplesForKind(rows: readonly ExampleSnapshot[], kind: ClassifierKind) {
  const result: ReviewedExample[] = [];
  for (const row of rows) {
    if (row.kind !== kind) continue;
    const basic = {
      id: row.id,
      group: row.article.storyId ?? row.contentHash,
      updatedAt: row.updatedAt,
      language: row.language,
      title: row.title,
      summary: row.summary,
      contentHash: approvalHash(row),
    };
    if (kind === 'category') {
      const base = classifyEditorial({
        title: row.title,
        summary: row.summary,
        url: row.article.url,
        sourceCategory: row.article.source.category,
      });
      result.push({
        ...basic,
        label: row.category!,
        baselineLabel: base.category,
        baselineConfidence: base.confidence,
        allowedLabels: NEWS_CATEGORIES,
      });
    } else {
      const base = await geotagArticle(row.title, row.summary),
        primary = base.countries.find((country) => country.iso2 === base.primaryCountry);
      result.push({
        ...basic,
        label: row.countryIso2!,
        baselineLabel: base.primaryCountry ?? '',
        baselineConfidence: primary?.confidence ?? 0,
        allowedLabels: base.countries.map((country) => country.iso2),
      });
    }
  }
  return result;
}
