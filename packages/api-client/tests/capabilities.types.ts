import { expectTypeOf } from 'vitest';
import {
  getApiV1Capabilities,
  getApiV1CapabilitiesV2,
  type GetApiV1CapabilitiesV2Response,
} from '../src/operations.generated.js';
import type { HommikClient } from '../src/client.js';
import { useCapabilities, useCapabilitiesV2 } from '../src/react.js';
declare const client: HommikClient;
getApiV1Capabilities(client);
getApiV1CapabilitiesV2(client, { params: { query: { region: 'FI', lang: 'en', pageSize: 20 } } });
useCapabilities();
useCapabilitiesV2({ params: { query: { lang: 'et' } } });
expectTypeOf<
  GetApiV1CapabilitiesV2Response['data']['items'][number]['name']['en']
>().toEqualTypeOf<string>();
expectTypeOf<
  GetApiV1CapabilitiesV2Response['data']['context']['plan']['id']
>().toEqualTypeOf<null>();
expectTypeOf<
  GetApiV1CapabilitiesV2Response['data']['limits']['photoStorage']['value']
>().toEqualTypeOf<number>();
expectTypeOf<
  GetApiV1CapabilitiesV2Response['data']['limits']['photoStorage']['state']
>().toEqualTypeOf<'limited' | 'unavailable'>();
expectTypeOf<
  GetApiV1CapabilitiesV2Response['data']['limits']['imageUpload']['contentTypes'][number]
>().toEqualTypeOf<'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif'>();
// @ts-expect-error Use only published capability query fields.
getApiV1CapabilitiesV2(client, { params: { query: { userId: 'other-user' } } });
// @ts-expect-error Canonical locale uses the exact two-language enumeration.
getApiV1CapabilitiesV2(client, { params: { query: { lang: 'de' } } });
