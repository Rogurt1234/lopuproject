import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp as t } from './v4-types.js';
export const circuitSchema = o({
  provider: z.string(),
  state: z.enum(['closed', 'open', 'half-open']),
  failures: z.number(),
  retryAt: t.nullable(),
});
export const deadLetterSchema = o({
  id: z.string(),
  provider: z.string(),
  operation: z.string(),
  code: z.string(),
  attempts: z.number(),
  firstFailedAt: t,
  lastFailedAt: t,
});
export const jobRunSchema = o({
  id: z.string(),
  name: z.string(),
  status: z.enum(['running', 'success', 'failed', 'skipped']),
  trigger: z.string(),
  startedAt: t,
  finishedAt: t.nullable(),
  error: z.string().nullable(),
});
export const v8Operations: Endpoint[] = [
  {
    method: 'get',
    path: '/admin/status',
    auth: true,
    admin: true,
    response: o({
      version: z.literal('8.0.0'),
      node: z.string(),
      uptimeSeconds: z.number(),
      ready: z.boolean(),
      draining: z.boolean(),
      sseClients: z.number(),
      connectedDevices: z.number(),
      deadLetterCount: z.number(),
      locks: z.array(o({ name: z.string(), expiresAt: t })),
      circuits: z.array(circuitSchema),
      jobs: z.array(jobRunSchema),
      updatedAt: t,
      stale: z.literal(false),
    }),
  },
  {
    method: 'get',
    path: '/admin/dead-letters',
    auth: true,
    admin: true,
    query: o({
      cursor: z.string().max(100).optional(),
      limit: z.coerce.number().int().min(1).max(200).default(50),
    }),
    response: o({
      items: z.array(deadLetterSchema),
      nextCursor: z.string().nullable(),
      updatedAt: t,
      stale: z.literal(false),
    }),
  },
];
