import { expectTypeOf } from 'vitest';
import type {
  GetApiV1MeAlertRulesResponse,
  GetApiV1MeAlertRulesV2Response,
  PostApiV1MeAlertRulesRequest,
  PutApiV1MeAlertRulesByIdRequest,
} from '../src/operations.generated.js';

type NativeRule = GetApiV1MeAlertRulesResponse['rules'][number];
type CanonicalRule = GetApiV1MeAlertRulesV2Response['data']['items'][number];
type CreateRule = PostApiV1MeAlertRulesRequest['body'];
type UpdateRule = PutApiV1MeAlertRulesByIdRequest['body'];

expectTypeOf<Extract<NativeRule, { type: 'aurora' }>['params']>().toEqualTypeOf<{
  thresholdKp: number;
}>();
expectTypeOf<Extract<CanonicalRule, { type: 'country' }>['params']>().toEqualTypeOf<{
  iso2: string;
}>();
declare const price: Extract<CreateRule, { type: 'price' }>;
if (price.params.kind === 'market') {
  expectTypeOf(price.params.symbol).toEqualTypeOf<string>();
} else {
  // @ts-expect-error The electricity price branch has no instrument symbol.
  price.params.symbol;
}
const paramsOnly: UpdateRule = { params: { thresholdKp: 8 } };
const typeOnly: UpdateRule = { type: 'layer' };
const settingsOnly: UpdateRule = { enabled: false };
void [paramsOnly, typeOnly, settingsOnly];
// @ts-expect-error Aurora params belong only to an aurora creation.
const invalidCreation: CreateRule = { type: 'country', params: { thresholdKp: 5 } };
// @ts-expect-error A supplied patch type must match its supplied params.
const invalidUpdate: UpdateRule = { type: 'country', params: { thresholdKp: 5 } };
