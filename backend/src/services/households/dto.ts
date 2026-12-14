import type {
  Household,
  HouseholdInvite,
  HouseholdNote,
  HouseholdReminder,
  HouseholdNotice,
  SharedList,
  SharedItem,
} from '@prisma/client';
import {
  householdSchema,
  householdInviteSchema,
  sharedListSchema,
  sharedItemSchema,
  householdNoteSchema,
  householdReminderSchema,
  householdNoticeSchema,
} from '../../api/household-types.js';
const timestamps = (row: { createdAt: Date; updatedAt: Date }) => ({
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});
export const householdDto = (row: Household, userId: string) =>
  householdSchema.parse({
    id: row.id,
    name: row.name,
    ownerId: row.ownerId,
    role: row.ownerId === userId ? 'owner' : 'member',
    ...timestamps(row),
  });
export const inviteDto = (row: HouseholdInvite) =>
  householdInviteSchema.parse({
    id: row.id,
    email: row.email,
    status: row.acceptedAt
      ? 'accepted'
      : row.revokedAt
        ? 'revoked'
        : +row.expiresAt <= Date.now()
          ? 'expired'
          : 'pending',
    delivery:
      row.sentAt || row.acceptedAt
        ? 'sent'
        : row.revokedAt || +row.expiresAt <= Date.now() || row.attempts >= 5
          ? 'failed'
          : 'queued',
    lastError: row.lastError,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  });
export const itemDto = (row: SharedItem) =>
  sharedItemSchema.parse({
    id: row.id,
    listId: row.listId,
    text: row.text,
    quantity: row.quantity,
    done: row.done,
    version: row.version,
    ...timestamps(row),
  });
export const listDto = (row: SharedList & { items: SharedItem[] }) =>
  sharedListSchema.parse({
    id: row.id,
    householdId: row.householdId,
    name: row.name,
    kind: row.kind,
    version: row.version,
    ...timestamps(row),
    items: row.items.map(itemDto),
  });
export const noteDto = (row: HouseholdNote) =>
  householdNoteSchema.parse({
    id: row.id,
    householdId: row.householdId,
    text: row.text,
    pinned: row.pinned,
    version: row.version,
    ...timestamps(row),
  });
export const reminderDto = (row: HouseholdReminder) =>
  householdReminderSchema.parse({
    id: row.id,
    householdId: row.householdId,
    title: row.title,
    schedule: row.schedule,
    enabled: row.enabled,
    nextAt: row.nextAt?.toISOString() ?? null,
    lastTriggeredAt: row.lastTriggeredAt?.toISOString() ?? null,
    lastError: row.lastError,
    version: row.version,
    ...timestamps(row),
  });
export const noticeDto = (row: HouseholdNotice) =>
  householdNoticeSchema.parse({
    id: row.id,
    householdId: row.householdId,
    reminderId: row.reminderId,
    title: row.title,
    scheduledFor: row.scheduledFor.toISOString(),
    createdAt: row.createdAt.toISOString(),
    readAt: row.readAt?.toISOString() ?? null,
    late: row.late,
  });
