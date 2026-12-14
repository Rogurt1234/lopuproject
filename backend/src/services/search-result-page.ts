import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  cursorCodec,
  cursorHashSchema,
  equalCursorPart,
} from '../api/conventions/cursor-tokens.js';
import { CursorInputError } from '../lib/cursor-error.js';
import type { SearchResult } from '../api/search-result-types.js';
const tokens = cursorCodec(
  'search-results',
  'sr1',
  z
    .object({
      o: z.number().int().min(1).max(1000),
      c: cursorHashSchema,
      v: cursorHashSchema,
      a: cursorHashSchema,
      e: z.number().int(),
    })
    .strict(),
);
const invalid = (): never => {
  throw new CursorInputError(
    'INVALID_CURSOR',
    'Search results or access changed; refresh the first page.',
  );
};
export function searchResultPage(req: Request, res: Response, cursor?: string) {
  const scope = tokens.scope(req, res, 'GET /search', 'results', ['limit', 'resultCursor']);
  const previous = cursor ? tokens.decode(cursor) : undefined;
  if (previous && (previous.e <= Date.now() || !equalCursorPart(scope, previous.c))) invalid();
  return {
    accessHash: (value: string) => tokens.hash('access', value),
    verifyAccess(before: string, after: string) {
      if (!equalCursorPart(before, after)) invalid();
    },
    finish(items: SearchResult[], access: string, limit: number) {
      const view = tokens.hash('view', JSON.stringify(items));
      if (
        previous &&
        (!equalCursorPart(previous.v, view) ||
          !equalCursorPart(previous.a, access) ||
          previous.o >= items.length)
      )
        invalid();
      const start = previous?.o ?? 0,
        end = Math.min(items.length, start + limit);
      return {
        items: items.slice(start, end),
        nextCursor:
          end < items.length
            ? tokens.encode({
                o: end,
                c: scope,
                v: view,
                a: access,
                e: previous?.e ?? Date.now() + 600000,
              })
            : null,
      };
    },
  };
}
