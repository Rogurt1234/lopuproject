import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import type { Model } from './pages.js';
import specification from './embedded-sections.json' with { type: 'json' };

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
let registered = new Map<string, Endpoint>();
export function assertEmbeddedPolicies(endpoints: Endpoint[]) {
  const expected = new Map(
    specification.bindings.map((binding) => [
      specification.operation + ' ' + binding.sectionPointer,
      binding,
    ]),
  );
  const found = new Set<string>();
  for (const endpoint of endpoints) {
    if (
      !endpoint.response ||
      endpoint.binary ||
      endpoint.stream ||
      ['/health', '/me/export'].includes(endpoint.path)
    )
      continue;
    const operation = endpoint.method.toUpperCase() + ' ' + endpoint.path,
      schema = z.toJSONSchema(endpoint.response, { target: 'draft-2020-12' });
    function walk(node: unknown, pointer = '') {
      if (!object(node) && !Array.isArray(node)) return;
      if (object(node) && object(node.properties) && node.properties.sections && pointer) {
        const key = operation + ' ' + pointer + '/properties/sections';
        if (!expected.has(key)) throw new Error('Unclassified nested aggregate: ' + key);
        found.add(key);
      }
      for (const [key, value] of Object.entries(node))
        if (value && typeof value === 'object') walk(value, pointer + '/' + key);
    }
    walk(schema);
  }
  for (const key of expected.keys())
    if (!found.has(key)) throw new Error('Obsolete nested aggregate binding: ' + key);
  return { operations: 1, bindings: expected.size };
}
export function configureEmbeddedSchemas(endpoints: Endpoint[]) {
  assertEmbeddedPolicies(endpoints);
  registered = new Map(
    endpoints.map((endpoint) => [endpoint.method.toUpperCase() + ' ' + endpoint.path, endpoint]),
  );
}
export function embeddedSceneModel(
  operation: string,
  base: Model,
  resolve: (endpoint: Endpoint) => Model,
): Model {
  if (operation !== specification.operation) return base;
  if (
    !(base.schema instanceof z.ZodObject) ||
    !(base.schema.shape[specification.collection] instanceof z.ZodArray)
  )
    throw new Error('Invalid embedded scene collection');
  const collection = base.schema.shape[specification.collection],
    element = collection.element;
  if (!(element instanceof z.ZodUnion) && !(element instanceof z.ZodDiscriminatedUnion))
    throw new Error('Invalid embedded scene variants');
  const bindings = new Map(
    specification.bindings.map((binding) => {
      const endpoint = registered.get(binding.operation);
      if (!endpoint?.response) throw new Error('Missing embedded source: ' + binding.operation);
      return [binding.type, { endpoint, model: resolve(endpoint) }];
    }),
  );
  const found = new Set<string>();
  const variants = element.options.map((option) => {
    if (!(option instanceof z.ZodObject)) throw new Error('Invalid embedded scene schema');
    const tagSchema = option.shape[specification.discriminator];
    if (!tagSchema) throw new Error('Missing embedded scene discriminator');
    const tag = z.toJSONSchema(tagSchema, { target: 'draft-2020-12' }).const;
    if (typeof tag !== 'string') throw new Error('Invalid embedded scene discriminator');
    const binding = bindings.get(tag);
    if (!binding) return option;
    found.add(tag);
    return option.extend({ data: binding.model.schema });
  });
  if (found.size !== bindings.size) throw new Error('Missing embedded scene variant');
  const [first, ...rest] = variants;
  if (!first) throw new Error('Empty embedded scene union');
  return {
    schema: base.schema.extend({ [specification.collection]: z.array(z.union([first, ...rest])) }),
    convert(validated) {
      const normalized = base.convert(validated);
      if (!object(validated) || !object(normalized))
        throw new Error('Invalid embedded scene response');
      const raw = validated[specification.collection],
        rows = normalized[specification.collection];
      if (!Array.isArray(raw) || !Array.isArray(rows) || raw.length !== rows.length)
        throw new Error('Embedded scene alignment changed');
      const scenes = rows.map((row, index) => {
        const source = raw[index];
        if (!object(source) || !object(row) || source.id !== row.id)
          throw new Error('Embedded scene identity changed');
        const tag = source[specification.discriminator],
          binding = typeof tag === 'string' ? bindings.get(tag) : undefined;
        if (!binding) return row;
        // Delegate from native data; the parent's temporary output already contains money values.
        const data = binding.model.convert(binding.endpoint.response!.parse(source.data));
        return { ...row, data: binding.model.schema.parse(data) };
      });
      return { ...normalized, [specification.collection]: scenes };
    },
  };
}
