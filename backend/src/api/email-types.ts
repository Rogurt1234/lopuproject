import { z } from 'zod';
import { strict as o, timestamp } from './v4-types.js';
export const emailCategories = ['digest', 'alerts', 'invites', 'weeklyRecap'] as const;
export const emailCategorySchema = z.enum(emailCategories);
export type EmailCategory = z.infer<typeof emailCategorySchema>;
export const emailTemplateSchema = z.enum([
  'verification',
  'reset',
  'digest',
  'alert',
  'invite',
  'weekly-recap',
]);
export type EmailTemplate = z.infer<typeof emailTemplateSchema>;
export const emailLanguageSchema = z.enum(['et', 'en']);
export type EmailLanguage = z.infer<typeof emailLanguageSchema>;
export const emailStatusSchema = z.enum(['sending', 'accepted', 'failed', 'suppressed', 'bounced']);
export const emailSuppressionReasonSchema = z.enum(['unsubscribe', 'hard_bounce', 'complaint']);
export const emailCategoriesSchema = o({
  digest: z.boolean(),
  alerts: z.boolean(),
  invites: z.boolean(),
  weeklyRecap: z.boolean(),
});
export const emailSettingsPatchSchema = o({
  categories: emailCategoriesSchema.partial().refine((value) => Object.keys(value).length > 0),
});
export const emailNoticeSchema = o({ et: z.string(), en: z.string() });
const meta = { updatedAt: timestamp, stale: z.boolean() };
export const emailSettingsSchema = o({
  categories: emailCategoriesSchema,
  suppressed: z.boolean(),
  available: z.boolean(),
  reason: z
    .enum(['NOT_CONFIGURED', 'FEATURE_DISABLED', 'FLAGS_UNAVAILABLE', 'HARD_BOUNCE', 'COMPLAINT'])
    .nullable(),
  notice: emailNoticeSchema,
  ...meta,
});
export const emailDeliverySchema = o({
  id: z.uuid(),
  template: emailTemplateSchema,
  language: emailLanguageSchema,
  status: emailStatusSchema,
  attempts: z.number().int().nonnegative(),
  createdAt: timestamp,
  updatedAt: timestamp,
  acceptedAt: timestamp.nullable(),
  lastError: z
    .enum(['SMTP_FAILED', 'SUPPRESSED', 'HARD_BOUNCE', 'SOFT_BOUNCE', 'COMPLAINT'])
    .nullable(),
});
export const emailSuppressionSchema = o({
  id: z.uuid(),
  category: z.enum([...emailCategories, 'all']),
  reason: emailSuppressionReasonSchema,
  createdAt: timestamp,
  expiresAt: timestamp,
});
export const emailUnsubscribeQuerySchema = o({
  token: z
    .string()
    .min(40)
    .max(2048)
    .regex(/^[A-Za-z0-9_-]+$/),
});
export const emailUnsubscribeBodySchema = z.union([
  o({ confirm: z.literal(true) }),
  o({ 'List-Unsubscribe': z.literal('One-Click') }),
]);
export const emailBounceSchema = o({
  eventId: z.uuid(),
  deliveryId: z.uuid(),
  type: z.enum(['hard', 'soft', 'complaint']),
  occurredAt: timestamp,
});
export const emailBounceHeadersSchema = z.object({
  'x-hommik-timestamp': z.string().regex(/^\d{10}$/),
  'x-hommik-signature': z.string().regex(/^v1=[a-f0-9]{64}$/),
});
const paging = {
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
export const emailDeliveriesQuerySchema = o({
  ...paging,
  status: emailStatusSchema.optional(),
  template: emailTemplateSchema.optional(),
});
export const emailSuppressionsQuerySchema = o({
  ...paging,
  reason: emailSuppressionReasonSchema.optional(),
});
export const emailDeliveriesSchema = o({
  items: z.array(emailDeliverySchema),
  nextCursor: z.string().nullable(),
  ...meta,
});
export const emailSuppressionsSchema = o({
  items: z.array(emailSuppressionSchema),
  nextCursor: z.string().nullable(),
  ...meta,
});
export const emailUnsubscribePreviewSchema = o({
  category: emailCategorySchema,
  canUnsubscribe: z.literal(true),
  notice: emailNoticeSchema,
  ...meta,
});
export const emailUnsubscribeReceiptSchema = o({
  category: emailCategorySchema,
  unsubscribed: z.literal(true),
  ...meta,
});
export const emailBounceReceiptSchema = o({
  accepted: z.boolean(),
  duplicate: z.boolean(),
  ...meta,
});
