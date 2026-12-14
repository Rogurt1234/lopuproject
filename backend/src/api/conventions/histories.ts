import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import type { Model } from './pages.js';
import specification from './histories.json' with { type: 'json' };
import { cursorCodec, cursorHashSchema, equalCursorPart } from './cursor-tokens.js';
import { cataloguePageQuery } from './catalogues.js';
import { requestContext } from '../../lib/request-context.js';
import { wantsCanonical } from './negotiation.js';
import { CursorInputError } from '../../lib/cursor-error.js';

const policies = z
  .record(
    z.string(),
    z
      .object({
        field: z.string(),
        time: z.string(),
        identity: z.string(),
        limitAlias: z.boolean().optional(),
      })
      .strict(),
  )
  .parse(specification.histories);
const payload = z
  .object({
    expires: z.number().int().positive(),
    scope: cursorHashSchema,
    time: z.iso.datetime({ offset: true }),
    id: z.string().min(1).max(100),
  })
  .strict();
const tokens = cursorCodec('history', 'hv1', payload);
type HistoryFrame = {
  operation: string;
  cursor?: string;
  pageSize: number;
  scope: string;
  nextCursor?: string | null;
};
export type HistoryPage = HistoryFrame & { after: { time: Date; id: string } | null };
export const historyPolicy = (operation: string) => policies[operation];
export function assertHistoryPolicies(endpoints: Endpoint[]) {
  for (const [operation, policy] of Object.entries(policies)) {
    const endpoint = endpoints.find(
      (row) => row.method.toUpperCase() + ' ' + row.path === operation,
    );
    if (!endpoint?.response) throw new Error('Obsolete history policy: ' + operation);
    if (
      !(endpoint.response instanceof z.ZodObject) ||
      !(endpoint.response.shape[policy.field] instanceof z.ZodArray)
    )
      throw new Error('Invalid history collection: ' + operation);
  }
  return Object.keys(policies).length;
}
export function createHistoryQueries(endpoints: Endpoint[]): RequestHandler {
  const routes = new Set(
    endpoints
      .filter((endpoint) => historyPolicy(endpoint.method.toUpperCase() + ' ' + endpoint.path))
      .map((endpoint) => endpoint.method.toUpperCase() + ' ' + endpoint.path),
  );
  return (req, res, next) => {
    const operation = req.method + ' ' + req.path.replace(/\/$/, ''),
      policy = policies[operation];
    if (!policy || !routes.has(operation) || !wantsCanonical(req)) return next();
    const query = cataloguePageQuery.parse({
      ...req.query,
      ...(policy.limitAlias && req.query.pageSize === undefined && req.query.limit !== undefined
        ? { pageSize: req.query.limit }
        : {}),
    });
    const frame: HistoryFrame = {
      operation,
      cursor: query.cursor,
      pageSize: query.pageSize,
      scope: tokens.scope(req, res, operation, policy.field),
    };
    const at = req.url.indexOf('?'),
      path = at < 0 ? req.url : req.url.slice(0, at),
      parameters = new URLSearchParams(at < 0 ? '' : req.url.slice(at + 1));
    parameters.delete('cursor');
    parameters.delete('pageSize');
    const search = parameters.toString();
    req.url = path + (search ? '?' + search : '');
    const context = requestContext.getStore();
    if (context) {
      context.history = frame;
      next();
    } else requestContext.run({ requestId: randomUUID(), history: frame }, next);
  };
}
export function getHistoryPage(operation: string): HistoryPage | undefined {
  const frame = requestContext.getStore()?.history;
  if (!frame || frame.operation !== operation) return;
  let after: HistoryPage['after'] = null;
  if (frame.cursor) {
    const value = tokens.decode(frame.cursor);
    if (value.expires <= Date.now() || !equalCursorPart(value.scope, frame.scope))
      throw new CursorInputError(
        'CURSOR_EXPIRED',
        'The history cursor expired or its scope changed; refresh the first page.',
      );
    after = { time: new Date(value.time), id: value.id };
  }
  return { ...frame, after };
}
export function finishHistoryPage<T>(
  page: HistoryPage | undefined,
  rows: T[],
  key: (row: T) => { time: Date; id: string },
): T[] {
  if (!page) return rows;
  const frame = requestContext.getStore()?.history;
  if (!frame || frame.operation !== page.operation)
    throw new Error('History cursor context is missing');
  const items = rows.slice(0, page.pageSize),
    last = items.at(-1);
  frame.nextCursor =
    rows.length > page.pageSize && last !== undefined
      ? tokens.encode({
          expires: Date.now() + 600000,
          scope: page.scope,
          time: key(last).time.toISOString(),
          id: key(last).id,
        })
      : null;
  return items;
}
export function historyPageModel(operation: string, base: Model): Model {
  const policy = policies[operation];
  if (!policy) return base;
  if (
    !(base.schema instanceof z.ZodObject) ||
    !(base.schema.shape[policy.field] instanceof z.ZodArray) ||
    base.schema.shape.nextCursor ||
    (policy.field !== 'items' && base.schema.shape.items)
  )
    throw new Error('Invalid history policy: ' + operation);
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
      if (
        value === null ||
        typeof value !== 'object' ||
        Array.isArray(value) ||
        !(policy.field in value)
      )
        throw new Error('Invalid history response');
      const frame = requestContext.getStore()?.history;
      if (frame?.operation === operation && frame.nextCursor === undefined)
        throw new Error('History query did not finalize its page');
      const output: Record<string, unknown> = {
        ...value,
        items: Reflect.get(value, policy.field),
        nextCursor: frame?.operation === operation ? frame.nextCursor : null,
      };
      if (policy.field !== 'items') delete output[policy.field];
      return output;
    },
  };
}
