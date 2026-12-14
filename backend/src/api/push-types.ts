import { z } from 'zod';
import { strict as o, timestamp } from './v4-types.js';
import { emailNoticeSchema } from './email-types.js';
export const pushCategories = [
  'electricity',
  'world',
  'transport',
  'calendar',
  'household',
  'automation',
  'forecast',
  'digest',
  'system',
] as const;
export const pushCategorySchema = z.enum(pushCategories);
export type PushCategory = z.infer<typeof pushCategorySchema>;
export const pushCategoriesSchema = o({
  electricity: z.boolean(),
  world: z.boolean(),
  transport: z.boolean(),
  calendar: z.boolean(),
  household: z.boolean(),
  automation: z.boolean(),
  forecast: z.boolean(),
  digest: z.boolean(),
  system: z.boolean(),
});
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const pushQuietHoursSchema = o({ from: time, to: time });
const meta = { updatedAt: timestamp, stale: z.boolean() };
export const pushSettingsSchema = o({
  categories: pushCategoriesSchema,
  quietHours: pushQuietHoursSchema,
  timezone: z.string(),
  vapidPublicKey: z.string().nullable(),
  available: z.boolean(),
  reason: z.enum(['NOT_CONFIGURED', 'FEATURE_DISABLED', 'FLAGS_UNAVAILABLE']).nullable(),
  notice: emailNoticeSchema,
  ...meta,
});
export const pushSettingsPatchSchema = o({
  categories: pushCategoriesSchema
    .partial()
    .refine((value) => Object.keys(value).length > 0)
    .optional(),
  quietHours: pushQuietHoursSchema.optional(),
}).refine((value) => value.categories !== undefined || value.quietHours !== undefined);
export const pushSubscriptionSchema = o({
  id: z.string(),
  service: z.enum(['google', 'mozilla', 'apple', 'windows']),
  createdAt: timestamp,
  expiresAt: timestamp.nullable(),
  lastSuccessAt: timestamp.nullable(),
  lastErrorCode: z.enum(['FAILED', 'RATE_LIMITED']).nullable(),
  active: z.boolean(),
});
export const pushSubscriptionsSchema = o({
  subscriptions: z.array(pushSubscriptionSchema),
  ...meta,
});
export const pushSubscriptionInputSchema = o({
  endpoint: z.url().max(2000),
  keys: o({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }),
  expirationTime: z.number().int().positive().max(253402300799999).nullable().optional(),
});
export const pushDeliveryStatusSchema = z.enum([
  'queued',
  'sending',
  'sent',
  'failed',
  'cancelled',
]);
export const pushDeliverySchema = o({
  notificationId: z.string(),
  subscriptionId: z.string(),
  status: pushDeliveryStatusSchema,
  attempts: z.number().int().nonnegative(),
  nextAttemptAt: timestamp,
  expiresAt: timestamp,
  completedAt: timestamp.nullable(),
  createdAt: timestamp,
});
export const pushPayloadSchema = o({
  id: z.string().min(1).max(200),
  category: pushCategorySchema,
  title: z.string().max(200),
  body: z.string().max(1600),
  url: z.string().startsWith('/notifications?notification=').max(2000),
  createdAt: timestamp,
});
