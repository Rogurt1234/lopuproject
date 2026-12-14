import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { familyMeta, familyDateSchema } from './household-types.js';
const s = z.string(),
  nullable = s.nullable(),
  color = s.regex(/^#[a-fA-F0-9]{6}$/),
  name = s.trim().min(1).max(100),
  id = s.min(1).max(150);
export const calendarKindSchema = z.enum(['google', 'outlook', 'ics']);
export const wallPrivacySchema = z.enum(['full', 'title_only', 'busy_only', 'hidden']);
export const calendarSettingsSchema = o({
  name,
  color,
  householdId: id.nullable().default(null),
  displayOnDevices: z.boolean().default(false),
  wallPrivacy: wallPrivacySchema.default('title_only'),
  enabled: z.boolean().default(true),
});
export const calendarIcsInput = o({ ...calendarSettingsSchema.shape, url: z.url().max(4096) });
export const calendarPatch = o({
  name: name.optional(),
  color: color.optional(),
  householdId: id.nullable().optional(),
  displayOnDevices: z.boolean().optional(),
  wallPrivacy: wallPrivacySchema.optional(),
  enabled: z.boolean().optional(),
});
export const calendarConnectionSchema = o({
  id: s,
  kind: calendarKindSchema,
  name: s,
  color,
  ownerId: s,
  ownerName: s,
  householdId: nullable,
  displayOnDevices: z.boolean(),
  sourceHost: s,
  sourceHint: s.nullable().optional(),
  connected: z.boolean(),
  canCreate: z.boolean(),
  lastSuccessAt: t.nullable(),
  lastError: nullable,
  wallPrivacy: wallPrivacySchema.optional(),
  enabled: z.boolean().optional(),
  needsReconnect: z.boolean().optional(),
  createdAt: t,
  updatedAt: t,
});
export const calendarViewSchema = o({ id: s, name: s, color, ownerId: s, ownerName: s });
export const agendaEventSchema = o({
  id: s,
  calendarIds: z.array(s),
  title: s,
  description: nullable,
  from: t,
  to: t,
  allDay: z.boolean(),
  location: nullable,
  url: nullable,
});
export const calendarSourceEventSchema = o({
  uid: s,
  externalId: s,
  title: s,
  description: nullable,
  from: t,
  to: t,
  dateFrom: z.iso.date().nullable(),
  dateTo: z.iso.date().nullable(),
  allDay: z.boolean(),
  location: nullable,
  url: nullable,
});
export type CalendarSourceEvent = z.infer<typeof calendarSourceEventSchema>;
export const agendaSchema = o({
  from: t,
  to: t,
  timezone: s,
  calendars: z.array(calendarViewSchema),
  items: z.array(agendaEventSchema),
  available: z.boolean(),
  truncated: z.boolean(),
  unavailableConnectionIds: z.array(s),
  ...familyMeta,
});
export const agendaQuery = o({
  date: familyDateSchema.optional(),
  days: z.coerce
    .number()
    .refine((v) => v === 1 || v === 2 || v === 7)
    .default(1),
  from: familyDateSchema.optional(),
  to: familyDateSchema.optional(),
  members: z
    .string()
    .regex(/^[A-Za-z0-9_-]+(?:,[A-Za-z0-9_-]+){0,19}$/)
    .max(1024)
    .optional(),
}).refine(
  (value) =>
    (!value.from && !value.to) ||
    Boolean(
      value.from &&
        value.to &&
        !value.date &&
        value.from < value.to &&
        Date.parse(value.to) - Date.parse(value.from) <= 61 * 86400000,
    ),
  'Use a from/to date range of at most 61 days',
);
export const displayAgenda = o({
  items: z.array(agendaEventSchema).max(20),
  startsWithin15Minutes: z.boolean(),
  available: z.boolean(),
  ...familyMeta,
});
export const calendarEventInput = o({
  requestId: z.uuid(),
  title: name,
  from: t,
  to: t,
  allDay: z.boolean().default(false),
  location: s.trim().max(200).optional(),
}).superRefine((v, c) => {
  if (
    Date.parse(v.to) <= Date.parse(v.from) ||
    Date.parse(v.to) - Date.parse(v.from) > 31 * 86400000
  )
    c.addIssue({
      code: 'custom',
      message: 'Events require a positive duration of at most 31 days',
    });
});
