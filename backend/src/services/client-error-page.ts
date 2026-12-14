import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { config } from '../config.js';
import {
  cursorCodec,
  cursorHashSchema,
  equalCursorPart,
} from '../api/conventions/cursor-tokens.js';
import { CursorInputError } from '../lib/cursor-error.js';
import type { ClientErrorQuery } from '../api/client-error-types.js';
import { clientErrorDto, clientErrorMeta, clientErrorOrigin } from './client-errors.js';
const tokens = cursorCodec(
  'client-errors',
  'ce1',
  z
    .object({
      id: z.string().max(150),
      t: z.number(),
      s: z.number(),
      f: z.number(),
      c: cursorHashSchema,
      e: z.number(),
    })
    .strict(),
);
export async function clientErrorPage(req: Request, res: Response, query: ClientErrorQuery) {
  const now = Date.now(),
    scope = tokens.scope(req, res, 'GET /admin/client-errors', 'items', ['limit']);
  const previous = query.cursor ? tokens.decode(query.cursor) : undefined;
  if (previous && (previous.e <= now || !equalCursorPart(scope, previous.c)))
    throw new CursorInputError('INVALID_CURSOR', 'Refresh the client error list.');
  const cutoff = now - config.CLIENT_ERROR_RETENTION_DAYS * 86400000,
    snapshot = previous?.s ?? Math.min(now, query.to ? Date.parse(query.to) : now),
    from = Math.max(cutoff, previous?.f ?? (query.from ? Date.parse(query.from) : cutoff));
  const rows = await db.clientError.findMany({
    where: {
      origin: clientErrorOrigin(),
      createdAt: { gte: new Date(from), lte: new Date(snapshot) },
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.version ? { version: query.version } : {}),
      ...(query.deviceId ? { deviceId: query.deviceId } : {}),
      ...(previous
        ? {
            OR: [
              { createdAt: { lt: new Date(previous.t) } },
              { createdAt: new Date(previous.t), id: { lt: previous.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
  });
  const items = rows.slice(0, query.limit),
    last = items.at(-1);
  return {
    items: items.map(clientErrorDto),
    nextCursor:
      rows.length > query.limit && last
        ? tokens.encode({
            id: last.id,
            t: last.createdAt.getTime(),
            s: snapshot,
            f: from,
            c: scope,
            e: previous?.e ?? now + 600000,
          })
        : null,
    retention: {
      days: config.CLIENT_ERROR_RETENTION_DAYS,
      maxRecords: config.CLIENT_ERROR_MAX_RECORDS,
    },
    ...clientErrorMeta(),
  };
}
