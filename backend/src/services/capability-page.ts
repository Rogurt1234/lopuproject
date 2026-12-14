import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  cursorCodec,
  cursorHashSchema,
  equalCursorPart,
} from '../api/conventions/cursor-tokens.js';
import { CursorInputError } from '../lib/cursor-error.js';
import type { Capability } from '../api/capability-types.js';

const tokens = cursorCodec(
  'capabilities',
  'cp1',
  z
    .object({
      after: z.string().min(1).max(100),
      scope: cursorHashSchema,
      view: cursorHashSchema,
      expires: z.number().int().positive(),
    })
    .strict(),
);
export function capabilityPage(
  items: Capability[],
  req: Request,
  res: Response,
  query: { cursor?: string; pageSize: number },
  snapshot: unknown,
) {
  const scope = tokens.scope(req, res, 'GET /capabilities', 'items'),
    view = tokens.hash('view', JSON.stringify([items, snapshot]));
  let start = 0;
  if (query.cursor) {
    const cursor = tokens.decode(query.cursor);
    if (
      cursor.expires <= Date.now() ||
      !equalCursorPart(cursor.scope, scope) ||
      !equalCursorPart(cursor.view, view)
    )
      throw new CursorInputError(
        'CURSOR_EXPIRED',
        'The catalogue view changed or expired; refresh the first page.',
      );
    const after = items.findIndex((entry) => entry.id === cursor.after);
    if (after < 0 || after === items.length - 1)
      throw new CursorInputError(
        'INVALID_CURSOR',
        'The cursor cannot be verified; refresh the first page.',
      );
    start = after + 1;
  }
  const end = Math.min(items.length, start + query.pageSize);
  return {
    items: items.slice(start, end),
    nextCursor:
      end < items.length
        ? tokens.encode({
            after: items[end - 1]!.id,
            scope,
            view,
            expires: Date.now() + 10 * 60000,
          })
        : null,
  };
}
