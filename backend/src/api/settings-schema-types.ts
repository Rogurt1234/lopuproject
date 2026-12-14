import { z } from 'zod';
import { uiTextSchema } from '../lib/ui-locale.js';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const text = z.string().min(1);
const count = z.number().int().nonnegative();
// JSON Schema nodes and nested defaults are intentionally opaque JSON containers.
// Their actual validation remains with each declared writable operation.
export const settingValueSchema = z.union([
  z.null(),
  z.boolean(),
  z.number(),
  z.string(),
  z.array(z.unknown()),
  z.record(z.string(), z.unknown()),
]);
export const settingFieldSchema = object({
  path: text,
  label: uiTextSchema,
  help: uiTextSchema,
  type: z.enum(['string', 'number', 'integer', 'boolean', 'array', 'object']),
  nullable: z.boolean(),
  default: settingValueSchema,
  allowedValues: z.array(settingValueSchema).nullable(),
  valueLabels: z.array(object({ value: settingValueSchema, label: uiTextSchema })),
  minimum: z.number().nullable(),
  maximum: z.number().nullable(),
  maxLength: count.nullable(),
  maxItems: count.nullable(),
  pattern: text.nullable(),
  unit: text.nullable(),
  capability: text.nullable(),
  sensitive: z.boolean(),
  dependsOn: z.array(object({ path: text, equals: settingValueSchema })),
  options: object({
    path: text,
    operationId: text,
    valueField: text,
    labelField: text,
    mediaType: z.enum(['application/json', 'application/vnd.hommik.v2+json']),
    itemsPath: z.string(),
    searchParam: text.nullable(),
    filters: z.array(object({ field: text, valueFrom: text })),
    unique: z.literal(true),
  }).nullable(),
  inputSchema: z.record(z.string(), z.unknown()),
});
export const settingSectionSchema = object({
  id: text,
  scope: z.enum(['user', 'device']),
  title: uiTextSchema,
  help: uiTextSchema,
  capability: text.nullable(),
  read: object({
    method: z.literal('GET'),
    path: text,
    operationId: text,
    mediaType: z.literal('application/json'),
    valuePath: z.string(),
  }),
  write: object({
    method: z.enum(['PUT', 'PATCH', 'POST']),
    path: text,
    operationId: text,
    mediaType: z.literal('application/json'),
  }),
  fields: z.array(settingFieldSchema),
});
export const settingsCatalogueSchema = object({
  schemaVersion: z.literal(1),
  items: z.array(settingSectionSchema),
  nextCursor: z.string().nullable(),
  updatedAt: z.iso.datetime({ offset: true }),
  stale: z.boolean(),
  source: object({
    id: z.literal('hommik:settings-schema'),
    type: z.literal('derived'),
    observedAt: z.iso.datetime({ offset: true }).nullable(),
  }),
});
export const settingsCatalogueQuerySchema = object({
  scope: z.enum(['all', 'user', 'device']).optional().meta({ default: 'all' }),
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().meta({ default: 20 }),
});
export type SettingField = z.infer<typeof settingFieldSchema>;
export type SettingSection = z.infer<typeof settingSectionSchema>;
export type SettingsCatalogue = z.infer<typeof settingsCatalogueSchema>;
