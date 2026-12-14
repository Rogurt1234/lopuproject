import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import {
  API_CONTRACT_VERSION,
  openApiResponseSchema,
  operationId,
  streamComponentName,
} from './documentation-types.js';
import { openApiStreamCatalog } from './openapi-examples.js';
import { annotateCanonicalOpenApi } from './conventions/openapi.js';
import { canonicalErrorSchema } from './conventions/representation.js';
import { apiErrorCatalog } from './conventions/error-catalog.js';
import { annotateCanonicalInputs } from './conventions/inputs-openapi.js';
import { publicDataPath } from './access-policy.js';
const jsonSchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: 'draft-2020-12' });
export function createOpenApiDocument(
  endpoints: Endpoint[],
  healthSchema: z.ZodType,
  errorResponseSchema: z.ZodType,
  streamSchemas: Record<string, z.ZodType> = {},
) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const endpoint of endpoints) {
    const path = '/api/v1' + endpoint.path.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, '{$1}'),
      parameters: Record<string, unknown>[] = [];
    const pathNames = [...endpoint.path.matchAll(/:([A-Za-z][A-Za-z0-9_]*)/g)].map(
      (match) => match[1]!,
    );
    const pathSchema = endpoint.params ? jsonSchema(endpoint.params) : undefined;
    if (
      pathSchema &&
      JSON.stringify(Object.keys(pathSchema.properties ?? {}).sort()) !==
        JSON.stringify([...pathNames].sort())
    )
      throw new Error('Invalid path parameter schema: ' + endpoint.path);
    for (const name of pathNames)
      parameters.push({
        name,
        in: 'path',
        required: true,
        schema: pathSchema?.properties?.[name] ?? { type: 'string' },
      });
    if (endpoint.query) {
      const schema = jsonSchema(endpoint.query);
      for (const [name, value] of Object.entries(schema.properties ?? {}))
        parameters.push({
          name,
          in: 'query',
          required: (schema.required ?? []).includes(name),
          schema: value,
        });
    }
    if (endpoint.headers) {
      const schema = jsonSchema(endpoint.headers);
      for (const [name, value] of Object.entries(schema.properties ?? {}))
        parameters.push({
          name,
          in: 'header',
          required: (schema.required ?? []).includes(name),
          schema: value,
        });
    }
    paths[path] ??= {};
    paths[path]![endpoint.method] = {
      summary: `${endpoint.method.toUpperCase()} ${endpoint.path}`,
      tags: [endpoint.path.split('/')[1]],
      parameters,
      ...(endpoint.path === '/email/bounces' ? { security: [{ emailBounce: [] }] } : {}),
      ...(endpoint.path === '/setup/claim'
        ? { security: [{ cookieSession: [], cookieSetup: [] }] }
        : endpoint.path.startsWith('/remote/')
          ? { security: [{ cookieRemote: [] }] }
          : endpoint.auth
            ? { security: [{ cookieSession: [] }] }
            : endpoint.path.startsWith('/devices/') && endpoint.path !== '/devices/register'
              ? {
                  security: [
                    { deviceToken: [] },
                    ...(endpoint.path.endsWith('/display-settings') ? [{ cookieSession: [] }] : []),
                  ],
                }
              : publicDataPath(endpoint.path)
                ? {}
                : { security: [{ cookieSession: [] }, { deviceToken: [] }] }),
      ...(endpoint.body
        ? {
            requestBody: {
              required: !endpoint.body.isOptional(),
              content: {
                'application/json': { schema: jsonSchema(endpoint.body) },
                ...(endpoint.path === '/email/unsubscribe'
                  ? {
                      'application/x-www-form-urlencoded': {
                        schema: {
                          type: 'object',
                          properties: { 'List-Unsubscribe': { const: 'One-Click' } },
                          required: ['List-Unsubscribe'],
                          additionalProperties: false,
                        },
                      },
                    }
                  : {}),
              },
            },
          }
        : {}),
      responses: {
        [endpoint.status ?? 200]: {
          description: 'Success',
          ...(endpoint.response
            ? { content: { 'application/json': { schema: jsonSchema(endpoint.response) } } }
            : {}),
        },
        '400': { description: 'Validation error' },
        '401': { description: 'Authentication required' },
        '403': { description: 'Forbidden' },
        '429': { description: 'Rate limited' },
        '503': { description: 'Upstream unavailable' },
      },
    };
    if (endpoint.stream) {
      parameters.push({
        name: 'Last-Event-ID',
        in: 'header',
        required: false,
        schema: { type: 'string', pattern: '^\\d{1,10}$' },
      });
      const streamOperation = paths[path]![endpoint.method] as {
        responses: Record<string, unknown>;
      };
      streamOperation.responses['200'] = {
        description: 'Server-Sent Events with durable Last-Event-ID replay; heartbeat every 25s',
        content: { 'text/event-stream': { schema: { type: 'string' } } },
      };
    }
    const operation = paths[path]![endpoint.method] as {
      description?: string;
      responses: Record<string, unknown>;
    };
    if (endpoint.admin) operation.description = 'Requires an administrator session.';
    if (endpoint.path === '/devices/:id/feed') {
      parameters.push({
        name: 'If-None-Match',
        in: 'header',
        required: false,
        schema: { type: 'string' },
      });
      operation.responses['304'] = { description: 'This representation has not changed.' };
    }
    if (endpoint.path.startsWith('/onboarding/drafts/:id/')) {
      const livePreview = endpoint.path.endsWith('/preview');
      parameters.push({
        name: 'X-Hommik-Draft-Token',
        in: 'header',
        required: !livePreview,
        schema: { type: 'string', pattern: '^[a-f0-9]{64}$' },
        description: livePreview
          ? 'Draft secret or a bearer credential for the linked display.'
          : 'Draft secret returned when creating the draft.',
      });
    }
    if (['/screen', '/devices/:id/feed', '/devices/:id/heartbeat'].includes(endpoint.path)) {
      operation.responses['200'] = {
        ...(operation.responses['200'] as object),
        headers: {
          'X-Server-Time-Ms': {
            description: 'Current server UTC epoch milliseconds.',
            schema: { type: 'integer', minimum: 0 },
          },
        },
      };
    }
    if (endpoint.path === '/capabilities') {
      const success = operation.responses['200'] as object;
      operation.responses['200'] = {
        ...success,
        headers: {
          'X-Hommik-Generation': {
            description:
              'Verified generation when a device is selected; absent for an unscoped web request.',
            schema: { type: 'integer', minimum: 0 },
          },
        },
      };
    }
    if (endpoint.binary)
      operation.responses['200'] = {
        description: 'Binary data',
        content: Object.fromEntries(
          [endpoint.binary, ...(endpoint.binaryAlternatives ?? [])].map((type) => [
            type,
            { schema: { type: 'string', format: 'binary' } },
          ]),
        ),
      };
    if (endpoint.path === '/media/:key.webp')
      operation.responses['200'] = {
        description: 'Resized publisher image',
        content: { 'image/webp': { schema: { type: 'string', format: 'binary' } } },
      };
    if (endpoint.path === '/map/estonia.pmtiles') {
      parameters.push({
        name: 'Range',
        in: 'header',
        required: false,
        schema: { type: 'string' },
        description: 'Requested byte range within the vector archive.',
      });
      operation.responses['206'] = {
        description: 'Requested PMTiles byte range',
        headers: {
          'Content-Range': { schema: { type: 'string' } },
          'Accept-Ranges': { schema: { type: 'string', const: 'bytes' } },
        },
        content: { 'application/vnd.pmtiles': { schema: { type: 'string', format: 'binary' } } },
      };
      operation.responses['416'] = { description: 'Range not satisfiable' };
    }
    if (endpoint.path === '/s/:code')
      operation.responses['302'] = {
        description: 'Redirect to the original article',
        headers: {
          Location: {
            description: 'Original publisher URL',
            schema: { type: 'string', format: 'uri' },
          },
        },
      };
    if (endpoint.path === '/me/calendars/oauth/google/callback')
      operation.responses['302'] = {
        description: 'Redirect to the signed-in calendar settings page',
        headers: {
          Location: {
            description: 'Calendar settings URL',
            schema: { type: 'string', format: 'uri' },
          },
        },
      };
    if (endpoint.method === 'get')
      for (const [status, response] of Object.entries(operation.responses)) {
        if (Number(status) >= 400) continue;
        const metadata = response as { headers?: Record<string, unknown> };
        metadata.headers = {
          ...metadata.headers,
          'Cache-Control': {
            description:
              'Private revalidation for ordinary data; no-store for sensitive/error responses; explicit public static exceptions.',
            schema: { type: 'string' },
          },
          ...(!endpoint.stream
            ? {
                ETag: {
                  description:
                    'Validator for the finite representation; If-None-Match may return304 after normal access checks.',
                  schema: { type: 'string' },
                },
                'Content-Encoding': {
                  description:
                    'Negotiated br/gzip for compressible bodies; absent for identity and binary/range exceptions.',
                  schema: { type: 'string', enum: ['br', 'gzip'] },
                },
                'X-Hommik-Cache': {
                  description: 'Optional backend read-snapshot diagnostic.',
                  schema: { type: 'string', enum: ['HIT', 'MISS'] },
                },
              }
            : {}),
        };
      }
    if (endpoint.method === 'get' && !endpoint.stream && !endpoint.binary) {
      parameters.push({
        name: 'If-None-Match',
        in: 'header',
        required: false,
        schema: { type: 'string' },
        description:
          'Optional validator. A matching accessible representation returns304 with no body; retain/reuse the previous representation.',
      });
      operation.responses['304'] = {
        description:
          'Not modified. Reuse the retained representation; authentication/scope checks still apply.',
        headers: {
          ETag: { schema: { type: 'string' } },
          'Cache-Control': { schema: { type: 'string' } },
        },
      };
    }
    for (const [status, description] of Object.entries({
      '400': 'Validation error',
      '401': 'Authentication required',
      '403': 'Forbidden',
      '404': 'Not found',
      '409': 'Conflict',
      '413': 'Request body too large',
      '415': 'Request body media type is not supported',
      '429': 'Rate limited',
      '500': 'Internal error',
      '502': 'Upstream request failed',
      '503': 'Upstream unavailable',
    }))
      operation.responses[status] = {
        description,
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
      };
    operation.responses.default = {
      description: 'Error; inspect the documented error code before retrying',
      content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
    };
    if (endpoint.path === '/me/history' && endpoint.method === 'post')
      operation.responses['204'] = { description: 'Tracking disabled; nothing recorded' };
  }
  const healthContent = { 'application/json': { schema: jsonSchema(healthSchema) } };
  if (paths['/api/v1/health']?.get) {
    const operation = paths['/api/v1/health'].get as { responses: Record<string, unknown> };
    operation.responses['503'] = {
      description: 'Database unavailable',
      content: structuredClone(healthContent),
    };
  }
  paths['/health'] = {
    get: {
      summary: 'Database, upstream and job health',
      responses: {
        '200': {
          description: 'Database reachable; upstream status may be degraded',
          content: healthContent,
        },
        '503': { description: 'Database unavailable', content: structuredClone(healthContent) },
      },
    },
  };
  paths['/live'] = {
    get: {
      summary: 'Process liveness',
      responses: {
        '200': {
          description: 'Alive',
          content: {
            'application/json': {
              schema: jsonSchema(
                z.object({ status: z.literal('ok'), uptimeSeconds: z.number() }).strict(),
              ),
            },
          },
        },
      },
    },
  };
  paths['/ready'] = {
    get: {
      summary: 'Database readiness and drain state',
      responses: {
        '200': {
          description: 'Ready',
          content: {
            'application/json': {
              schema: jsonSchema(z.object({ status: z.literal('ready') }).strict()),
            },
          },
        },
        '503': {
          description: 'Starting, draining or database unavailable',
          content: {
            'application/json': {
              schema: jsonSchema(
                z
                  .object({
                    status: z.literal('not-ready'),
                    reason: z.enum(['starting', 'draining', 'database', 'migrations']),
                  })
                  .strict(),
              ),
            },
          },
        },
      },
    },
  };
  paths['/health/ready'] = structuredClone(paths['/ready']!);
  paths['/health/startup'] = {
    get: {
      summary: 'Check initial news and electricity ingestion',
      responses: {
        '200': {
          description: 'Data already stored in PostgreSQL',
          content: {
            'application/json': {
              schema: jsonSchema(z.object({ news: z.boolean(), electricity: z.boolean() })),
            },
          },
        },
        '503': { description: 'Database is not ready' },
      },
    },
  };
  paths['/metrics'] = {
    get: {
      summary: 'Private Prometheus metrics',
      security: [{ metricsToken: [] }, { cookieSession: [] }],
      responses: {
        '200': {
          description: 'Prometheus exposition',
          content: { 'text/plain': { schema: { type: 'string' } } },
        },
        '403': {
          description: 'Metrics token or explicit admin cookie required',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
      },
    },
  };
  paths['/api/openapi.json'] = {
    get: {
      summary: 'Generated OpenAPI 3.1 contract',
      responses: {
        '200': {
          description: 'OpenAPI document generated from the runtime Zod schemas',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/OpenApiDocument' } },
          },
        },
      },
    },
  };
  for (const [path, methods] of Object.entries(paths))
    for (const [method, operation] of Object.entries(methods))
      (operation as Record<string, unknown>).operationId = operationId(method, path);
  annotateCanonicalOpenApi(paths, endpoints);
  const inputComponents = annotateCanonicalInputs(paths, endpoints);
  return {
    openapi: '3.1.0',
    info: { title: 'Hommik API', version: API_CONTRACT_VERSION },
    servers: [{ url: '/' }],
    components: {
      schemas: {
        ...inputComponents,
        Error: jsonSchema(errorResponseSchema),
        CanonicalError: jsonSchema(canonicalErrorSchema),
        OpenApiDocument: jsonSchema(openApiResponseSchema),
        ...Object.fromEntries(
          Object.entries(streamSchemas).map(([name, schema]) => [
            streamComponentName(name),
            jsonSchema(schema),
          ]),
        ),
      },
      securitySchemes: {
        cookieSession: { type: 'apiKey', in: 'cookie', name: 'hommik_session' },
        cookieSetup: { type: 'apiKey', in: 'cookie', name: 'hommik_setup' },
        cookieRemote: { type: 'apiKey', in: 'cookie', name: 'hommik_remote' },
        deviceToken: { type: 'http', scheme: 'bearer', bearerFormat: 'Hommik device token' },
        metricsToken: { type: 'http', scheme: 'bearer', bearerFormat: 'METRICS_TOKEN' },
        emailBounce: {
          type: 'apiKey',
          in: 'header',
          name: 'X-Hommik-Signature',
          description:
            'v1 HMAC over timestamp and canonical validated body. Requires X-Hommik-Timestamp.',
        },
      },
    },
    paths,
    'x-hommik-sse': openApiStreamCatalog(streamSchemas),
    'x-hommik-errors': apiErrorCatalog,
  };
}
