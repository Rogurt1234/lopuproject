import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import { CANONICAL_JSON, canonicalModel, supportsCanonical } from './representation.js';
import { timezoneSchema } from '../../lib/time.js';
import { cataloguePolicy, cataloguePageQuery } from './catalogues.js';
import { historyPolicy } from './histories.js';
import { viewPageQuery } from './views.js';
import { uiLocaleSchema } from '../../lib/ui-locale.js';
type Media = { schema: unknown; example?: unknown };
type Operation = {
  parameters?: Record<string, unknown>[];
  responses: Record<string, { content?: Record<string, Media>; headers?: Record<string, unknown> }>;
};
export function annotateCanonicalOpenApi(
  paths: Record<string, Record<string, unknown>>,
  endpoints: Endpoint[],
) {
  for (const endpoint of endpoints) {
    if (endpoint.path === '/health') continue;
    const path = '/api/v1' + endpoint.path.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, '{$1}'),
      operation = paths[path]?.[endpoint.method] as Operation | undefined;
    if (!operation) continue;
    const response = operation.responses[String(endpoint.status ?? 200)];
    if (supportsCanonical(endpoint) && response?.content?.['application/json']) {
      operation.parameters ??= [];
      const nativeLang = operation.parameters.find(
        (parameter) => parameter.in === 'query' && parameter.name === 'lang',
      );
      const localeParameter = {
        name: 'lang',
        in: 'query',
        required: false,
        schema: z.toJSONSchema(uiLocaleSchema, { target: 'draft-2020-12' }),
        description:
          'Interface locale for canonical JSON. Publisher, authored and content-language fields retain their source language.',
        ...(nativeLang
          ? { 'x-hommik-legacy-schema': nativeLang.schema }
          : { 'x-hommik-representation': 'canonical' }),
      };
      if (nativeLang) {
        operation.parameters.push({
          name: 'contentLanguage',
          in: 'query',
          required: false,
          schema: nativeLang.schema,
          description: 'Original narration content language. Canonical JSON only.',
          'x-hommik-representation': 'canonical',
        });
        Object.assign(nativeLang, localeParameter);
      } else operation.parameters.push(localeParameter);
      operation.parameters.push({
        name: 'tz',
        in: 'query',
        required: false,
        schema: z.toJSONSchema(timezoneSchema, { target: 'draft-2020-12' }),
        description:
          'IANA request calendar override. Canonical JSON representation only; default application/json query is unchanged.',
        'x-hommik-representation': 'canonical',
      });
      const viewQuery = viewPageQuery(endpoint.method.toUpperCase() + ' ' + endpoint.path);
      if (
        cataloguePolicy(endpoint.method.toUpperCase() + ' ' + endpoint.path) ||
        historyPolicy(endpoint.method.toUpperCase() + ' ' + endpoint.path) ||
        viewQuery
      )
        for (const [name, schema] of Object.entries(viewQuery?.shape ?? cataloguePageQuery.shape))
          operation.parameters.push({
            name,
            in: 'query',
            required: false,
            schema: z.toJSONSchema(schema, { target: 'draft-2020-12' }),
            description: 'Cursor pagination. Canonical JSON representation only.',
            'x-hommik-representation': 'canonical',
          });
      response.content[CANONICAL_JSON] = {
        schema: z.toJSONSchema(canonicalModel(endpoint).schema, { target: 'draft-2020-12' }),
      };
      response.headers = {
        ...response.headers,
        Vary: {
          schema: { type: 'string' },
          description: 'Responses vary by accepted media type and language.',
        },
      };
    }
    for (const [status, error] of Object.entries(operation.responses)) {
      if (Number(status) < 400 || (status !== 'default' && !/^\d{3}$/.test(status))) continue;
      const legacy = error.content?.['application/json'];
      if (legacy)
        error.content![CANONICAL_JSON] = {
          schema: { $ref: '#/components/schemas/CanonicalError' },
        };
    }
  }
}
