import { z } from 'zod';
import specification from './money-rules.json' with { type: 'json' };
import { explicitSchemaTypes } from './schema-types.js';

type Schema = Record<string, unknown>;
type JsonSchema = Parameters<typeof z.fromJSONSchema>[0];
const ruleSchema = z
  .object({
    operation: z.string(),
    direction: z.enum(['response', 'body']),
    pointer: z.string(),
    field: z.string(),
    name: z.string(),
    unit: z.string(),
    factor: z.number().positive(),
    currency: z.string(),
    incVat: z.boolean().nullable(),
    conditionalUnit: z.literal(true).optional(),
    conditionalCurrencyUnit: z.literal(true).optional(),
    array: z.literal(true).optional(),
  })
  .strict();
type Rule = z.infer<typeof ruleSchema>;
export type MonetaryRule = Rule;
const rules = z.array(ruleSchema).parse(specification.rules);
export const monetaryRules = (operation: string, direction: Rule['direction']) =>
  rules
    .filter((rule) => rule.operation === operation && rule.direction === direction)
    .map((rule) => ({ ...rule }));
const priorities = [
  'spotCentsKwh',
  'avgSpotCentsKwh',
  'avgPriceEurMwh',
  'avgSpotEurMwh',
  'priceEurMwh',
  'priceCentsKwh',
  'avgPriceCentsKwh',
  'price',
  'avgPrice',
];
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
function nullable(schema: Schema): boolean {
  return (
    schema.type === 'null' ||
    (Array.isArray(schema.type) && schema.type.includes('null')) ||
    ((schema.anyOf ?? schema.oneOf ?? []) as Schema[]).some((branch) => branch.type === 'null')
  );
}
function moneySchema(original: Schema, rule: Rule, unit?: string): Schema {
  if (rule.conditionalUnit && unit === '%') return original;
  const amount: Schema = { ...original, type: 'number' };
  delete amount.anyOf;
  delete amount.oneOf;
  delete amount.default;
  for (const bound of ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf'])
    if (typeof original[bound] === 'number') amount[bound] = original[bound] * rule.factor;
  const shape = {
    type: 'object',
    properties: {
      amount,
      currency:
        rule.currency === 'EUR' ? { type: 'string', const: 'EUR' } : { type: ['string', 'null'] },
      unit: {
        type: 'string',
        const: rule.conditionalUnit ? (unit === 'c/kWh' ? 'c/kWh' : 'month') : rule.unit,
      },
      incVat: { type: rule.incVat === null ? 'null' : 'boolean', const: rule.incVat },
    },
    required: ['amount', 'currency', 'unit', 'incVat'],
    additionalProperties: false,
  };
  return nullable(original) ? { anyOf: [shape, { type: 'null' }] } : shape;
}
function selectedRules(map: Map<string, Rule>, pointer: string, properties: Schema) {
  const selected = new Map<string, Rule>();
  const rank = (field: string) => (priorities.includes(field) ? priorities.indexOf(field) : 100);
  for (const field of Object.keys(properties)) {
    const rule = map.get(pointer + '/properties/' + field);
    if (rule && (!selected.has(rule.name) || rank(field) < rank(selected.get(rule.name)!.field)))
      selected.set(rule.name, rule);
  }
  return selected;
}
function fieldName(key: string, schema: Schema, rule?: Rule) {
  return rule?.name ?? (key === 'unit' && schema.const === 'EUR/MWh' ? 'sourceUnit' : key);
}
function convertSchema(
  schema: Schema,
  map: Map<string, Rule>,
  pointer = '',
  unit?: string,
): Schema {
  const out = structuredClone(schema);
  for (const union of ['anyOf', 'oneOf'] as const)
    if (Array.isArray(schema[union]))
      out[union] = (schema[union] as Schema[]).map((branch, index) =>
        convertSchema(branch, map, pointer + '/' + union + '/' + index, unit),
      );
  if (object(schema.items)) out.items = convertSchema(schema.items, map, pointer + '/items', unit);
  const properties = schema.properties;
  if (!object(properties)) return out;
  const selected = selectedRules(map, pointer, properties);
  if ([...selected.values()].some((rule) => rule.conditionalUnit) && unit === undefined) {
    const units = (properties.unit as Schema).enum as string[];
    return {
      oneOf: units.map((value) =>
        convertSchema(
          {
            ...schema,
            properties: {
              ...properties,
              unit: { type: 'string', const: value },
            },
          },
          map,
          pointer,
          value,
        ),
      ),
    };
  }
  const fields: Schema = {},
    required = new Set<string>();
  for (const [key, raw] of Object.entries(properties)) {
    const child = raw as Schema,
      rule = map.get(pointer + '/properties/' + key),
      name = fieldName(key, child, rule);
    if (rule && selected.get(name)?.field !== key) continue;
    fields[name] = rule?.array
      ? { ...child, items: moneySchema(child.items as Schema, rule) }
      : rule?.conditionalCurrencyUnit
        ? { anyOf: [child, moneySchema(child, rule)] }
        : rule
          ? moneySchema(child, rule, unit)
          : convertSchema(child, map, pointer + '/properties/' + key, unit);
    if ((schema.required as string[] | undefined)?.includes(key)) required.add(name);
  }
  out.properties = fields;
  if (schema.required) out.required = [...required];
  return out;
}
const validators = new WeakMap<object, z.ZodType>();
function fits(schema: Schema, value: unknown) {
  let validator = validators.get(schema);
  if (!validator) {
    // These are JSON Schema nodes emitted by the original Zod response schema.
    validator = z.fromJSONSchema(schema as JsonSchema);
    validators.set(schema, validator);
  }
  return validator.safeParse(value).success;
}
function currency(rule: Rule, ancestors: Record<string, unknown>[]): string | null {
  if (rule.currency === 'EUR') return 'EUR';
  if (rule.currency.startsWith('sibling:')) {
    const value = ancestors.at(-1)?.[rule.currency.slice(8)];
    return typeof value === 'string' ? value : null;
  }
  for (const value of [...ancestors].reverse()) {
    if (typeof value.currency === 'string') return value.currency;
    if (object(value.quote) && typeof value.quote.currency === 'string')
      return value.quote.currency;
    if (object(value.instrument) && typeof value.instrument.currency === 'string')
      return value.instrument.currency;
  }
  return null;
}
function money(
  value: unknown,
  rule: Rule,
  ancestors: Record<string, unknown>[],
  unit?: string,
): unknown {
  if (value === null || (rule.conditionalUnit && unit === '%')) return value;
  let code = currency(rule, ancestors);
  if (rule.conditionalCurrencyUnit) {
    const source = [...ancestors].reverse().find((parent) => typeof parent.unit === 'string')?.unit;
    if (typeof source !== 'string' || !/^([A-Z]{3})(?:$|\/)/.test(source)) return value;
    code = source.slice(0, 3);
  }
  if (typeof value !== 'number') throw new Error('Invalid monetary response value');
  return {
    amount: value * rule.factor,
    currency: code,
    unit: rule.conditionalUnit ? (unit === 'c/kWh' ? 'c/kWh' : 'month') : rule.unit,
    incVat: rule.incVat,
  };
}
function convert(
  value: unknown,
  schema: Schema,
  map: Map<string, Rule>,
  pointer = '',
  ancestors: Record<string, unknown>[] = [],
  unit?: string,
): unknown {
  if (value === null || value === undefined) return value;
  for (const union of ['anyOf', 'oneOf'] as const)
    if (Array.isArray(schema[union])) {
      const branches = schema[union] as Schema[],
        index = branches.findIndex((branch) => fits(branch, value));
      if (index < 0) throw new Error('No matching monetary schema branch');
      return convert(
        value,
        branches[index]!,
        map,
        pointer + '/' + union + '/' + index,
        ancestors,
        unit,
      );
    }
  if (Array.isArray(value))
    return object(schema.items)
      ? value.map((item) =>
          convert(item, schema.items as Schema, map, pointer + '/items', ancestors, unit),
        )
      : value;
  if (!object(value) || !object(schema.properties)) return value;
  const properties = schema.properties,
    selected = selectedRules(map, pointer, properties),
    next = [...ancestors, value],
    currentUnit = typeof value.unit === 'string' ? value.unit : unit,
    out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const child = properties[key];
    if (!object(child)) {
      out[key] = item;
      continue;
    }
    const rule = map.get(pointer + '/properties/' + key),
      name = fieldName(key, child, rule);
    if (rule && selected.get(name)?.field !== key) continue;
    out[name] =
      rule?.array && Array.isArray(item)
        ? item.map((entry) => money(entry, rule, next))
        : rule
          ? money(item, rule, next, currentUnit)
          : convert(item, child, map, pointer + '/properties/' + key, next, currentUnit);
  }
  return out;
}
export function monetaryModel(operation: string, original: z.ZodType, containerPointer = '') {
  let node: unknown = z.toJSONSchema(original, { target: 'draft-2020-12' });
  for (const token of containerPointer.split('/').slice(1))
    node =
      object(node) || Array.isArray(node)
        ? Reflect.get(node, token.replaceAll('~1', '/').replaceAll('~0', '~'))
        : undefined;
  if (!object(node) || (containerPointer && node.type !== 'object' && node.type !== 'array'))
    throw new Error('Invalid monetary container: ' + operation + containerPointer);
  const schema = node,
    entries = rules
      .filter(
        (rule) =>
          rule.operation === operation &&
          rule.direction === 'response' &&
          rule.pointer.startsWith(containerPointer + '/'),
      )
      .map((rule) => ({ ...rule, pointer: rule.pointer.slice(containerPointer.length) })),
    map = new Map(entries.map((rule) => [rule.pointer, rule])),
    jsonSchema = convertSchema(schema, map);
  return {
    schema: z.fromJSONSchema(jsonSchema as JsonSchema),
    convert: (validated: unknown) => convert(validated, schema, map),
  };
}
export function assertMonetaryRules(operation: string, original: z.ZodType) {
  const schema = z.toJSONSchema(original, { target: 'draft-2020-12' }) as Schema;
  for (const rule of rules.filter(
    (entry) => entry.operation === operation && entry.direction === 'response',
  )) {
    let node: unknown = schema;
    for (const token of rule.pointer.split('/').slice(1))
      node =
        object(node) || Array.isArray(node)
          ? Reflect.get(node, token.replaceAll('~1', '/').replaceAll('~0', '~'))
          : undefined;
    if (!node) throw new Error('Obsolete monetary contract rule: ' + operation + rule.pointer);
  }
}

