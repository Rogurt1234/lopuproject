import { z } from 'zod';
import { uiLocaleSchema } from '../lib/ui-locale.js';
import { dateSchema } from '../validation.js';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
export const searchQuerySchema = object({
  q: z.string().trim().min(1).max(200),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  source: z.string().max(50).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  language: z.enum(['et', 'en']).optional(),
  resultCursor: z.string().min(1).max(512).optional(),
}).refine((value) => !value.from || !value.to || value.from <= value.to, {
  message: 'from must not follow to',
  path: ['from'],
});
const id = z.string().min(1).max(250);
const base = {
  id,
  title: z.string().min(1).max(1000),
  description: z.string().max(2000).nullable(),
  capability: z.string().nullable(),
  requiresLogin: z.boolean(),
};
export const searchResultSchema = z.discriminatedUnion('type', [
  object({
    ...base,
    type: z.literal('article'),
    target: object({ kind: z.literal('article'), articleId: id, url: z.url() }),
  }),
  object({
    ...base,
    type: z.literal('stock'),
    target: object({ kind: z.literal('stock'), symbol: id }),
  }),
  object({
    ...base,
    type: z.literal('country'),
    target: object({ kind: z.literal('country'), iso2: z.string().regex(/^[A-Z]{2}$/) }),
  }),
  object({
    ...base,
    type: z.literal('stop'),
    target: object({ kind: z.literal('stop'), stopId: id }),
  }),
  object({
    ...base,
    type: z.literal('page'),
    target: object({ kind: z.literal('page'), pageId: id }),
  }),
  object({
    ...base,
    type: z.literal('setting'),
    target: object({ kind: z.literal('setting'), sectionId: id, fieldPath: id.nullable() }),
  }),
  object({
    ...base,
    type: z.literal('command'),
    target: object({
      kind: z.literal('command'),
      command: z.literal('device.night-schedule'),
      enabled: z.boolean(),
      requiresDeviceSelection: z.literal(true),
      requiresConfirmation: z.literal(true),
    }),
  }),
  object({
    ...base,
    type: z.literal('household'),
    target: object({
      kind: z.literal('household'),
      householdId: id,
      resource: z.enum(['list', 'item', 'note', 'reminder']),
      id,
      listId: id.nullable(),
    }),
  }),
]);
export const unifiedSearchSchema = object({
  items: z.array(searchResultSchema),
  nextCursor: z.string().min(1).max(512).nullable(),
  locale: uiLocaleSchema,
  selection: object({
    kind: z.literal('current-view'),
    size: z.number().int().nonnegative(),
    perTypeLimit: z.literal(100),
    householdScanLimit: z.literal(500),
  }),
  privateScope: object({ available: z.boolean(), reason: z.literal('AUTH_REQUIRED').nullable() }),
});
export const searchSourceSchema = object({
  id: z.literal('hommik:search'),
  type: z.literal('derived'),
  observedAt: z.iso.datetime({ offset: true }),
});
export type SearchResult = z.infer<typeof searchResultSchema>;
