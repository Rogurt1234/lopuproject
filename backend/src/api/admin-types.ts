import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { categorySchema } from '../validation.js';

export const adminMeta = { updatedAt: t, stale: z.boolean() };
export const resourceId = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
export const pageQuery = {
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
};
export const bilingualTextSchema = o({
  et: z.string().trim().min(1).max(1000),
  en: z.string().trim().min(1).max(1000),
});
const count = z.number().int().nonnegative();
export const adminUserSchema = o({
  id: resourceId,
  email: z.email(),
  displayName: z.string(),
  role: z.enum(['user', 'admin']),
  emailVerified: z.boolean(),
  disabledAt: t.nullable(),
  createdAt: t,
  deviceCount: count,
});
export const adminAuditSchema = o({
  before: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())]),
    )
    .nullable()
    .default(null),
  after: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())]),
    )
    .nullable()
    .default(null),
  id: resourceId,
  actorId: resourceId.nullable(),
  method: z.string(),
  action: z.string(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  requestId: z.string(),
  status: z.number().int().min(100).max(599).nullable(),
  errorCode: z.string().nullable(),
  createdAt: t,
  finishedAt: t.nullable(),
});
export const adminSourceSchema = o({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['rss', 'map', 'integration']),
  configured: z.boolean(),
  available: z.boolean(),
  lastAttemptAt: t.nullable(),
  lastSuccessAt: t.nullable(),
  lastError: z.string().nullable(),
  errorRate24h: z.number().min(0).max(1).nullable(),
  errorSamples24h: count,
  storedItems: count.nullable(),
  items24h: count.nullable(),
  itemUnit: z.enum(['articles', 'features', 'cacheEntries']).nullable(),
  metricsReason: z.string().nullable(),
});
export const adminJobRequestSchema = o({
  id: resourceId,
  name: z.string(),
  status: z.enum(['queued', 'running', 'success', 'failed', 'skipped']),
  jobRunId: resourceId.nullable(),
  errorCode: z.string().nullable(),
  createdAt: t,
  startedAt: t.nullable(),
  finishedAt: t.nullable(),
});
export const environmentSchema = z.string().regex(/^(?:\*|[a-z][a-z0-9-]{0,31})$/);
export const flagScopeSchema = z.enum(['global', 'org', 'user', 'device']);
const flagFields = {
  key: z.string().regex(/^[a-z][a-z0-9.-]{0,80}$/),
  environment: environmentSchema,
  scopeType: flagScopeSchema,
  scopeId: resourceId.nullable(),
  enabled: z.boolean(),
  rolloutPercent: z.number().int().min(0).max(100),
};
export const featureFlagInput = o(flagFields).refine(
  (value) => (value.scopeType === 'global') === (value.scopeId === null),
  'Global rules require null scopeId; other rules require a target.',
);
export const featureFlagSchema = o({
  id: resourceId,
  ...flagFields,
  revision: count,
  createdAt: t,
  updatedAt: t,
});
export const broadcastInput = o({
  target: z.discriminatedUnion('kind', [
    o({ kind: z.literal('all') }),
    o({
      kind: z.literal('selected'),
      deviceIds: z
        .array(resourceId)
        .min(1)
        .max(500)
        .refine((ids) => new Set(ids).size === ids.length),
    }),
  ]),
  text: bilingualTextSchema,
  expiresAt: t,
});
export const deviceBroadcastSchema = o({
  id: resourceId,
  text: bilingualTextSchema,
  createdAt: t,
  expiresAt: t,
});
export const broadcastSchema = deviceBroadcastSchema.extend({
  targetKind: z.enum(['all', 'selected']),
  recipientCount: count,
  cancelledAt: t.nullable(),
});
export const curationInput = o({
  mode: z.enum(['pin', 'hide']),
  priority: z.number().int().min(0).max(100),
  expiresAt: t,
});
export const curationSchema = curationInput.extend({
  storyId: resourceId,
  createdAt: t,
  updatedAt: t,
});
export const feedbackStatusSchema = z.enum(['open', 'reviewed', 'dismissed']);
export const feedbackContextSchema = o({
  title: z.string().max(500).nullable(),
  sourceId: z.string().max(100).nullable(),
  expectedCategory: categorySchema.nullable(),
  expectedCountry: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable(),
  expectedPriceCentsKwh: z.number().finite().nullable(),
});
export const feedbackSchema = o({
  id: resourceId,
  reporterKind: z.enum(['user', 'device']),
  itemType: z.enum([
    'article',
    'event',
    'electricity',
    'source',
    'weather',
    'market',
    'transport',
    'other',
  ]),
  itemId: z.string().min(1).max(200),
  issue: z.enum(['category', 'location', 'price', 'source', 'other']),
  comment: z.string().max(2000),
  context: feedbackContextSchema,
  status: feedbackStatusSchema,
  createdAt: t,
  updatedAt: t,
});
export const logConsentSchema = o({
  id: resourceId,
  deviceId: resourceId,
  generation: count,
  createdAt: t,
  expiresAt: t,
  usedAt: t.nullable(),
  revokedAt: t.nullable(),
});
export const logRequestSchema = o({
  id: resourceId,
  deviceId: resourceId,
  generation: count,
  consentId: resourceId,
  status: z.enum(['pending', 'completed', 'unavailable', 'expired']),
  reason: z.string().nullable(),
  createdAt: t,
  expiresAt: t,
  completedAt: t.nullable(),
});
export const logRecordSchema = o({
  at: t,
  level: z.enum(['info', 'warn', 'error']),
  component: z.enum(['agent', 'backend', 'network', 'display', 'ota']),
  event: z.enum([
    'agent.started',
    'backend.online',
    'backend.offline',
    'display.settings',
    'ota.started',
    'ota.completed',
    'ota.failed',
    'device.action.started',
    'device.action.completed',
    'device.action.failed',
    'diagnostics.snapshot',
  ]),
  code: z
    .string()
    .regex(/^[A-Z0-9_]{1,80}$/)
    .nullable(),
});
export const logResultInput = z.discriminatedUnion('status', [
  o({
    status: z.literal('completed'),
    reason: z.null(),
    records: z.array(logRecordSchema).max(200),
  }),
  o({
    status: z.literal('unavailable'),
    reason: z.string().regex(/^[A-Z0-9_]{1,80}$/),
    records: z.array(logRecordSchema).length(0),
  }),
]);
