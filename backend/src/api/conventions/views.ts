import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import type { Model } from './pages.js';
import specification from './views.json' with { type: 'json' };
import { cursorCodec, cursorHashSchema, equalCursorPart } from './cursor-tokens.js';
import { cataloguePageQuery, cataloguePolicy } from './catalogues.js';
import { historyPolicy } from './histories.js';
import native from './pages.json' with { type: 'json' };
import { requestContext } from '../../lib/request-context.js';
import { wantsCanonical } from './negotiation.js';
import { CursorInputError } from '../../lib/cursor-error.js';
import { compileEndpointMatcher } from '../endpoint-matcher.js';

const policies = z
  .record(
    z.string(),
    z
      .object({
        fields: z.record(
          z.string(),
          z.object({ identity: z.array(z.string().min(1)).min(1) }).strict(),
        ),
        selection: z.literal('current-view'),
      })
      .strict(),
  )
  .parse(specification.views);
const exclusions = z
  .record(
    z.string(),
    z.object({ fields: z.array(z.string()).min(1), reason: z.string().min(1) }).strict(),
  )
  .parse(specification.excluded);
const payload = z
  .object({
    field: z.string().min(1).max(100),
    offset: z.number().int().min(1).max(1000000),
    expires: z.number().int().positive(),
    scope: cursorHashSchema,
    view: cursorHashSchema,
  })
  .strict();
const tokens = cursorCodec('view', 'vv1', payload);
const selection = z
  .object({ kind: z.literal('current-view'), size: z.number().int().nonnegative() })
  .strict();
const nextCursor = z.string().min(1).max(512).nullable();
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
function responseBranches(schema: Record<string, unknown>): Record<string, unknown>[] {
  return [
    schema,
    ...['anyOf', 'oneOf'].flatMap((key) => {
      const branches = schema[key];
      return Array.isArray(branches) ? branches.filter(object).flatMap(responseBranches) : [];
    }),
  ];
}
const expired = (): never => {
  throw new CursorInputError(
    'CURSOR_EXPIRED',
    'The collection view changed or expired; refresh the first page.',
  );
};
export const viewPolicy = (operation: string) => policies[operation];
export function viewPageQuery(operation: string) {
  const policy = policies[operation];
  if (!policy) return;
  const fields = Object.keys(policy.fields);
  if (!fields.length) throw new Error('Empty view policy: ' + operation);
  return cataloguePageQuery.extend(
    fields.length > 1 ? { collection: z.enum(fields).optional() } : {},
  );
}
export function createViewQueries(endpoints: Endpoint[]): RequestHandler {
  const match = compileEndpointMatcher(endpoints);
  return (req, res, next) => {
    if (!wantsCanonical(req)) return next();
    const endpoint = match(req.method, req.path);
    if (!endpoint) return next();
    const operation = endpoint.method.toUpperCase() + ' ' + endpoint.path,
      policy = policies[operation],
      querySchema = viewPageQuery(operation);
    if (!policy || !querySchema) return next();
    const query = querySchema.parse(req.query),
      fields = Object.keys(policy.fields),
      frame = {
        operation,
        cursor: query.cursor,
        pageSize: query.pageSize,
        collection:
          'collection' in query && typeof query.collection === 'string'
            ? query.collection
            : undefined,
        scopes: Object.fromEntries(
          fields.map((field) => [field, tokens.scope(req, res, operation, field, ['collection'])]),
        ),
      };
    const at = req.url.indexOf('?'),
      path = at < 0 ? req.url : req.url.slice(0, at),
      parameters = new URLSearchParams(at < 0 ? '' : req.url.slice(at + 1));
    parameters.delete('cursor');
    parameters.delete('pageSize');
    if (fields.length > 1) parameters.delete('collection');
    const search = parameters.toString();
    req.url = path + (search ? '?' + search : '');
    const context = requestContext.getStore();
    if (context) {
      context.view = frame;
      next();
    } else requestContext.run({ requestId: randomUUID(), view: frame }, next);
  };
}
function identity(row: unknown, paths: string[]) {
  return paths.map((path) => {
    let value = row;
    for (const key of path.split('.')) value = object(value) ? value[key] : undefined;
    return value ?? null;
  });
}
export function viewPageModel(operation: string, base: Model): Model {
  const policy = policies[operation];
  if (!policy) return base;
  if (!(base.schema instanceof z.ZodObject))
    throw new Error('Invalid collection view: ' + operation);
  const fields = Object.keys(policy.fields),
    single = fields.length === 1,
    shape: { -readonly [Key in keyof z.ZodRawShape]: z.ZodRawShape[Key] } = {
      ...base.schema.shape,
    };
  if (!fields.length || shape.nextCursor || shape.selection)
    throw new Error('Conflicting collection view: ' + operation);
  for (const field of fields) {
    const fieldSchema = shape[field];
    if (!(fieldSchema instanceof z.ZodArray) || (single && field !== 'items' && shape.items))
      throw new Error('Invalid view collection: ' + operation + ' ' + field);
    if (single) {
      delete shape[field];
      shape.items = fieldSchema;
      shape.nextCursor = nextCursor;
      shape.selection = selection;
    } else shape[field] = z.object({ items: fieldSchema, nextCursor, selection }).strict();
  }
  return {
    schema: z.object(shape).strict(),
    convert(validated) {
      const value = base.convert(validated);
      if (!object(value)) throw new Error('Invalid collection response');
      const context = requestContext.getStore()?.view,
        frame = context?.operation === operation ? context : undefined,
        cursor = frame?.cursor ? tokens.decode(frame.cursor) : undefined;
      if (cursor && !policy.fields[cursor.field]) return expired();
      if (cursor && frame?.collection && frame.collection !== cursor.field)
        throw new CursorInputError(
          'INVALID_CURSOR',
          'The cursor belongs to a different collection.',
        );
      const output: Record<string, unknown> = { ...value };
      for (const field of fields) {
        const rows = value[field];
        if (!Array.isArray(rows)) throw new Error('Invalid view collection data');
        const view = tokens.hash(
            'view',
            JSON.stringify(rows.map((row) => identity(row, policy.fields[field]!.identity))),
          ),
          pageSize = frame?.pageSize ?? 50;
        let offset = 0;
        if (cursor?.field === field) {
          if (
            cursor.expires <= Date.now() ||
            !equalCursorPart(cursor.scope, frame!.scopes[field]!) ||
            !equalCursorPart(cursor.view, view)
          )
            return expired();
          if (cursor.offset >= rows.length) return expired();
          offset = cursor.offset;
        }
        const end = Math.min(rows.length, offset + pageSize);
        let next: string | null = null;
        if (end < rows.length) {
          if (!frame) throw new Error('Collection view cursor context is missing');
          next = tokens.encode({
            field,
            offset: end,
            expires: Date.now() + 600000,
            scope: frame.scopes[field]!,
            view,
          });
        }
        const page = {
          items: rows.slice(offset, end),
          nextCursor: next,
          selection: { kind: 'current-view' as const, size: rows.length },
        };
        if (single) {
          if (field !== 'items') delete output[field];
          Object.assign(output, page);
        } else output[field] = page;
      }
      return output;
    },
  };
}
function hasIdentity(schema: unknown, path: string[]): boolean {
  const [property, ...rest] = path;
  if (!property) return schema !== undefined;
  if (!object(schema)) return false;
  if (object(schema.properties)) return hasIdentity(schema.properties[property], rest);
  const variants = schema.anyOf ?? schema.oneOf;
  return (
    Array.isArray(variants) &&
    variants.length > 0 &&
    variants.every((variant) => hasIdentity(variant, path))
  );
}

