import type { Request, Response } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { config } from '../../config.js';
import { calendarZone } from '../../lib/time.js';
import { requestUiLocale } from '../../lib/ui-locale.js';
import { CursorInputError } from '../../lib/cursor-error.js';

export const cursorHashSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export function equalCursorPart(left: string, right: string) {
  const a = Buffer.from(left),
    b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function cursorCodec<T>(namespace: string, prefix: string, schema: z.ZodType<T>) {
  const hash = (purpose: string, value: string) =>
    createHmac('sha256', config.SESSION_SECRET)
      .update('hommik:' + namespace + ':v1:' + purpose + '\0' + value)
      .digest('base64url');
  const invalid = (): never => {
    throw new CursorInputError(
      'INVALID_CURSOR',
      'The cursor cannot be verified; refresh the first page.',
    );
  };
  return {
    hash,
    scope(req: Request, res: Response, operation: string, field: string, ignored: string[] = []) {
      const at = req.originalUrl.indexOf('?'),
        path = at < 0 ? req.originalUrl : req.originalUrl.slice(0, at),
        parameters = new URLSearchParams(at < 0 ? '' : req.originalUrl.slice(at + 1));
      parameters.delete('cursor');
      parameters.delete('pageSize');
      for (const name of ignored) parameters.delete(name);
      parameters.sort();
      const actor = req.device
        ? ['device', req.device.id, req.device.generation, req.device.ownerId]
        : req.user
          ? ['user', req.user.id, req.sessionId, req.role]
          : ['public'];
      return hash(
        'scope',
        JSON.stringify([
          operation,
          field,
          path,
          parameters.toString(),
          actor,
          calendarZone(),
          requestUiLocale(req, res),
        ]),
      );
    },
    encode(payload: T) {
      const value = Buffer.from(JSON.stringify(schema.parse(payload))).toString('base64url');
      return prefix + '.' + value + '.' + hash('token', value);
    },
    decode(cursor: string): T {
      const parts = cursor.split('.');
      if (
        cursor.length > 512 ||
        parts.length !== 3 ||
        parts[0] !== prefix ||
        !parts[1] ||
        !/^[A-Za-z0-9_-]{1,450}$/.test(parts[1]) ||
        !cursorHashSchema.safeParse(parts[2]).success ||
        !equalCursorPart(hash('token', parts[1]), parts[2]!)
      )
        return invalid();
      try {
        return schema.parse(JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')));
      } catch {
        return invalid();
      }
    },
  };
}