const inputValidators = new WeakMap<object, z.ZodType>();
function inputFits(schema: Schema, value: unknown) {
  let validator = inputValidators.get(schema);
  if (!validator) {
    validator = z.fromJSONSchema(explicitSchemaTypes(schema) as JsonSchema);
    inputValidators.set(schema, validator);
  }
  return validator.safeParse(value).success;
}
function inputFailure(path: PropertyKey[], message: string): never {
  throw new z.ZodError([
    {
      code: 'custom',
      path: path.filter((part): part is string | number => typeof part !== 'symbol'),
      message,
    },
  ]);
}
function invert(
  value: unknown,
  original: Schema,
  canonical: Schema,
  map: Map<string, Rule>,
  pointer = '',
  ancestors: Record<string, unknown>[] = [],
  path: PropertyKey[] = [],
  unit?: string,
): unknown {
  if (value === null || value === undefined) return value;
  for (const union of ['anyOf', 'oneOf'] as const)
    if (Array.isArray(original[union])) {
      const source = original[union] as Schema[],
        translated = canonical[union];
      if (!Array.isArray(translated) || translated.length !== source.length)
        throw new Error('Input union binding changed');
      const index = translated.findIndex((branch) => object(branch) && inputFits(branch, value));
      if (index < 0) return inputFailure(path, 'No canonical input variant matches.');
      return invert(
        value,
        source[index]!,
        translated[index] as Schema,
        map,
        pointer + '/' + union + '/' + index,
        ancestors,
        path,
        unit,
      );
    }
  // Conditional tariff units introduce canonical variants around one native object.
  for (const union of ['anyOf', 'oneOf'] as const)
    if (Array.isArray(canonical[union])) {
      const branch = (canonical[union] as Schema[]).find((branch) => inputFits(branch, value));
      if (!branch) return inputFailure(path, 'No canonical input variant matches.');
      return invert(value, original, branch, map, pointer, ancestors, path, unit);
    }
  if (Array.isArray(value))
    return object(original.items) && object(canonical.items)
      ? value.map((row, index) =>
          invert(
            row,
            original.items as Schema,
            canonical.items as Schema,
            map,
            pointer + '/items',
            ancestors,
            [...path, index],
            unit,
          ),
        )
      : value;
  if (!object(value) || !object(original.properties) || !object(canonical.properties)) return value;
  const selected = selectedRules(map, pointer, original.properties),
    next = [...ancestors, value],
    currentUnit = typeof value.unit === 'string' ? value.unit : unit,
    output: Record<string, unknown> = {};
  for (const [field, source] of Object.entries(original.properties)) {
    if (!object(source)) continue;
    const rule = map.get(pointer + '/properties/' + field),
      name = fieldName(field, source, rule);
    if (!Object.hasOwn(value, name) || (rule && selected.get(name)?.field !== field)) continue;
    const item = value[name],
      target = canonical.properties[name];
    if (!object(target)) throw new Error('Missing canonical input field');
    if (!rule) {
      output[field] = invert(
        item,
        source,
        target,
        map,
        pointer + '/properties/' + field,
        next,
        [...path, name],
        currentUnit,
      );
      continue;
    }
    if (item === null || (rule.conditionalUnit && currentUnit === '%')) {
      output[field] = item;
      continue;
    }
    if (!object(item) || typeof item.amount !== 'number' || !Number.isFinite(item.amount))
      return inputFailure([...path, name, 'amount'], 'A finite monetary amount is required.');
    if (item.currency !== currency(rule, next))
      return inputFailure([...path, name, 'currency'], 'Currency must match the request currency.');
    output[field] = item.amount / rule.factor;
  }
  return output;
}
export function monetaryInputModel(
  operation: string,
  original: z.ZodType,
  entries = monetaryRules(operation, 'body'),
) {
  const native = z.toJSONSchema(original, { target: 'draft-2020-12', io: 'input' }) as Schema;
  for (const rule of entries) {
    let node: unknown = native;
    for (const token of rule.pointer.split('/').slice(1))
      node = object(node) || Array.isArray(node) ? Reflect.get(node, token) : undefined;
    if (!node) throw new Error('Obsolete monetary input rule: ' + operation + rule.pointer);
  }
  const map = new Map(entries.map((rule) => [rule.pointer, rule]));
  let canonical = convertSchema(native, map);
  for (const rule of entries.filter((rule) => rule.currency === 'ancestor:currency')) {
    const sourceCurrency = object(native.properties) ? native.properties.currency : undefined,
      target = object(canonical.properties) ? canonical.properties[rule.name] : undefined;
    if (!object(sourceCurrency) || !object(target) || !object(target.properties))
      throw new Error('Unsupported input currency binding: ' + operation);
    target.properties.currency = structuredClone(sourceCurrency);
    if (!(Array.isArray(native.required) && native.required.includes('currency'))) {
      const without = structuredClone(canonical),
        withPrice = structuredClone(canonical);
      if (!object(without.properties)) throw new Error('Missing optional portfolio input fields');
      without.properties[rule.name] = { not: {} };
      without.required = (Array.isArray(without.required) ? without.required : []).filter(
        (field) => field !== rule.name,
      );
      withPrice.required = [
        ...new Set([
          ...(Array.isArray(withPrice.required) ? withPrice.required : []),
          rule.name,
          'currency',
        ]),
      ];
      canonical = { anyOf: [without, withPrice] };
    }
  }
  const schema = z.fromJSONSchema(explicitSchemaTypes(canonical) as JsonSchema);
  return {
    schema,
    toNative(input: unknown) {
      const parsed = schema.parse(input);
      return original.parse(invert(parsed, native, canonical, map));
    },
  };
}
