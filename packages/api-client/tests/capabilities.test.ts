import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import { getApiV1Capabilities, getApiV1CapabilitiesV2 } from '../src/operations.generated.js';
import fixtures from '../../../backend/tests/mocks/data/v27-capabilities.json' with { type: 'json' };
const media = 'application/vnd.hommik.v2+json';
it('reads capability scopes and localized reasons through both representations', async () => {
  const fetcher = vi.fn(
    async (request: Request) =>
      new Response(
        JSON.stringify(
          request.headers.get('accept') === media ? { data: fixtures.response } : fixtures.response,
        ),
      ),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const native = await getApiV1Capabilities(client);
  expect(native.items).toHaveLength(70);
  const canonical = await getApiV1CapabilitiesV2(client, {
    params: { query: { region: 'EE', deviceId: 'own-device', pageSize: 10 } },
  });
  expect(canonical.data.context.kind).toBe('user');
  expect(canonical.data.items[0]!.reasons).toEqual([]);
  expect(new URL(fetcher.mock.calls[1]![0].url).searchParams.get('deviceId')).toBe('own-device');
  expect(fetcher.mock.calls[1]![0].headers.get('accept')).toBe(media);
});
