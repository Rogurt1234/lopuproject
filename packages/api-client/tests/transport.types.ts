import type { Client, FetchOptions } from 'openapi-fetch';
import { expectTypeOf } from 'vitest';
import type { WireOperation, WirePaths } from '../src/transport-types.js';

type Body = {
  must: null;
  maybe?: null;
  nested: { value: null };
  items: { value: null }[];
};
type Probe = {
  requestBody: { content: { 'application/json': Body } };
  responses: { 200: { content: { 'application/json': Body } } };
};
type Request = FetchOptions<WireOperation<Probe>>;
expectTypeOf<NonNullable<Request['body']>['must']>().toEqualTypeOf<null>();
expectTypeOf<NonNullable<Request['body']>['maybe']>().toEqualTypeOf<null | undefined>();

declare const raw: Client<WirePaths<{ '/probe': { post: Probe } }>, 'application/json'>;
const response = raw.POST('/probe', { body: { must: null, nested: { value: null }, items: [] } });
response.then((result) => {
  if (!result.data) return;
  expectTypeOf(result.data.must).toEqualTypeOf<null>();
  expectTypeOf(result.data.maybe).toEqualTypeOf<null | undefined>();
  expectTypeOf(result.data.nested.value).toEqualTypeOf<null>();
  expectTypeOf(result.data.items[0]!.value).toEqualTypeOf<null>();
});
// @ts-expect-error Required null-only fields must still be supplied.
raw.POST('/probe', { body: { nested: { value: null }, items: [] } });
// @ts-expect-error Required null-only fields cannot become numeric fields.
raw.POST('/probe', { body: { must: 1, nested: { value: null }, items: [] } });
