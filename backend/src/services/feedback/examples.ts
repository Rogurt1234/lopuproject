import { createHash } from 'node:crypto';
import { Prisma, type ClassifierExample } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import {
  classifierLabelInput,
  classifierExampleCoreSchema,
  classifierExampleSchema,
  classifierExamplesQuery,
} from '../../api/feedback-types.js';
import { metadata, pageRows, requireCurrentAdmin } from '../admin/common.js';
import { finishAdminAudit } from '../admin/audit.js';
import { dataOrigin } from '../../lib/data.js';
import { assertFeatureRule } from '../flags/index.js';

export const articleContentHash = (language: string, title: string, summary: string) =>
  createHash('sha256')
    .update(language + '\0' + title + '\0' + summary)
    .digest('hex');
const include = {
  article: {
    select: {
      title: true,
      summary: true,
      source: { select: { language: true } },
      story: { select: { curation: { select: { mode: true, expiresAt: true } } } },
    },
  },
} satisfies Prisma.ClassifierExampleInclude;
type ExampleRow = Prisma.ClassifierExampleGetPayload<{ include: typeof include }>;
export const classifierExampleCore = (row: ClassifierExample) =>
  classifierExampleCoreSchema.parse({
    id: row.id,
    feedbackId: row.feedbackId,
    articleId: row.articleId,
    kind: row.kind,
    category: row.category,
    countryIso2: row.countryIso2,
    location: row.location,
    language: row.language,
    contentHash: row.contentHash,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
export const classifierExampleDto = (row: ExampleRow) => {
  const hidden =
    row.article.story?.curation?.mode === 'hide' &&
    row.article.story.curation.expiresAt > new Date();
  return classifierExampleSchema.parse({
    ...classifierExampleCore(row),
    title: row.title,
    summary: row.summary,
    current:
      !hidden &&
      row.contentHash ===
        articleContentHash(row.article.source.language, row.article.title, row.article.summary),
  });
};
const exampleOrigin = () => 'real';
export async function labelFeedback(actorId: string, id: string, value: unknown, auditId?: string) {
  await assertFeatureRule('data.news');
  const input = classifierLabelInput.parse(value);
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      const report = await tx.feedbackReport.findUnique({ where: { id } });
      if (!report) throw new AppError(404, 'FEEDBACK_NOT_FOUND', 'Report not found.');
      if ('clear' in input) {
        await tx.classifierExample.deleteMany({
          where: { feedbackId: id, origin: exampleOrigin() },
        });
        await finishAdminAudit(tx, auditId, 200);
        return null;
      }
      const article = await tx.article.findFirst({
        where: { id: input.articleId, ...dataOrigin() },
        include: { source: { select: { language: true } } },
      });
      const event =
        report.itemType === 'event'
          ? await tx.worldEvent.findUnique({
              where: { id: report.itemId },
              select: { storyId: true },
            })
          : null;
      const supported =
        article &&
        ((report.itemType === 'article' && report.itemId === article.id) ||
          (event && event.storyId === article.storyId));
      if (!supported)
        throw new AppError(
          409,
          'FEEDBACK_LABEL_UNSUPPORTED',
          'The correction must refer to an article in the reported item.',
        );
      const correction = input.correction;
      if (
        correction.kind === 'location' &&
        !(await tx.gazetteerCountry.findUnique({
          where: { iso2: correction.countryIso2 },
          select: { iso2: true },
        }))
      )
        throw new AppError(
          400,
          'FEEDBACK_CONTEXT_INVALID',
          'Feedback source or country is unknown.',
        );
      const data = {
        articleId: article.id,
        origin: exampleOrigin(),
        kind: correction.kind,
        category: correction.kind === 'category' ? correction.category : null,
        countryIso2: correction.kind === 'location' ? correction.countryIso2 : null,
        location:
          correction.kind === 'location' && correction.location
            ? correction.location
            : Prisma.DbNull,
        language: article.source.language,
        title: article.title,
        summary: article.summary,
        contentHash: articleContentHash(article.source.language, article.title, article.summary),
      };
      const result = await tx.classifierExample.upsert({
        where: { feedbackId: id },
        create: { feedbackId: id, ...data },
        update: data,
        include,
      });
      await tx.feedbackReport.update({ where: { id }, data: { status: 'reviewed' } });
      await finishAdminAudit(tx, auditId, 200);
      return result;
    }),
  );
  return { example: row ? classifierExampleDto(row) : null, ...metadata() };
}
export async function classifierExamples(value: unknown) {
  await assertFeatureRule('data.news');
  const query = classifierExamplesQuery.parse(value),
    origin = exampleOrigin(),
    cursor = query.cursor
      ? await db.classifierExample.findFirst({
          where: { id: query.cursor, origin, article: dataOrigin() },
        })
      : null;
  if (query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown classifier example cursor.');
  const rows = await db.classifierExample.findMany({
      where: {
        origin,
        article: dataOrigin(),
        ...(query.feedbackId ? { feedbackId: query.feedbackId } : {}),
        ...(query.kind ? { kind: query.kind } : {}),
        ...(cursor
          ? {
              OR: [
                { updatedAt: { lt: cursor.updatedAt } },
                { updatedAt: cursor.updatedAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      include,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    }),
    page = pageRows(rows, query.limit, (row) => row.id);
  return {
    examples: page.rows.map(classifierExampleDto),
    nextCursor: page.nextCursor,
    ...metadata(),
  };
}
