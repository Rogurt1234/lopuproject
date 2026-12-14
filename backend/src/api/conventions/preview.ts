import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import type { Model } from './pages.js';
import specification from './preview-sections.json' with { type: 'json' };
import { monetaryModel } from './money.js';
import { logger } from '../../logger.js';

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
type Sources = { weather: z.ZodType; quote: z.ZodType; money: Model };
let sources: Sources | undefined;
export function previewWeatherSchema() {
  if (!sources) throw new Error('Preview sample schemas are not configured');
  return sources.weather;
}
export function configurePreviewSchemas(endpoints: Endpoint[]) {
  const endpoint = (operation: string) => {
    const value = endpoints.find((row) => row.method.toUpperCase() + ' ' + row.path === operation);
    if (!value?.response) throw new Error('Missing preview source: ' + operation);
    return value;
  };
  const weather = endpoint(specification.weather.operation).response!;
  if (!(weather instanceof z.ZodObject) || !(weather.shape.current instanceof z.ZodObject))
    throw new Error('Invalid preview weather schema');
  const current = { ...weather.shape.current.shape };
  for (const field of specification.weather.omitCurrent) {
    if (!current[field]) throw new Error('Obsolete preview weather field: ' + field);
    delete current[field];
  }
  const fields: Record<string, z.ZodType> = {};
  for (const field of specification.weather.fields) {
    if (!weather.shape[field]) throw new Error('Obsolete preview weather field: ' + field);
    fields[field] = weather.shape[field];
  }
  fields.current = z.object(current).strict();
  const market = endpoint(specification.quote.operation);
  let quote = market.response!;
  const parts = specification.quote.pointer.split('/').slice(1);
  for (let index = 0; index < parts.length; index++) {
    if (parts[index] === 'properties' && quote instanceof z.ZodObject) {
      const field = parts[++index]!;
      if (!quote.shape[field]) throw new Error('Invalid preview quote field');
      quote = quote.shape[field];
    } else if (parts[index] === 'items' && quote instanceof z.ZodArray) {
      const element = quote.element;
      if (!(element instanceof z.ZodType)) throw new Error('Unsupported preview quote schema');
      quote = element;
    } else throw new Error('Invalid preview quote schema path');
  }
  sources = {
    weather: z.object(fields).strict(),
    quote,
    money: monetaryModel(
      specification.quote.operation,
      market.response!,
      specification.quote.pointer,
    ),
  };
}
export function previewSampleModel(operation: string, base: Model): Model {
  if (operation !== specification.operation) return base;
  if (!sources || !(base.schema instanceof z.ZodObject))
    throw new Error('Preview sample schemas are not configured');
  const prepared = sources,
    models = {
      weather: {
        schema: prepared.weather,
        convert: (value: unknown) => prepared.weather.parse(value),
      },
      markets: {
        schema: z.array(prepared.money.schema),
        convert: (value: unknown) =>
          z
            .array(prepared.quote)
            .parse(value)
            .map((row) => prepared.money.convert(row)),
      },
    };
  return {
    schema: base.schema.extend({
      weather: models.weather.schema.nullable(),
      markets: models.markets.schema.nullable(),
    }),
    convert(validated) {
      const native = base.convert(validated);
      if (!object(native) || !object(native.sections))
        throw new Error('Invalid preview sample response');
      const value = { ...native },
        sections = { ...native.sections };
      for (const [field, model] of Object.entries(models)) {
        if (native[field] === null || native[field] === undefined) {
          value[field] = null;
          continue;
        }
        try {
          value[field] = model.schema.parse(model.convert(native[field]));
        } catch (error) {
          value[field] = null;
          sections[field] = {
            status: 'error',
            error: {
              code: 'RESPONSE_SCHEMA_ERROR',
              message: 'Unexpected response from the server.',
            },
          };
          logger.warn(
            {
              operation,
              section: field,
              ...(error instanceof z.ZodError
                ? { issues: error.issues.map((issue) => ({ path: issue.path, code: issue.code })) }
                : {}),
            },
            'Invalid onboarding preview cache sample',
          );
        }
      }
      return { ...value, sections };
    },
  };
}
