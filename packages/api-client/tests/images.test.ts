import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import {
  getApiV1Img,
  getApiV1ImgInfo,
  postApiV1MeImages,
  postApiV1DevicesByIdImagesByImageIdUrl,
  type PostApiV1MeImagesRequest,
} from '../src/operations.generated.js';
import { queryPolicy } from '../src/policies.js';
it('preserves image transforms and reads negotiated bytes as ArrayBuffer', async () => {
  const bytes = new Uint8Array([0, 1, 2, 3]);
  const fetcher = vi.fn(
    async (_request: Request) => new Response(bytes, { headers: { 'Content-Type': 'image/avif' } }),
  );
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const result: ArrayBuffer = await getApiV1Img(client, {
    params: { query: { assetId: 'asset', token: 'opaque', w: 320, format: 'avif' } },
  });
  expect(new Uint8Array(result)).toEqual(bytes);
  expect(new URL(fetcher.mock.calls[0]![0].url).searchParams.get('format')).toBe('avif');
});
it('sends typed JSON uploads and own-device URL requests without exposing bearer credentials', async () => {
  const fetcher = vi.fn(async (_request: Request) => Response.json({}));
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  const upload: PostApiV1MeImagesRequest = {
    body: {
      contentType: 'image/png',
      contentBase64: 'AAAA',
      label: 'Geometry',
      sharedWithDevices: false,
    },
  };
  await postApiV1MeImages(client, upload);
  await postApiV1DevicesByIdImagesByImageIdUrl(client, {
    params: { path: { id: 'screen', imageId: 'asset' } },
    body: { w: 640, expiresInSeconds: 120 },
  });
  await getApiV1ImgInfo(client, {
    params: { query: { url: 'https://flagcdn.com/ee.svg', w: 64 } },
  });
  expect(await fetcher.mock.calls[0]![0].json()).toEqual(upload.body);
  expect(new URL(fetcher.mock.calls[1]![0].url).pathname).toBe(
    '/api/v1/devices/screen/images/asset/url',
  );
  expect(fetcher.mock.calls[0]![0].credentials).toBe('include');
  expect(queryPolicy('/api/v1/img/info').staleTime).toBe(0);
  expect(queryPolicy('/api/v1/devices/screen/images').refetchInterval).toBe(60000);
});
