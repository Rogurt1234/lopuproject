import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  cursorCodec,
  cursorHashSchema,
  equalCursorPart,
} from '../api/conventions/cursor-tokens.js';
import { CursorInputError } from '../lib/cursor-error.js';
import type { SettingSection } from '../api/settings-schema-types.js';

const tokens = cursorCodec(
  'settings-schema',
  'sc1',
  z
    .object({
      after: z.string().min(1).max(100),
      scope: cursorHashSchema,
      view: cursorHashSchema,
      expires: z.number().int().positive(),
    })
    .strict(),
);
export function settingsPage(
  items: SettingSection[],
  req: Request,
  res: Response,
  query: { scope?: 'all' | 'user' | 'device'; cursor?: string; limit?: number },
) {
  const filtered = items.filter(
    (item) => !query.scope || query.scope === 'all' || item.scope === query.scope,
  );
  const scope = tokens.scope(req, res, 'GET /settings/schema', 'items', ['limit']);
  const view = tokens.hash('view', JSON.stringify(filtered));
  let start = 0;
  if (query.cursor) {
    const cursor = tokens.decode(query.cursor);
    const index = filtered.findIndex((item) => item.id === cursor.after);
    if (
      cursor.expires <= Date.now() ||
      !equalCursorPart(cursor.scope, scope) ||
      !equalCursorPart(cursor.view, view) ||
      index < 0 ||
      index === filtered.length - 1
    )
      throw new CursorInputError(
        'INVALID_CURSOR',
        'The settings catalogue changed; refresh the first page.',
      );
    start = index + 1;
  }
  const end = Math.min(filtered.length, start + (query.limit ?? 20));
  return {
    items: filtered.slice(start, end),
    nextCursor:
      end < filtered.length
        ? tokens.encode({
            after: filtered[end - 1]!.id,
            scope,
            view,
            expires: Date.now() + 10 * 60000,
          })
        : null,
  };
}
