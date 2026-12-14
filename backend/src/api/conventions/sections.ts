import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import type { Model } from './pages.js';
import specification from './sections.json' with { type: 'json' };
import preview from './preview-sections.json' with { type: 'json' };
import catalogue from './catalogue-sections.json' with { type: 'json' };
import { catalogueSample } from './catalogue-samples.js';
import { serverErrorCodeSchema } from './error-catalog.js';
import { logger } from '../../logger.js';
import { applySectionStates, assertSectionStates } from './section-states.js';

const binding = z.union([
  z.object({ inline: z.literal(true) }).strict(),
  z.object({ operation: z.string() }).strict(),
  z
    .object({
      path: z.string().startsWith('/'),
      enabledFeature: z.string().optional(),
      availablePath: z.string().startsWith('/').optional(),
    })
    .strict(),
  z.object({ rootPage: z.literal(true) }).strict(),
  z.object({ sample: z.string() }).strict(),
]);
const policies = z.record(z.string(), z.record(z.string(), binding)).parse({
  ...specification.operations,
  [preview.operation]: preview.sections,
  [catalogue.operation]: Object.fromEntries(
    Object.keys(catalogue.samples).map((id) => [id, { sample: id }]),
  ),
});
const unavailable = new Set(z.array(serverErrorCodeSchema).parse(specification.unavailableCodes));
const errorSchema = z.object({ code: z.string().min(1).max(100), message: z.string() }).strict();
const nativeError = z.object({ code: serverErrorCodeSchema, message: z.string() }).strict();
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
let registered = new Map<string, Endpoint>();
export function configureAggregateSchemas(endpoints: Endpoint[]) {
  assertAggregatePolicies(endpoints);
  registered = new Map(
    endpoints.map((endpoint) => [endpoint.method.toUpperCase() + ' ' + endpoint.path, endpoint]),
  );
}
export function assertAggregatePolicies(endpoints: Endpoint[]) {
  assertSectionStates(policies);
  const operations = new Map(
    endpoints.map((endpoint) => [endpoint.method.toUpperCase() + ' ' + endpoint.path, endpoint]),
  );
  for (const operation of Object.keys(policies))
    if (!operations.get(operation)?.response)
      throw new Error('Obsolete aggregate policy: ' + operation);
  for (const [operation, endpoint] of operations) {
    if (!endpoint.response) continue;
    const schema = z.toJSONSchema(endpoint.response, { target: 'draft-2020-12' });
    if (schema.properties?.sections && !policies[operation])
      throw new Error('Unclassified aggregate operation: ' + operation);
  }
  return {
    operations: Object.keys(policies).length,
    sections: Object.values(policies).reduce((sum, fields) => sum + Object.keys(fields).length, 0),
  };
}
function schemaAt(schema: z.ZodType, path: string): z.ZodType {
  let node = schema;
  for (const key of path.split('/').slice(1)) {
    if (!(node instanceof z.ZodObject) || !node.shape[key])
      throw new Error('Invalid aggregate data path: ' + path);
    node = node.shape[key];
  }
  return node;
}
function valueAt(value: unknown, path: string) {
  let node = value;
  for (const key of path.split('/').slice(1)) node = object(node) ? node[key] : undefined;
  return node;
}
function nonnull(schema: z.ZodType) {
  const json = z.toJSONSchema(schema, { target: 'draft-2020-12' });
  for (const key of ['anyOf', 'oneOf'] as const) {
    const branches = json[key];
    if (branches) {
      const values = branches.filter((branch) => branch.type !== 'null');
      if (values.length === 1) return z.fromJSONSchema(values[0]!);
      return z.fromJSONSchema({ ...json, [key]: values });
    }
  }
  return schema;
}
function sectionSchema(data: z.ZodType) {
  return z.discriminatedUnion('status', [
    z.object({ status: z.literal('ok'), data }).strict(),
    z.object({ status: z.literal('stale'), data }).strict(),
    z.object({ status: z.literal('error'), error: errorSchema }).strict(),
    z.object({ status: z.literal('unavailable'), error: errorSchema }).strict(),
  ]);
}
const invalid = () => ({
  status: 'error' as const,
  error: { code: 'RESPONSE_SCHEMA_ERROR', message: 'Unexpected response from the server.' },
});
export function typedSectionModel(
  operation: string,
  base: Model,
  resolve: (endpoint: Endpoint) => Model,
): Model {
  const policy = policies[operation];
  if (!policy) return base;
  if (!(base.schema instanceof z.ZodObject))
    throw new Error('Invalid aggregate object: ' + operation);
  const nativeResponse = registered.get(operation)?.response;
  const sectionFields =
    base.schema.shape.sections instanceof z.ZodObject
      ? base.schema.shape.sections
      : nativeResponse instanceof z.ZodObject
        ? nativeResponse.shape.sections
        : base.schema.shape.sections;
  const originalFields = (
      sectionFields instanceof z.ZodObject
        ? Object.keys(sectionFields.shape)
        : sectionFields instanceof z.ZodRecord && sectionFields.keyType instanceof z.ZodEnum
          ? sectionFields.keyType.options.filter((key): key is string => typeof key === 'string')
          : []
    ).sort(),
    fields = Object.keys(policy).sort();
  if (JSON.stringify(originalFields) !== JSON.stringify(fields))
    throw new Error('Unclassified aggregate section: ' + operation);
  if (Object.values(policy).every((rule) => 'inline' in rule)) return base;
  if (Object.values(policy).some((rule) => 'inline' in rule))
    throw new Error('Mixed inline aggregate policy: ' + operation);
  const models = Object.fromEntries(
    Object.entries(policy).map(([field, rule]) => {
      if ('sample' in rule) {
        const model = catalogueSample(rule.sample);
        return [
          field,
          {
            schema: nonnull(model.schema),
            convert: (_converted: unknown, native: unknown) => native,
          },
        ];
      }
      if ('operation' in rule) {
        const endpoint = registered.get(rule.operation);
        if (!endpoint?.response)
          throw new Error('Missing aggregate child operation: ' + rule.operation);
        const model = resolve(endpoint);
        return [
          field,
          {
            schema: nonnull(model.schema),
            convert: (_converted: unknown, native: unknown) =>
              model.convert(endpoint.response!.parse(native)),
          },
        ];
      }
      if ('path' in rule)
        return [
          field,
          {
            schema: nonnull(schemaAt(base.schema, rule.path)),
            convert: (converted: unknown) => valueAt(converted, rule.path),
          },
        ];
      const shape = base.schema instanceof z.ZodObject ? base.schema.shape : {};
      if (!shape.items || !shape.nextCursor || !shape.selection)
        throw new Error('Missing aggregate page: ' + operation);
      return [
        field,
        {
          schema: z
            .object({
              items: shape.items,
              nextCursor: shape.nextCursor,
              selection: shape.selection,
            })
            .strict(),
          convert: (converted: unknown) =>
            object(converted)
              ? {
                  items: converted.items,
                  nextCursor: converted.nextCursor,
                  selection: converted.selection,
                }
              : undefined,
        },
      ];
    }),
  );
  const sections = z
    .object(
      Object.fromEntries(
        Object.entries(models).map(([field, model]) => [field, sectionSchema(model.schema)]),
      ),
    )
    .strict();
  return {
    schema: base.schema.extend({ sections }),
    convert(validated) {
      const initial = base.convert(validated);
      if (!object(initial) || !object(initial.sections))
        throw new Error('Invalid aggregate response');
      const { converted, overrides } = applySectionStates(operation, initial);
      const sourceSections = initial.sections;
      const values = Object.fromEntries(
        Object.entries(models).map(([field, model]) => {
          const override = overrides.get(field);
          if (override) return [field, override];
          const source = sourceSections[field];
          if (!object(source)) return [field, invalid()];
          const rule = policy[field]!;
          if (
            'path' in rule &&
            rule.enabledFeature &&
            Array.isArray(converted.enabled) &&
            !converted.enabled.includes(rule.enabledFeature)
          )
            return [
              field,
              {
                status: 'unavailable',
                error: { code: 'FEATURE_DISABLED', message: 'This feature is disabled.' },
              },
            ];
          const missingPreview =
            'path' in rule &&
            rule.enabledFeature &&
            (valueAt(converted, rule.path) == null ||
              (rule.availablePath && valueAt(converted, rule.availablePath) === false));
          if (source.status === 'error') {
            const error = nativeError.safeParse(source.error);
            return [
              field,
              error.success
                ? {
                    status:
                      unavailable.has(error.data.code) ||
                      (missingPreview && error.data.code === 'UPSTREAM_UNAVAILABLE')
                        ? 'unavailable'
                        : 'error',
                    error: error.data,
                  }
                : invalid(),
            ];
          }
          if (source.status !== 'ok' && source.status !== 'stale') return [field, invalid()];
          if (source.data === null || missingPreview)
            return [
              field,
              {
                status: 'unavailable',
                error: {
                  code: 'UPSTREAM_UNAVAILABLE',
                  message: 'No observation is available for this section.',
                },
              },
            ];
          try {
            const value = model.convert(converted, source.data);
            if (value === null || value === undefined)
              return [
                field,
                {
                  status: 'unavailable',
                  error: {
                    code: 'UPSTREAM_UNAVAILABLE',
                    message: 'No observation is available for this section.',
                  },
                },
              ];
            return [field, { status: source.status, data: model.schema.parse(value) }];
          } catch (error) {
            logger.warn(
              {
                operation,
                section: field,
                ...(error instanceof z.ZodError
                  ? {
                      issues: error.issues.map((issue) => ({ path: issue.path, code: issue.code })),
                    }
                  : {}),
              },
              'Invalid aggregate section data',
            );
            return [field, invalid()];
          }
        }),
      );
      return { ...converted, sections: sections.parse(values) };
    },
  };
}
