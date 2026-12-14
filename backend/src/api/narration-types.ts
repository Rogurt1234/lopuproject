import { z } from 'zod';
import { strict as o, timestamp } from './v4-types.js';
import { resourceId, bilingualTextSchema, adminMeta } from './admin-types.js';
export const narrationId = z.string().regex(/^[a-f0-9]{64}$/);
export const narrationQuery = o({ lang: z.literal('et').default('et') });
export const narrationInput = z.discriminatedUnion('kind', [
  o({ kind: z.literal('event'), eventId: resourceId }),
  o({ kind: z.literal('digest') }),
]);
export const narrationReason = z.enum([
  'FEATURE_DISABLED',
  'FLAGS_UNAVAILABLE',
  'NOT_CONFIGURED',
  'LICENSE_REQUIRED',
  'AUDIO_PENDING',
  'UPSTREAM_UNAVAILABLE',
  'TEXT_TOO_LONG',
  'DISK_LOW',
  'CAPACITY_EXCEEDED',
]);
export const narrationSegment = o({
  text: z.string().min(1).max(24000),
  articleIds: z.array(resourceId).min(1).max(200),
});
export const narrationAudio = o({
  id: narrationId,
  url: z.string().regex(/^\/api\/v1\/narration\/audio\/[a-f0-9]{64}$/),
  contentType: z.literal('audio/wav'),
  bytes: z
    .number()
    .int()
    .positive()
    .max(16 * 1024 * 1024),
  sha256: narrationId,
  durationSeconds: z.number().positive().max(600),
  expiresAt: timestamp,
});
export const narrationResponse = o({
  kind: z.enum(['event', 'digest']),
  contextId: z.string().min(1).max(100),
  language: z.literal('et'),
  text: z.string().max(24000),
  segments: z.array(narrationSegment).max(200),
  audio: narrationAudio.nullable(),
  available: z.boolean(),
  reason: narrationReason.nullable(),
  fallback: o({ available: z.boolean(), language: z.literal('et-EE') }),
  notice: bilingualTextSchema,
  ...adminMeta,
});
export const narrationScript = narrationResponse
  .pick({
    kind: true,
    contextId: true,
    language: true,
    text: true,
    segments: true,
    updatedAt: true,
    stale: true,
  })
  .extend({
    snapshots: z.array(o({ id: resourceId, hash: narrationId })).max(200),
  });
export const narrationCache = o({
  origin: z.literal('real'),
  script: narrationScript,
  state: z.enum(['queued', 'ready', 'failed']),
  audio: narrationAudio.nullable(),
  generatedAt: timestamp.nullable(),
  reason: narrationReason.nullable(),
  retryAt: timestamp,
});
