import { z } from 'zod';
import { DateTime, IANAZone } from 'luxon';
import { strict as o, timestamp as t } from './v4-types.js';
export const familyMeta = { updatedAt: t, stale: z.boolean() };
const s = z.string(),
  id = s.min(1).max(150),
  title = s.trim().min(1).max(100),
  version = z.number().int().positive().max(2147483647),
  date = z.iso
    .date()
    .refine(
      (v) =>
        Number(v.slice(0, 4)) >= 2000 &&
        Number(v.slice(0, 4)) <= 2100 &&
        DateTime.fromISO(v).isValid,
    ),
  time = s.regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const familyDateSchema = date;
export const householdSchema = o({
  id: s,
  name: s,
  ownerId: s,
  role: z.enum(['owner', 'member']),
  createdAt: t,
  updatedAt: t,
});
export const householdMemberSchema = o({
  userId: s,
  displayName: s,
  role: z.enum(['owner', 'member']),
  joinedAt: t,
});
export const householdDeviceSchema = o({ id: s, name: s, room: s.nullable(), ownerId: s });
export const householdInviteSchema = o({
  id: s,
  email: z.email(),
  status: z.enum(['pending', 'accepted', 'revoked', 'expired']),
  delivery: z.enum(['queued', 'sent', 'failed']),
  lastError: s.nullable(),
  expiresAt: t,
  createdAt: t,
});
export const sharedItemSchema = o({
  id: s,
  listId: s,
  text: s,
  quantity: s.nullable(),
  done: z.boolean(),
  version,
  createdAt: t,
  updatedAt: t,
});
export const sharedListSchema = o({
  id: s,
  householdId: s,
  name: s,
  kind: z.enum(['todo', 'shopping']),
  version,
  createdAt: t,
  updatedAt: t,
  items: z.array(sharedItemSchema),
});
export const householdNoteSchema = o({
  id: s,
  householdId: s,
  text: s,
  pinned: z.boolean(),
  version,
  createdAt: t,
  updatedAt: t,
});
export const reminderScheduleSchema = o({
  startDate: date,
  time,
  timezone: s.refine((v) => v === 'UTC' || IANAZone.isValidZone(v)),
  repeat: z.enum(['once', 'daily', 'weekly', 'monthly']),
  weekdays: z.array(z.number().int().min(1).max(7)).max(7).default([]),
  monthDay: z.number().int().min(1).max(31).nullable().default(null),
}).superRefine((v, c) => {
  if (new Set(v.weekdays).size !== v.weekdays.length)
    c.addIssue({ code: 'custom', message: 'Weekdays must be unique' });
  if ((v.repeat === 'weekly') !== v.weekdays.length > 0)
    c.addIssue({ code: 'custom', message: 'Only weekly reminders require weekdays' });
  if ((v.repeat === 'monthly') !== (v.monthDay !== null))
    c.addIssue({ code: 'custom', message: 'Only monthly reminders require monthDay' });
});
export const householdReminderSchema = o({
  id: s,
  householdId: s,
  title: s,
  enabled: z.boolean(),
  schedule: reminderScheduleSchema,
  nextAt: t.nullable(),
  lastTriggeredAt: t.nullable(),
  lastError: s.nullable(),
  version,
  createdAt: t,
  updatedAt: t,
});
export const householdNoticeSchema = o({
  id: s,
  householdId: s,
  reminderId: s,
  title: s,
  scheduledFor: t,
  createdAt: t,
  readAt: t.nullable(),
  late: z.boolean(),
});
export const carrierSchema = z.enum(['omniva', 'dpd', 'smartposti']);
export const parcelBookmarkSchema = o({
  id: s,
  ownerId: s,
  householdId: s.nullable(),
  carrier: carrierSchema,
  label: s,
  trackingCode: s,
  trackingUrl: z.url(),
  mode: z.literal('manual'),
  createdAt: t,
});
export const householdSpaceSchema = o({
  household: householdSchema.nullable(),
  lists: z.array(sharedListSchema),
  notes: z.array(householdNoteSchema),
  reminders: z.array(householdReminderSchema),
  notices: z.array(householdNoticeSchema),
  parcels: z.array(parcelBookmarkSchema),
  ...familyMeta,
});
export const householdNameInput = o({ name: title });
export const listInput = o({ name: title, kind: z.enum(['todo', 'shopping']) });
export const listPatch = o({ name: title, version });
export const itemInput = o({
  text: s.trim().min(1).max(240),
  quantity: s.trim().min(1).max(40).optional(),
});
export const itemPatch = o({
  version,
  text: itemInput.shape.text.optional(),
  quantity: s.trim().min(1).max(40).nullable().optional(),
  done: z.boolean().optional(),
});
export const noteInput = o({ text: s.trim().min(1).max(1000), pinned: z.boolean().default(false) });
export const notePatch = o({
  version,
  text: noteInput.shape.text.optional(),
  pinned: z.boolean().optional(),
});
export const reminderInput = o({
  title,
  schedule: reminderScheduleSchema,
  enabled: z.boolean().default(true),
});
export const reminderPatch = o({
  version,
  title: title.optional(),
  schedule: reminderScheduleSchema.optional(),
  enabled: z.boolean().optional(),
});
export const parcelInput = o({
  carrier: carrierSchema,
  label: title,
  trackingCode: s.trim().regex(/^[A-Za-z0-9-]{6,64}$/),
  householdId: id.nullable().optional(),
});
export const screenActionSchema = z.discriminatedUnion('kind', [
  o({ kind: z.literal('item.create'), listId: id, ...itemInput.shape }),
  o({ kind: z.literal('item.update'), listId: id, itemId: id, ...itemPatch.shape }),
  o({ kind: z.literal('item.delete'), listId: id, itemId: id }),
  o({ kind: z.literal('note.create'), ...noteInput.shape }),
  o({ kind: z.literal('note.update'), noteId: id, ...notePatch.shape }),
  o({ kind: z.literal('note.delete'), noteId: id }),
  o({ kind: z.literal('notice.read'), noticeId: id }),
]);
export type ReminderSchedule = z.infer<typeof reminderScheduleSchema>;
export const householdStreamSchemas = {
  'household.updated': o({
    householdId: s,
    resource: z.enum([
      'list',
      'item',
      'note',
      'reminder',
      'notice',
      'member',
      'device',
      'calendar',
      'parcel',
      'deleted',
    ]),
    id: s,
    reset: z.boolean(),
    ...familyMeta,
  }),
  'device.household.updated': o({
    householdId: s,
    resource: z.enum([
      'list',
      'item',
      'note',
      'reminder',
      'notice',
      'member',
      'device',
      'calendar',
      'parcel',
      'deleted',
    ]),
    id: s,
    reset: z.boolean(),
    ...familyMeta,
  }),
  'calendar.updated': o({ connectionId: s, ...familyMeta }),
  'device.agenda.updated': o(familyMeta),
};
