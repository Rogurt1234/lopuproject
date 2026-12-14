import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import specification from './pages.json' with { type: 'json' };
const native = z.record(z.string(), z.string()).parse(specification.native);
export type Model = { schema: z.ZodType; convert: (validated: unknown) => unknown };
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
export function nativePageModel(operation: string, base: Model): Model {
  const field = native[operation];
  if (!field || field === 'items') return base;
  if (
    !(base.schema instanceof z.ZodObject) ||
    !(base.schema.shape[field] instanceof z.ZodArray) ||
    !base.schema.shape.nextCursor ||
    base.schema.shape.items
  )
    throw new Error('Invalid canonical page mapping: ' + operation);
  const shape: { -readonly [Key in keyof z.ZodRawShape]: z.ZodRawShape[Key] } = {
    ...base.schema.shape,
    items: base.schema.shape[field],
  };
  delete shape[field];
  return {
    schema: z.object(shape).strict(),
    convert(validated) {
      const value = base.convert(validated);
      if (!object(value) || !Array.isArray(value[field]))
        throw new Error('Invalid canonical collection');
      const output: Record<string, unknown> = { ...value, items: value[field] };
      delete output[field];
      return output;
    },
  };
}
export function assertNativePageCoverage(endpoints: Endpoint[]) {
  const found = new Set<string>();
  for (const endpoint of endpoints) {
    if (!endpoint.response) continue;
    const schema = z.toJSONSchema(endpoint.response, { target: 'draft-2020-12' });
    if (!schema.properties?.nextCursor) continue;
    const operation = endpoint.method.toUpperCase() + ' ' + endpoint.path,
      field = native[operation],
      property = field ? schema.properties[field] : undefined;
    if (!object(property) || property.type !== 'array')
      throw new Error('Undocumented canonical page: ' + operation);
    found.add(operation);
  }
  for (const operation of Object.keys(native))
    if (!found.has(operation)) throw new Error('Obsolete canonical page mapping: ' + operation);
  return found.size;
}
