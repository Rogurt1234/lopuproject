import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { dataMeta, dataOrigin } from '../../lib/data.js';
import { reminderInput, reminderPatch, reminderScheduleSchema } from '../../api/household-types.js';
import { householdWrite } from './access.js';
import { reminderDto } from './dto.js';
import { householdChanged } from './stream.js';
import { nextReminderAt } from './recurrence.js';
import { deliverNotification } from '../delivery.js';
import { publishStream } from '../stream.js';
import { serializeNotification } from '../notifications.js';
export async function saveReminder(
  userId: string,
  householdId: string,
  input: z.input<typeof reminderInput> | z.input<typeof reminderPatch>,
  id?: string,
) {
  const row = await householdWrite(userId, householdId, false, async (tx) => {
    if (!id) {
      const body = reminderInput.parse(input);
      if ((await tx.householdReminder.count({ where: { householdId } })) >= 100)
        throw new AppError(409, 'HOUSEHOLD_LIMIT', 'A shared space supports 100 reminders.');
      return tx.householdReminder.create({
        data: {
          ...body,
          householdId,
          authorId: userId,
          nextAt: body.enabled ? nextReminderAt(body.schedule, new Date(Date.now() - 1000)) : null,
        },
      });
    }
    const body = reminderPatch.parse(input),
      previous = await tx.householdReminder.findFirst({ where: { id, householdId } });
    if (!previous) throw new AppError(404, 'HOUSEHOLD_CONTENT_NOT_FOUND', 'Reminder not found.');
    const schedule = body.schedule ?? reminderScheduleSchema.parse(previous.schedule),
      enabled = body.enabled ?? previous.enabled,
      nextAt =
        body.schedule !== undefined || body.enabled !== undefined
          ? enabled
            ? nextReminderAt(schedule, new Date(Date.now() - 1000))
            : null
          : previous.nextAt;
    const { version, ...patch } = body;
    if (
      !(
        await tx.householdReminder.updateMany({
          where: { id, householdId, version },
          data: { ...patch, nextAt, version: { increment: 1 }, lastError: null },
        })
      ).count
    )
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        'This reminder changed; reload it before retrying.',
      );
    return tx.householdReminder.findUniqueOrThrow({ where: { id } });
  });
  await householdChanged(householdId, 'reminder', row.id);
  return { reminder: reminderDto(row), ...dataMeta() };
}
export async function deleteReminder(userId: string, householdId: string, id: string) {
  await householdWrite(userId, householdId, false, async (tx) => {
    if (!(await tx.householdReminder.deleteMany({ where: { id, householdId } })).count)
      throw new AppError(404, 'HOUSEHOLD_CONTENT_NOT_FOUND', 'Reminder not found.');
  });
  await householdChanged(householdId, 'reminder', id);
}
export async function readHouseholdNotice(userId: string, householdId: string, id: string) {
  await householdWrite(userId, householdId, false, async (tx) => {
    if (
      !(
        await tx.householdNotice.updateMany({
          where: { id, householdId },
          data: { readAt: new Date() },
        })
      ).count
    )
      throw new AppError(404, 'HOUSEHOLD_CONTENT_NOT_FOUND', 'Notice not found.');
  });
  await householdChanged(householdId, 'notice', id);
}
export async function evaluateReminders(now = new Date()) {
  const rows = await db.householdReminder.findMany({
    where: { enabled: true, nextAt: { lte: now }, household: dataOrigin() },
    orderBy: { nextAt: 'asc' },
    take: 500,
  });
  for (const initial of rows) {
    const notifications = await databaseWrite(() =>
      db.$transaction(async (tx) => {
        await tx.household.updateMany({
          where: { id: initial.householdId },
          data: { updatedAt: now },
        });
        const row = await tx.householdReminder.findFirst({
          where: { id: initial.id, enabled: true, nextAt: { lte: now } },
        });
        if (!row?.nextAt) return [];
        const schedule = reminderScheduleSchema.parse(row.schedule),
          cutoff = new Date(+now - 86400000);
        let scheduled = row.nextAt,
          missed = false;
        if (scheduled < cutoff) {
          missed = true;
          const next = nextReminderAt(schedule, new Date(+cutoff - 1));
          if (!next || next > now) {
            await tx.householdReminder.update({
              where: { id: row.id },
              data: { nextAt: next, lastError: 'MISSED_WHILE_OFFLINE', enabled: next !== null },
            });
            return [];
          }
          scheduled = next;
        }
        const members = await tx.householdMember.findMany({
            where: { householdId: row.householdId },
            select: { userId: true },
          }),
          created = [];
        let lastTriggeredAt: Date | null = null;
        for (let count = 0; scheduled <= now && count < 3; count++) {
          const duplicate = await tx.householdNotice.findUnique({
            where: { reminderId_scheduledFor: { reminderId: row.id, scheduledFor: scheduled } },
          });
          if (!duplicate) {
            const notice = await tx.householdNotice.create({
              data: {
                householdId: row.householdId,
                reminderId: row.id,
                title: row.title,
                scheduledFor: scheduled,
                late: +now - +scheduled > 60000,
              },
            });
            for (const { userId } of members)
              created.push(
                await tx.notification.create({
                  data: {
                    userId,
                    type: 'reminder',
                    deliveryDate: scheduled.toISOString().slice(0, 10),
                    title: row.title,
                    body: row.title,
                    householdNoticeId: notice.id,
                    data: {
                      householdId: row.householdId,
                      reminderId: row.id,
                      scheduledFor: scheduled.toISOString(),
                    },
                  },
                }),
              );
          }
          lastTriggeredAt = scheduled;
          const next = nextReminderAt(schedule, scheduled);
          if (!next) {
            scheduled = new Date(8640000000000000);
            break;
          }
          scheduled = next;
        }
        await tx.householdReminder.update({
          where: { id: row.id },
          data: {
            nextAt: +scheduled === 8640000000000000 ? null : scheduled,
            enabled: +scheduled !== 8640000000000000,
            lastTriggeredAt,
            lastError: missed ? 'MISSED_WHILE_OFFLINE' : null,
          },
        });
        return created;
      }),
    );
    if (notifications.length) {
      await householdChanged(initial.householdId, 'notice', notifications[0]!.householdNoticeId!);
      for (const notification of notifications) {
        await publishStream(
          'alert.triggered',
          { ruleId: initial.id, notification: serializeNotification(notification), ...dataMeta() },
          undefined,
          'real',
          notification.userId,
        );
        await deliverNotification(notification);
      }
    }
  }
}
