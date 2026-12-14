import { z } from 'zod';
import { apiErrorCatalogSchema } from './conventions/error-catalog.js';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const text = z.string();
export const API_CONTRACT_VERSION = '47.0.0';
export const streamCatalogSchema = object({
  path: z.literal('/api/v1/stream'),
  heartbeatSeconds: z.literal(25),
  cursor: object({
    header: z.literal('Last-Event-ID'),
    query: z.literal('lastEventId'),
    pattern: z.literal('^\\d{1,10}$'),
    expiredStatus: z.literal(409),
    expiredCode: z.literal('STREAM_CURSOR_EXPIRED'),
  }),
  events: z.record(
    text,
    object({
      payload: object({ $ref: text }),
      delivery: z.enum(['durable', 'volatile']),
      audience: z.enum(['public', 'user', 'device']),
    }),
  ),
});
export const openApiResponseSchema = object({
  openapi: z.literal('3.1.0'),
  info: object({ title: z.literal('Hommik API'), version: z.literal(API_CONTRACT_VERSION) }),
  servers: z.array(object({ url: text })),
  components: object({
    schemas: z.record(text, z.unknown()),
    securitySchemes: z.record(text, z.unknown()),
  }),
  paths: z.record(text, z.record(text, z.unknown())),
  'x-hommik-sse': streamCatalogSchema,
  'x-hommik-errors': apiErrorCatalogSchema,
});

export function operationId(method: string, path: string) {
  return (
    method.toLowerCase() +
    path
      .replace(/[:{]([A-Za-z][A-Za-z0-9_]*)}?/g, '/by/$1')
      .split(/[^A-Za-z0-9]+/)
      .filter(Boolean)
      .map((part) => part[0]!.toUpperCase() + part.slice(1))
      .join('')
  );
}
export const streamComponentName = (event: string) => 'StreamEvent_' + event.replaceAll('.', '_');
