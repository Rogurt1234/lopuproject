import { z } from 'zod';
import type { Model } from './pages.js';
import specification from './data-labels.json' with { type: 'json' };
import { requestContext } from '../../lib/request-context.js';
import { uiCatalogueMessages } from '../../lib/localization.js';
import { explicitSchemaTypes } from './schema-types.js';
import {
  countryProfileLabels,
  indicatorDataLabel,
  outlookDataText,
  selectedDataLabel,
  weatherDataLabel,
} from '../../lib/ui-data.js';

type Schema = Record<string, unknown>;
type JsonSchema = Parameters<typeof z.fromJSONSchema>[0];
const ruleSchema = z
  .object({
    pointer: z.string(),
    kind: z.enum(['labels', 'weather', 'outlook', 'country-profile', 'country-indicator']),
    fields: z.array(z.string()).optional(),
  })
  .strict();
type Rule = z.infer<typeof ruleSchema>;
const policies = z.record(z.string(), z.array(ruleSchema)).parse(specification.operations);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const pointerKey = (pointer: string) => pointer.replace(/\/(?:anyOf|oneOf)\/\d+/g, '');
const key = (rule: Rule) =>
  JSON.stringify([rule.pointer, rule.kind, [...(rule.fields ?? [])].sort()]);
function numeric(node: unknown): boolean {
  if (!object(node)) return false;
  return (
    node.type === 'number' ||
    node.type === 'integer' ||
    (Array.isArray(node.type) &&
      node.type.some((type) => type === 'number' || type === 'integer')) ||
    (Array.isArray(node.anyOf ?? node.oneOf) &&
      ((node.anyOf ?? node.oneOf) as unknown[]).some(numeric))
  );
}
function bindings(operation: string, node: Schema, pointer: string): Rule[] {
  if (!object(node.properties)) return [];
  const props = node.properties,
    rows: Rule[] = [],
    fields = Object.keys(props)
      .filter((field) => field.endsWith('_et') && props[field.slice(0, -3) + '_en'])
      .map((field) => field.slice(0, -3))
      .sort();
  const add = (kind: Rule['kind'], fields?: string[]) =>
    rows.push({ pointer: pointerKey(pointer), kind, ...(fields ? { fields } : {}) });
  if (fields.length) add('labels', fields);
  if (numeric(props.code) && (props.tempC || props.minC)) add('weather');
  if (props.date && props.outlook && props.text && (props.averageFinal || props.avgFinalCentsKwh))
    add('outlook');
  if (
    operation === 'GET /countries/:iso2' &&
    props.capital &&
    props.population &&
    props.currencies &&
    props.languages &&
    props.flagSvgUrl
  )
    add('country-profile');
  if (operation === 'GET /countries/:iso2' && props.id && props.name && props.values && props.unit)
    add('country-indicator');
  return rows;
}
const nullableText = { type: ['string', 'null'] };
function localizedSchema(rules: Rule[], existing: unknown): Schema {
  const properties: Schema =
    object(existing) && object(existing.properties) ? { ...existing.properties } : {};
  const names = {
    type: 'array',
    items: {
      type: 'object',
      properties: { code: { type: 'string' }, name: nullableText },
      required: ['code', 'name'],
      additionalProperties: false,
    },
  };
  for (const rule of rules) {
    if (rule.kind === 'labels')
      for (const field of rule.fields ?? []) properties[field] = nullableText;
    if (rule.kind === 'weather') properties.description = nullableText;
    if (rule.kind === 'outlook') properties.text = nullableText;
    if (rule.kind === 'country-indicator') properties.name = nullableText;
    if (rule.kind === 'country-profile') {
      properties.currencies = names;
      properties.languages = names;
    }
  }
  return {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}
type Context = {
  locale: NonNullable<ReturnType<typeof requestContext.getStore>>['locale'];
  country?: string;
  unknown: string;
};
type Transform = (value: unknown, context: Context) => unknown;
export function dataLabelModel(operation: string, base: Model): Model {
  const expected = new Set((policies[operation] ?? []).map(key)),
    found = new Set<string>();
  let changed = false;
  function compile(node: Schema, pointer = ''): { schema: Schema; convert: Transform } {
    const rules = bindings(operation, node, pointer);
    for (const rule of rules) {
      const identity = key(rule);
      if (!expected.has(identity))
        throw new Error('Unclassified localized data binding: ' + operation + ' ' + identity);
      found.add(identity);
    }
    if (rules.length) changed = true;
    const union = Array.isArray(node.anyOf)
      ? 'anyOf'
      : Array.isArray(node.oneOf)
        ? 'oneOf'
        : undefined;
    if (union) {
      const branches = (node[union] as Schema[]).map((child, index) => ({
        native: z.fromJSONSchema(explicitSchemaTypes(child) as JsonSchema),
        ...compile(child, pointer + '/' + union + '/' + index),
      }));
      return {
        schema: { ...node, [union]: branches.map((branch) => branch.schema) },
        convert(value, context) {
          const branch = branches.find((branch) => branch.native.safeParse(value).success);
          if (!branch) throw new Error('Localized union has no matching source branch');
          return branch.convert(value, context);
        },
      };
    }
    const children = object(node.properties)
      ? Object.fromEntries(
          Object.entries(node.properties)
            .filter((entry): entry is [string, Schema] => object(entry[1]))
            .map(([field, child]) => [field, compile(child, pointer + '/properties/' + field)]),
        )
      : {};
    const item = object(node.items) ? compile(node.items, pointer + '/items') : undefined;
    const schema: Schema = {
      ...node,
      ...(object(node.properties)
        ? {
            properties: Object.fromEntries(
              Object.entries(children).map(([field, child]) => [field, child.schema]),
            ),
          }
        : {}),
      ...(item ? { items: item.schema } : {}),
    };
    if (rules.length && object(schema.properties)) {
      schema.properties.localized = localizedSchema(rules, schema.properties.localized);
      schema.required = [
        ...new Set([...(Array.isArray(node.required) ? node.required : []), 'localized']),
      ];
    }
    return {
      schema,
      convert(value, context) {
        if (item && Array.isArray(value)) return value.map((row) => item.convert(row, context));
        if (!object(value)) return value;
        const output = { ...value };
        for (const [field, child] of Object.entries(children))
          if (Object.hasOwn(value, field)) output[field] = child.convert(value[field], context);
        if (rules.length) {
          const localized = object(output.localized) ? { ...output.localized } : {},
            locale = context.locale ?? 'et';
          for (const rule of rules) {
            if (rule.kind === 'labels')
              for (const field of rule.fields ?? [])
                localized[field] = selectedDataLabel(value, field, locale);
            if (rule.kind === 'weather')
              localized.description = weatherDataLabel(value.code, locale, context.unknown);
            if (rule.kind === 'outlook') localized.text = outlookDataText(value, locale);
            if (rule.kind === 'country-indicator')
              localized.name = indicatorDataLabel(value.id, locale);
            if (rule.kind === 'country-profile')
              Object.assign(localized, countryProfileLabels(value, context.country, locale));
          }
          output.localized = localized;
        }
        return output;
      },
    };
  }
  const compiled = compile(z.toJSONSchema(base.schema, { target: 'draft-2020-12' }) as Schema);
  if (found.size !== expected.size)
    throw new Error('Obsolete localized data binding: ' + operation);
  if (!changed) return base;
  return {
    schema: z.fromJSONSchema(explicitSchemaTypes(compiled.schema) as JsonSchema),
    convert(validated) {
      const value = base.convert(validated),
        locale = requestContext.getStore()?.locale ?? 'et';
      return compiled.convert(value, {
        locale,
        country: object(value) && typeof value.iso2 === 'string' ? value.iso2 : undefined,
        unknown: uiCatalogueMessages(locale)['weather.unknown']!,
      });
    },
  };
}
