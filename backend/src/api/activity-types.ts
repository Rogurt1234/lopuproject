import { z } from 'zod';
import { uiTextSchema } from '../lib/ui-locale.js';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const instant = z.iso.datetime({ offset: true });
export const activityTypeSchema = z.enum([
  'automation',
  'notification',
  'parcel',
  'invitation',
  'device',
  'home',
  'calendar',
]);
export const activityQuerySchema = object({
  type: activityTypeSchema.optional(),
  from: instant.optional(),
  to: instant.optional(),
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).refine((value) => !value.from || !value.to || Date.parse(value.from) <= Date.parse(value.to), {
  message: 'from must not follow to',
  path: ['from'],
});
export const activityItemSchema = object({
  id: z.string().min(1).max(200),
  type: activityTypeSchema,
  event: z.enum([
    'automation.finished',
    'notification.created',
    'parcel.saved',
    'invitation.accepted',
    'device.action',
    'home.finished',
    'calendar.created',
  ]),
  occurredAt: instant,
  title: uiTextSchema,
  summary: z.string().max(500).nullable(),
  outcome: z.enum(['succeeded', 'failed', 'cancelled', 'pending']).nullable(),
  target: object({
    resource: z.enum([
      'automations',
      'notifications',
      'parcels',
      'households',
      'devices',
      'integrations',
      'calendars',
    ]),
    id: z.string().min(1).max(150),
  }),
});
const unavailable = <T extends string>(reason: T) =>
  object({
    available: z.literal(false),
    reason: z.literal(reason),
    message: uiTextSchema,
  });
export const activityPageSchema = object({
  items: z.array(activityItemSchema),
  nextCursor: z.string().min(1).max(512).nullable(),
  snapshotAt: instant,
  coverage: object({
    payments: unavailable('NOT_IMPLEMENTED'),
    parcelMovements: unavailable('NO_VERIFIED_FREE_API'),
    deviceUpdates: unavailable('NO_VERIFIED_HISTORY'),
  }),
  updatedAt: instant,
  stale: z.boolean(),
  source: object({
    id: z.literal('hommik:activity'),
    type: z.literal('derived'),
    observedAt: instant,
  }),
});
export type ActivityItem = z.infer<typeof activityItemSchema>;
export type ActivityQuery = z.infer<typeof activityQuerySchema>;
