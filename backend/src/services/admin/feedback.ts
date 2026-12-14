import type { FeedbackReport } from '@prisma/client';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { feedbackSchema, feedbackStatusSchema, pageQuery } from '../../api/admin-types.js';
import { AppError } from '../../lib/errors.js';
import { metadata, dateCursor, pageRows, requireCurrentAdmin } from './common.js';
import { finishAdminAudit } from './audit.js';

export const feedbackDto = (row: FeedbackReport) =>
  feedbackSchema.parse({
    id: row.id,
    reporterKind: row.reporterKind,
    itemType: row.itemType,
    itemId: row.itemId,
    issue: row.issue,
    comment: row.comment,
    context: row.context,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
export async function feedbackInbox(value: unknown) {
  const query = z
    .object({ ...pageQuery, status: feedbackStatusSchema.optional() })
    .strict()
    .parse(value);
  const cursor = query.cursor
    ? await db.feedbackReport.findUnique({ where: { id: query.cursor } })
    : null;
  if (query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown feedback cursor.');
  const rows = await db.feedbackReport.findMany({
    where: { ...(query.status ? { status: query.status } : {}), ...dateCursor(cursor) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
  });
  const page = pageRows(rows, query.limit, (row) => row.id);
  return { items: page.rows.map(feedbackDto), nextCursor: page.nextCursor, ...metadata() };
}
export async function reviewFeedback(
  actorId: string,
  id: string,
  status: unknown,
  auditId?: string,
) {
  const parsed = feedbackStatusSchema.parse(status);
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await requireCurrentAdmin(tx, actorId);
      if (!(await tx.feedbackReport.findUnique({ where: { id }, select: { id: true } })))
        throw new AppError(404, 'FEEDBACK_NOT_FOUND', 'Report not found.');
      const result = await tx.feedbackReport.update({ where: { id }, data: { status: parsed } });
      await finishAdminAudit(tx, auditId, 200);
      return result;
    }),
  );
  return { feedback: feedbackDto(row), ...metadata() };
}
