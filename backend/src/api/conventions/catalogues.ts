import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import type { Model } from './pages.js';
import specification from './catalogues.json' with { type: 'json' };
import { requestContext } from '../../lib/request-context.js';
import { CursorInputError } from '../../lib/cursor-error.js';
import { cursorCodec, cursorHashSchema, equalCursorPart } from './cursor-tokens.js';
import { wantsCanonical } from './negotiation.js';

const policies = z
  .record(
    z.string(),
    z.object({ field: z.string().min(1), identity: z.array(z.string().min(1)).min(1) }).strict(),
  )
  .parse(specification.catalogues);
export const cataloguePageQuery = z.object({
  cursor: z.string().min(1).max(512).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
const ttl = 10 * 60000,
  payloadSchema = z
    .object({
      field: z.string().min(1).max(100),
      offset: z.number().int().min(1).max(1000000),
      expires: z.number().int().positive(),
      scope: cursorHashSchema,
      view: cursorHashSchema,
    })
    .strict();
const tokens = cursorCodec('catalogue', 'cv1', payloadSchema);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
function invalid(): never {
  throw new CursorInputError(
    'INVALID_CURSOR',
    'The catalogue cursor cannot be verified; refresh the first page.',
  );
}
function expired(): never {
  throw new CursorInputError(
    'CURSOR_EXPIRED',
    'The catalogue view changed or expired; refresh the first page.',
  );
}
function identity(row: unknown, paths: string[]) {
  return paths.map((path) => {
    let value = row;
    for (const key of path.split('.')) value = object(value) ? value[key] : undefined;
    return value ?? null;
  });
}
export function cataloguePolicy(operation: string) {
  return policies[operation];
}
export function createCatalogueQueries(endpoints: Endpoint[]): RequestHandler {
  const routes = new Map(
    endpoints
      .filter((endpoint) => cataloguePolicy(endpoint.method.toUpperCase() + ' ' + endpoint.path))
      .map((endpoint) => [endpoint.method.toUpperCase() + ' ' + endpoint.path, endpoint]),
  );
  return (req, res, next) => {
    const key = req.method + ' ' + req.path.replace(/\/$/, ''),
      endpoint = routes.get(key),
      policy = policies[key];
    if (!endpoint || !policy || !wantsCanonical(req)) return next();
    const query = cataloguePageQuery.parse(req.query),
      frame = {
        operation: key,
        field: policy.field,
        cursor: query.cursor,
        pageSize: query.pageSize,
        scope: tokens.scope(req, res, key, policy.field),
      },
      at = req.url.indexOf('?'),
      path = at < 0 ? req.url : req.url.slice(0, at),
      parameters = new URLSearchParams(at < 0 ? '' : req.url.slice(at + 1));
    parameters.delete('cursor');
    parameters.delete('pageSize');
    const search = parameters.toString();
    req.url = path + (search ? '?' + search : '');
    const context = requestContext.getStore();
    if (context) {
      context.catalogue = frame;
      next();
    } else requestContext.run({ requestId: randomUUID(), catalogue: frame }, next);
  };
}
export function cataloguePageModel(operation: string, base: Model): Model {
  const policy = policies[operation];
  if (!policy) return base;
  if (
    !(base.schema instanceof z.ZodObject) ||
    !(base.schema.shape[policy.field] instanceof z.ZodArray) ||
    base.schema.shape.nextCursor ||
    (policy.field !== 'items' && base.schema.shape.items)
  )
    throw new Error('Invalid catalogue policy: ' + operation);
  const shape: { -readonly [Key in keyof z.ZodRawShape]: z.ZodRawShape[Key] } = {
    ...base.schema.shape,
    items: base.schema.shape[policy.field],
    nextCursor: z.string().min(1).max(512).nullable(),
  };
  if (policy.field !== 'items') delete shape[policy.field];
  return {
    schema: z.object(shape).strict(),
    convert(validated) {
      const value = base.convert(validated);
      if (!object(value)) throw new Error('Invalid catalogue collection');
      const rows = value[policy.field];
      if (!Array.isArray(rows)) throw new Error('Invalid catalogue collection');
      const context = requestContext.getStore()?.catalogue,
        frame = context?.operation === operation ? context : undefined,
        pageSize = frame?.pageSize ?? 50,
        view = tokens.hash(
          'view',
          JSON.stringify(rows.map((row) => identity(row, policy.identity))),
        );
      let offset = 0;
      if (frame?.cursor) {
        const payload = tokens.decode(frame.cursor);
        if (
          payload.expires <= Date.now() ||
          !equalCursorPart(payload.scope, frame.scope) ||
          !equalCursorPart(payload.view, view)
        )
          return expired();
        if (payload.field !== policy.field || payload.offset >= rows.length) return invalid();
        offset = payload.offset;
      }
      const end = Math.min(rows.length, offset + pageSize),
        output: Record<string, unknown> = {
          ...value,
          items: rows.slice(offset, end),
          nextCursor: null,
        };
      if (policy.field !== 'items') delete output[policy.field];
      if (end < rows.length) {
        if (!frame) throw new Error('Catalogue cursor context is missing');
        output.nextCursor = tokens.encode({
          field: policy.field,
          offset: end,
          expires: Date.now() + ttl,
          scope: frame.scope,
          view,
        });
      }
      return output;
    },
  };
}
export function assertCataloguePolicies(endpoints: Endpoint[]) {
  for (const [operation, policy] of Object.entries(policies)) {
    const endpoint = endpoints.find(
      (row) => row.method.toUpperCase() + ' ' + row.path === operation,
    );
    if (!endpoint?.response) throw new Error('Obsolete catalogue policy: ' + operation);
    const schema = z.toJSONSchema(endpoint.response, { target: 'draft-2020-12' }),
      field = schema.properties?.[policy.field];
    if (!object(field) || field.type !== 'array' || !object(field.items))
      throw new Error('Invalid catalogue field: ' + operation);
    for (const identity of policy.identity) {
      let node: unknown = field.items;
      for (const key of identity.split('.'))
        node = object(node) && object(node.properties) ? node.properties[key] : undefined;
      if (!node) throw new Error('Invalid catalogue identity: ' + operation + ' ' + identity);
    }
  }
  return Object.keys(policies).length;
}
