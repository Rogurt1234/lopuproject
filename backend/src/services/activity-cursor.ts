import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  cursorCodec,
  cursorHashSchema,
  equalCursorPart,
} from '../api/conventions/cursor-tokens.js';
import { CursorInputError } from '../lib/cursor-error.js';
import type { ActivityItem, ActivityQuery } from '../api/activity-types.js';

const payload = z
  .object({
    k: z.string().min(1).max(120),
    t: z.number().int(),
    s: z.number().int(),
    f: z.number().int(),
    c: cursorHashSchema,
    a: cursorHashSchema,
    e: z.number().int(),
  })
  .strict();
const tokens = cursorCodec('activity', 'ac1', payload);
export const activityAccessHash = (value: string) => tokens.hash('access', value);
export const invalidActivityCursor = (): never => {
  throw new CursorInputError(
    'INVALID_CURSOR',
    'Activity access or pagination changed; refresh the first page.',
  );
};
export function activityPageContext(
  req: Request,
  res: Response,
  query: ActivityQuery,
  access: string,
) {
  const now = Date.now(),
    scope = tokens.scope(req, res, 'GET /me/activity', 'items', ['limit']);
  const previous = query.cursor ? tokens.decode(query.cursor) : undefined;
  if (
    previous &&
    (previous.e <= now ||
      !equalCursorPart(previous.c, scope) ||
      !equalCursorPart(previous.a, access))
  )
    invalidActivityCursor();
  const snapshot = previous?.s ?? Math.min(now, query.to ? Date.parse(query.to) : now);
  const from = previous?.f ?? (query.from ? Date.parse(query.from) : now - 30 * 86400000);
  const base = { s: snapshot, f: from, c: scope, a: access, e: previous?.e ?? now + 600000 };
  return {
    snapshotAt: new Date(snapshot).toISOString(),
    limit: query.limit ?? 20,
    range: { gte: new Date(from), lte: new Date(snapshot) },
    // Prefix ordering mirrors the returned stable ASCII ids, including tied timestamps.
    boundary(prefix: string, field: 'createdAt' | 'finishedAt' | 'acceptedAt') {
      if (!previous) return {};
      const start = prefix + ':',
        same = previous.k.startsWith(start);
      return {
        OR: [
          { [field]: { lt: new Date(previous.t) } },
          ...(same || start < previous.k
            ? [
                {
                  [field]: new Date(previous.t),
                  ...(same ? { id: { lt: previous.k.slice(start.length) } } : {}),
                },
              ]
            : []),
        ],
      };
    },
    calendarBoundary() {
      if (!previous) return {};
      const start = 'calendar:',
        same = previous.k.startsWith(start);
      const [connectionId, requestId] = same ? previous.k.slice(start.length).split(':') : [];
      return {
        OR: [
          { createdAt: { lt: new Date(previous.t) } },
          ...(same
            ? [
                {
                  createdAt: new Date(previous.t),
                  OR: [
                    { connectionId: { lt: connectionId } },
                    { connectionId, requestId: { lt: requestId } },
                  ],
                },
              ]
            : start < previous.k
              ? [{ createdAt: new Date(previous.t) }]
              : []),
        ],
      };
    },
    finish(items: ActivityItem[]) {
      const sorted = items.sort(
        (a, b) =>
          Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
          (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
      );
      const page = sorted.slice(0, query.limit ?? 20),
        last = page.at(-1);
      return {
        items: page,
        nextCursor:
          sorted.length > page.length && last
            ? tokens.encode({ ...base, k: last.id, t: Date.parse(last.occurredAt) })
            : null,
      };
    },
  };
}
