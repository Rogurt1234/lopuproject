import { expect, it } from 'vitest';
import { z } from 'zod';
import { endpoints } from '../src/api/schemas.js';
import { nativePageModel, assertNativePageCoverage } from '../src/api/conventions/pages.js';
const schema = z
  .object({
    users: z.array(z.object({ id: z.string() }).strict()),
    nextCursor: z.string().nullable(),
    total: z.number(),
  })
  .strict();
const model = nativePageModel('GET /admin/users', {
  schema,
  convert: (value) => schema.parse(value),
});
it('retains the native cursor and context while replacing a collection alias', () => {
  const input = {
    users: [{ id: 'one' }, { id: 'two' }],
    nextCursor: 'opaque-service-cursor',
    total: 9,
  };
  const converted = model.convert(input);
  expect(converted).toEqual({ items: input.users, nextCursor: input.nextCursor, total: 9 });
  expect(model.schema.safeParse(converted).success).toBe(true);
  expect(input).toHaveProperty('users');
  expect(input).not.toHaveProperty('items');
});
it('publishes the canonical collection shape without legacy aliases or malformed items', () => {
  expect(model.schema.safeParse({ items: [], nextCursor: null, total: 0 }).success).toBe(true);
  expect(model.schema.safeParse({ users: [], nextCursor: null, total: 0 }).success).toBe(false);
  expect(model.schema.safeParse({ items: [{ id: 7 }], nextCursor: null, total: 1 }).success).toBe(
    false,
  );
});
it('retains empty terminal pages and native items collections', () => {
  const original = {
    schema: z.object({ items: z.array(z.number()), nextCursor: z.string().nullable() }).strict(),
    convert: (value: unknown) => value,
  };
  const native = nativePageModel('GET /news', original);
  expect(native.schema.safeParse({ items: [], nextCursor: null }).success).toBe(true);
  expect(model.convert({ users: [], nextCursor: null, total: 0 })).toEqual({
    items: [],
    nextCursor: null,
    total: 0,
  });
});
it('covers every actual native page and rejects undocumented page endpoints', () => {
  expect(assertNativePageCoverage(endpoints)).toBe(25);
  expect(() =>
    assertNativePageCoverage([{ method: 'get', path: '/new-page', response: schema }]),
  ).toThrow('Undocumented canonical page: GET /new-page');
});