export function assertViewPolicies(endpoints: Endpoint[]) {
  const operations = new Map(
    endpoints
      .filter((endpoint) => endpoint.response)
      .map((endpoint) => [endpoint.method.toUpperCase() + ' ' + endpoint.path, endpoint]),
  );
  for (const [operation, policy] of Object.entries(policies)) {
    const endpoint = operations.get(operation);
    if (!endpoint?.response) throw new Error('Obsolete collection view: ' + operation);
    const schema = z.toJSONSchema(endpoint.response, { target: 'draft-2020-12' });
    for (const [field, rule] of Object.entries(policy.fields)) {
      const fieldSchema = schema.properties?.[field];
      if (!object(fieldSchema) || fieldSchema.type !== 'array' || !object(fieldSchema.items))
        throw new Error('Invalid view field: ' + operation + ' ' + field);
      for (const identity of rule.identity)
        if (!hasIdentity(fieldSchema.items, identity.split('.')))
          throw new Error('Invalid view identity: ' + operation + ' ' + field + ' ' + identity);
    }
  }
  const nativeOperations = new Set(Object.keys(native.native));
  let arrays = 0;
  for (const [operation, endpoint] of operations) {
    if (endpoint.method !== 'get') continue;
    const schema = z.toJSONSchema(endpoint.response!, { target: 'draft-2020-12' });
    for (const branch of responseBranches(schema))
      for (const [field, definition] of Object.entries(
        object(branch.properties) ? branch.properties : {},
      )) {
        if (!object(definition) || definition.type !== 'array') continue;
        arrays++;
        if (
          nativeOperations.has(operation) ||
          cataloguePolicy(operation) ||
          historyPolicy(operation) ||
          policies[operation]?.fields[field] ||
          exclusions[operation]?.fields.includes(field)
        )
          continue;
        throw new Error('Unclassified collection field: ' + operation + ' ' + field);
      }
  }
  for (const [operation, exception] of Object.entries(exclusions)) {
    const endpoint = operations.get(operation);
    if (!endpoint?.response) throw new Error('Obsolete collection exclusion: ' + operation);
    const schema = z.toJSONSchema(endpoint.response, { target: 'draft-2020-12' });
    for (const field of exception.fields)
      if (
        !responseBranches(schema).some(
          (branch) =>
            object(branch.properties) &&
            object(branch.properties[field]) &&
            branch.properties[field].type === 'array',
        )
      )
        throw new Error('Obsolete excluded field: ' + operation + ' ' + field);
  }
  return {
    operations: Object.keys(policies).length,
    fields: Object.values(policies).reduce(
      (sum, policy) => sum + Object.keys(policy.fields).length,
      0,
    ),
    arrays,
  };
}
