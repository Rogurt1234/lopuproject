import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import type { Model } from './pages.js';
import specification from './catalogue-sections.json' with { type: 'json' };
import { monetaryModel } from './money.js';
import { sourceSchema } from './source-schema.js';
import { previewWeatherSchema } from './preview.js';
import { logger } from '../../logger.js';

const fragment = z
  .object({
    kind: z.literal('fragment'),
    operation: z.string(),
    pointer: z.string(),
    fields: z.array(z.string()).optional(),
    rename: z.record(z.string(), z.string()).optional(),
  })
  .strict();
const policies = z
  .record(
    z.string(),
    z.union([
      fragment,
      z.object({ kind: z.literal('weather-cache') }).strict(),
      z.object({ kind: z.literal('grid-cache') }).strict(),
    ]),
  )
  .parse(specification.samples);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
let models = new Map<string, Model>();
function projected(schema: z.ZodType, fields: string[]) {
  if (!(schema instanceof z.ZodObject)) throw new Error('Cannot project a nonobject source schema');
  const shape: Record<string, z.ZodType> = {};
  for (const field of fields) {
    if (!schema.shape[field]) throw new Error('Obsolete sample field: ' + field);
    shape[field] = schema.shape[field];
  }
  return z.object(shape).strict();
}
const measurement = z.number().finite().nullable();
const gridInput = z
  .object({
    success: z.literal(true),
    data: z
      .object({
        real: z.array(
          z
            .object({
              timestamp: z.number().finite(),
              production: measurement,
              consumption: measurement,
              system_balance: measurement,
              production_renewable: measurement.optional(),
              solar_energy_production: measurement.optional(),
            })
            .strict(),
        ),
      })
      .strict(),
  })
  .strict();
const gridOutput = z
  .object({
    observedAt: z.iso.datetime({ offset: true }),
    productionMw: measurement,
    consumptionMw: measurement,
    systemBalanceMw: measurement,
    renewableMw: measurement,
    solarMw: measurement,
  })
  .strict();
export function configureCatalogueSamples(endpoints: Endpoint[]) {
  models = new Map(
    Object.entries(policies).map(([id, rule]): [string, Model] => {
      if (rule.kind === 'weather-cache') {
        const schema = previewWeatherSchema();
        return [id, { schema, convert: (value) => schema.parse(value) }];
      }
      if (rule.kind === 'grid-cache')
        return [
          id,
          {
            schema: gridOutput,
            convert(value) {
              const row = gridInput.parse(value).data.real.at(-1);
              return row
                ? gridOutput.parse({
                    observedAt: new Date(row.timestamp * 1000).toISOString(),
                    productionMw: row.production,
                    consumptionMw: row.consumption,
                    systemBalanceMw: row.system_balance,
                    renewableMw: row.production_renewable ?? null,
                    solarMw: row.solar_energy_production ?? null,
                  })
                : null;
            },
          },
        ];
      const source = sourceSchema(endpoints, rule.operation, rule.pointer),
        normalized = monetaryModel(rule.operation, source.endpoint.response!, rule.pointer),
        native = rule.fields ? projected(source.schema, rule.fields) : source.schema,
        baseSchema = rule.fields ? projected(normalized.schema, rule.fields) : normalized.schema;
      let schema = baseSchema;
      if (rule.rename) {
        if (!(baseSchema instanceof z.ZodObject))
          throw new Error('Cannot rename nonobject sample fields');
        const shape: Record<string, z.ZodType> = {};
        for (const [field, fieldSchema] of Object.entries(baseSchema.shape)) {
          const name = rule.rename[field] ?? field;
          if (shape[name]) throw new Error('Conflicting sample field: ' + name);
          shape[name] = fieldSchema;
        }
        schema = z.object(shape).strict();
      }
      return [
        id,
        {
          schema,
          convert(value) {
            let data = normalized.convert(native.parse(value));
            if (rule.rename) {
              if (!object(data)) throw new Error('Invalid sample projection');
              data = Object.fromEntries(
                Object.entries(data).map(([field, item]) => [rule.rename![field] ?? field, item]),
              );
            }
            return schema.parse(data);
          },
        },
      ];
    }),
  );
}
export function catalogueSample(id: string) {
  const model = models.get(id);
  if (!model) throw new Error('Unknown catalogue sample: ' + id);
  return model;
}
export function catalogueSampleModel(operation: string, base: Model): Model {
  if (operation !== specification.operation) return base;
  if (
    !(base.schema instanceof z.ZodObject) ||
    !(base.schema.shape.features instanceof z.ZodArray) ||
    !(base.schema.shape.features.element instanceof z.ZodObject)
  )
    throw new Error('Invalid feature catalogue schema');
  const feature = base.schema.shape.features.element;
  const variants = [...models].map(([id, model]) =>
    feature.extend({ id: z.literal(id), sample: model.schema.nullable() }),
  );
  const [first, ...rest] = variants;
  if (!first || variants.length !== Object.keys(policies).length)
    throw new Error('Catalogue samples are not configured');
  return {
    schema: base.schema.extend({ features: z.array(z.discriminatedUnion('id', [first, ...rest])) }),
    convert(validated) {
      const native = base.convert(validated);
      if (!object(native) || !object(native.sections) || !Array.isArray(native.features))
        throw new Error('Invalid catalogue sample response');
      const sections = { ...native.sections };
      for (const [id, model] of models) {
        const section = sections[id];
        if (
          !object(section) ||
          (section.status !== 'ok' && section.status !== 'stale') ||
          section.data == null
        )
          continue;
        try {
          const data = model.convert(section.data);
          sections[id] = {
            status: section.status,
            data: data == null ? null : model.schema.parse(data),
          };
        } catch (error) {
          sections[id] = {
            status: 'error',
            error: {
              code: 'RESPONSE_SCHEMA_ERROR',
              message: 'Unexpected response from the server.',
            },
          };
          logger.warn(
            {
              operation,
              section: id,
              ...(error instanceof z.ZodError
                ? { issues: error.issues.map((issue) => ({ path: issue.path, code: issue.code })) }
                : {}),
            },
            'Invalid feature catalogue sample',
          );
        }
      }
      const features = native.features.map((row) => {
        if (!object(row) || typeof row.id !== 'string') throw new Error('Invalid feature item');
        const section = sections[row.id];
        return {
          ...row,
          sample:
            object(section) && (section.status === 'ok' || section.status === 'stale')
              ? (section.data ?? null)
              : null,
        };
      });
      return { ...native, features, sections };
    },
  };
}
