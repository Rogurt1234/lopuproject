import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { feedbackSubmissionSchema, feedbackHistoryQuery } from '../../api/feedback-types.js';
import { AppError } from '../../lib/errors.js';
import { feedbackDto } from '../admin/feedback.js';
import { dateCursor, pageRows, metadata } from '../admin/common.js';
import { tokenHash } from '../account-security.js';
import { dataOrigin } from '../../lib/data.js';
import { lockAccountAdministration } from '../../db/administration-lock.js';

type Submission = ReturnType<typeof feedbackSubmissionSchema.parse>;
export type FeedbackActor = { userId: string; device?: { id: string; generation: number } };
const coreSources = new Set([
  'weather',
  'electricity',
  'currency',
  'transport',
  'forecast.service',
]);
async function sourceExists(tx: Prisma.TransactionClient, id: string) {
  if (coreSources.has(id)) return true;
  const [news, source, upstream] = await Promise.all([
    tx.newsSource.findUnique({ where: { id }, select: { id: true } }),
    tx.dataSourceState.findUnique({ where: { id }, select: { id: true } }),
    tx.upstreamStatus.findUnique({ where: { name: id }, select: { name: true } }),
  ]);
  return Boolean(news || source || upstream);
}
async function validateItem(tx: Prisma.TransactionClient, input: Submission) {
  let exists: boolean;
  switch (input.itemType) {
    case 'article':
      exists = Boolean(
        await tx.article.findFirst({
          where: { id: input.itemId, ...dataOrigin() },
          select: { id: true },
        }),
      );
      break;
    case 'event':
      exists = Boolean(
        await tx.worldEvent.findUnique({ where: { id: input.itemId }, select: { id: true } }),
      );
      break;
    case 'weather':
      exists = Boolean(
        await tx.city.findUnique({ where: { id: input.itemId }, select: { id: true } }),
      );
      break;
    case 'market':
      exists = Boolean(
        await tx.instrument.findUnique({
          where: { symbol: input.itemId.toUpperCase() },
          select: { symbol: true },
        }),
      );
      break;
    case 'transport':
      exists = Boolean(
        await tx.transportStop.findUnique({ where: { id: input.itemId }, select: { id: true } }),
      );
      break;
    case 'source':
      exists = await sourceExists(tx, input.itemId);
      break;
    case 'electricity': {
      const stamp = Date.parse(input.itemId);
      exists =
        Number.isFinite(stamp) &&
        Boolean(
          await tx.electricityPrice.findUnique({
            where: { area_from: { area: 'ee', from: new Date(stamp) } },
            select: { id: true },
          }),
        );
      break;
    }
    case 'other':
      exists = true;
      break;
  }
  if (!exists)
    throw new AppError(404, 'FEEDBACK_ITEM_NOT_FOUND', 'The reported item was not found.');
  if (input.context.sourceId && !(await sourceExists(tx, input.context.sourceId)))
    throw new AppError(400, 'FEEDBACK_CONTEXT_INVALID', 'Feedback source or country is unknown.');
  if (
    input.context.expectedCountry &&
    !(await tx.gazetteerCountry.findUnique({
      where: { iso2: input.context.expectedCountry },
      select: { iso2: true },
    }))
  )
    throw new AppError(400, 'FEEDBACK_CONTEXT_INVALID', 'Feedback source or country is unknown.');
}
export async function submitFeedback(actor: FeedbackActor, value: unknown) {
  const input = feedbackSubmissionSchema.parse(value),
    namespace = actor.device
      ? 'device:' + actor.device.id + ':' + actor.device.generation
      : 'user:' + actor.userId,
    requestKey = tokenHash('feedback\0' + namespace + '\0' + input.requestId),
    requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      if (
        !(await tx.user.findFirst({
          where: { id: actor.userId, disabledAt: null },
          select: { id: true },
        }))
      )
        throw new AppError(403, 'ACCOUNT_DISABLED', 'The account is disabled.');
      if (
        actor.device &&
        !(
          await tx.device.updateMany({
            where: {
              id: actor.device.id,
              generation: actor.device.generation,
              ownerId: actor.userId,
            },
            data: { generation: actor.device.generation },
          })
        ).count
      )
        throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
      const old = await tx.feedbackReport.findUnique({ where: { requestKey } });
      if (old) {
        if (old.requestHash !== requestHash)
          throw new AppError(
            409,
            'FEEDBACK_IDEMPOTENCY_CONFLICT',
            'The request id was used for a different report.',
          );
        return old;
      }
      await validateItem(tx, input);
      const { requestId: _requestId, ...report } = input;
      const data = {
        ...report,
        requestKey,
        requestHash,
        reporterKind: actor.device ? 'device' : 'user',
        reporterUserId: actor.userId,
        reporterDeviceId: actor.device?.id ?? null,
        generation: actor.device?.generation ?? null,
      };
      const stored = await tx.feedbackReport.upsert({
        where: { requestKey },
        create: data,
        update: {},
      });
      if (stored.requestHash !== requestHash)
        throw new AppError(
          409,
          'FEEDBACK_IDEMPOTENCY_CONFLICT',
          'The request id was used for a different report.',
        );
      return stored;
    }),
  );
  return { feedback: feedbackDto(row), ...metadata() };
}
export async function ownFeedback(userId: string, value: unknown) {
  const query = feedbackHistoryQuery.parse(value),
    cursor = query.cursor
      ? await db.feedbackReport.findFirst({ where: { id: query.cursor, reporterUserId: userId } })
      : null;
  if (query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown feedback cursor.');
  const rows = await db.feedbackReport.findMany({
      where: { reporterUserId: userId, ...dateCursor(cursor) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    }),
    page = pageRows(rows, query.limit, (row) => row.id);
  return { items: page.rows.map(feedbackDto), nextCursor: page.nextCursor, ...metadata() };
}
