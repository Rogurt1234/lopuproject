import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../src/config.js';
import {
  fetchPublicImage,
  prefetchMedia,
  mediaPath,
  publicAddress,
} from '../src/services/device-media.js';

const upstream = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }));
vi.mock('node:dns/promises', () => ({ lookup: upstream.lookup }));
vi.mock('node:https', () => ({ request: upstream.request }));
vi.mock('node:http', () => ({ request: upstream.request }));
type Plan = {
  status?: number;
  headers?: Record<string, string>;
  body?: Buffer;
  error?: string;
  hang?: boolean;
};
class ImageResponse extends EventEmitter {
  constructor(
    public statusCode: number,
    public headers: Record<string, string>,
    private close: () => void,
  ) {
    super();
  }
  resume() {
    this.close();
  }
}
const saved = { dir: config.MEDIA_DIR, mock: config.MOCK_MODE };
let plans: Plan[], directory: string, png: Buffer, active: number, peak: number;
beforeEach(async () => {
  directory = await mkdtemp(path.join(process.cwd(), '.test-media-'));
  config.MEDIA_DIR = directory;
  config.MOCK_MODE = false;
  png = await sharp({ create: { width: 120, height: 80, channels: 3, background: '#336699' } })
    .png()
    .toBuffer();
  plans = [];
  active = 0;
  peak = 0;
  upstream.lookup.mockReset().mockResolvedValue([{ address: '8.8.8.8', family: 4 }]);
  upstream.request.mockReset().mockImplementation(
    (
      _url: URL,
      options: {
        lookup: (
          hostname: string,
          flags: object,
          callback: (error: Error | null, address: string, family: number) => void,
        ) => void;
      },
      receive: (response: ImageResponse) => void,
    ) => {
      options.lookup('publisher.example', {}, (error, address, family) => {
        expect(error).toBeNull();
        expect(address).toBe('8.8.8.8');
        expect(family).toBe(4);
      });
      const request = new EventEmitter(),
        plan = plans.shift() ?? {};
      let closed = false;
      const close = () => {
        if (!closed) {
          closed = true;
          active--;
          request.emit('close');
        }
      };
      Object.assign(request, {
        destroy(error: Error) {
          request.emit('error', error);
          close();
          return request;
        },
        end() {
          active++;
          peak = Math.max(peak, active);
          if (plan.hang) return;
          setTimeout(() => {
            if (plan.error) {
              request.emit('error', new Error(plan.error));
              close();
              return;
            }
            const response = new ImageResponse(
              plan.status ?? 200,
              plan.headers ?? { 'content-type': 'image/png' },
              close,
            );
            receive(response);
            if (!closed) {
              response.emit('data', plan.body ?? png);
              response.emit('end');
              close();
            }
          }, 5);
        },
      });
      return request;
    },
  );
});
afterEach(async () => {
  vi.useRealTimers();
  config.MEDIA_DIR = saved.dir;
  config.MOCK_MODE = saved.mock;
  await rm(directory, { recursive: true, force: true });
});

it('pins resolved public addresses, stores a resized WebP and reuses it without another upstream request', async () => {
  const url = await prefetchMedia('https://publisher.example/cache.png', 60, 40);
  expect(url).toMatch(/\/media\/[a-f0-9]{64}\.webp$/);
  const key = path.basename(new URL(url!).pathname, '.webp'),
    file = mediaPath(key);
  const metadata = await sharp(await readFile(file)).metadata();
  expect(metadata).toMatchObject({ format: 'webp', width: 60, height: 40 });
  expect(await prefetchMedia('https://publisher.example/cache.png', 60, 40)).toBe(url);
  expect(upstream.request).toHaveBeenCalledTimes(1);
  expect(() => mediaPath('../secrets')).toThrow();
});
it('caps concurrent image downloads at four and single-flights duplicate requests', async () => {
  const images = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      prefetchMedia(`https://publisher.example/parallel-${i % 8}.png`, 50, 50),
    ),
  );
  expect(images.every(Boolean)).toBe(true);
  expect(images[0]).toBe(images[8]);
  expect(upstream.request).toHaveBeenCalledTimes(8);
  expect(peak).toBeLessThanOrEqual(4);
});
it('rejects SVG bodies even when a publisher labels them as a permitted raster MIME type', async () => {
  const body = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
  );
  plans.push({ body }, { body });
  expect(await prefetchMedia('https://publisher.example/spoofed.png', 10, 10)).toBeNull();
  expect(await readdir(directory)).toEqual([]);
});
it.each([
  'file:///secret',
  'https://user:password@publisher.example/image',
  'https://publisher.example:8080/a',
])('rejects unsafe image URL %s', async (url) => {
  await expect(fetchPublicImage(url)).rejects.toThrow('Image URL rejected');
  expect(upstream.request).not.toHaveBeenCalled();
});
it('rejects mixed public/private DNS answers, empty DNS results and reserved IPv6 addresses', async () => {
  for (const answers of [
    [],
    [
      { address: '8.8.8.8', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ],
  ]) {
    upstream.lookup.mockResolvedValueOnce(answers);
    await expect(fetchPublicImage('https://publisher.example/private.png')).rejects.toThrow(
      'Private',
    );
  }
  for (const address of [
    '2001:db8::1',
    '2001:0::1',
    'fe80::1',
    'not-an-ip',
    '192.0.2.1',
    '240.0.0.1',
  ])
    expect(publicAddress(address)).toBe(false);
  expect(publicAddress('2606:4700:4700::1111')).toBe(true);
});
it('follows checked redirects and rejects loops, missing locations and redirects to private destinations', async () => {
  plans.push({ status: 302, headers: { location: '/resolved.png' } });
  expect(await fetchPublicImage('http://publisher.example/redirect')).toEqual(png);
  plans.push({ status: 301, headers: {} });
  await expect(fetchPublicImage('https://publisher.example/no-location')).rejects.toThrow(
    'redirect',
  );
  plans.push(...Array.from({ length: 4 }, () => ({ status: 302, headers: { location: '/loop' } })));
  await expect(fetchPublicImage('https://publisher.example/loop')).rejects.toThrow('URL rejected');
  await expect(fetchPublicImage('https://publisher.example/a', 4)).rejects.toThrow('URL rejected');
  plans.push({ status: 302, headers: { location: 'https://127.0.0.1/a' } });
  upstream.lookup
    .mockResolvedValueOnce([{ address: '8.8.8.8', family: 4 }])
    .mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }]);
  await expect(fetchPublicImage('https://publisher.example/private-redirect')).rejects.toThrow(
    'Private',
  );
});
const rejectedResponses: Plan[] = [
  { status: 500 },
  { headers: { 'content-type': 'image/svg+xml' } },
  { headers: { 'content-type': 'image/png', 'content-length': '9000000' } },
];
it.each(rejectedResponses)('rejects an invalid image response %j', async (plan) => {
  plans.push(plan);
  await expect(fetchPublicImage('https://publisher.example/rejected')).rejects.toThrow(
    'Image response rejected',
  );
});
it('enforces the actual byte limit even when Content-Length is absent', async () => {
  plans.push({ body: Buffer.alloc(8 * 1024 * 1024 + 1) });
  await expect(fetchPublicImage('https://publisher.example/large')).rejects.toThrow('byte limit');
});
it('retries an upstream failure and leaves no partial file after invalid image bytes', async () => {
  plans.push({ error: 'connection reset' }, {});
  expect(await prefetchMedia('https://publisher.example/retry', 50, 50)).toBeTruthy();
  plans.push({ body: Buffer.from('not an image') }, { body: Buffer.from('not an image') });
  expect(await prefetchMedia('https://publisher.example/invalid', 50, 50)).toBeNull();
  expect((await readdir(directory)).every((name) => name.endsWith('.webp'))).toBe(true);
  expect(await prefetchMedia(null, 50, 50)).toBeNull();
  config.MOCK_MODE = true;
  expect(await prefetchMedia('https://publisher.example/mock', 50, 50)).toBeNull();
});
it('terminates an unresponsive image server at its absolute deadline', async () => {
  vi.useFakeTimers();
  plans.push({ hang: true });
  const failed = expect(fetchPublicImage('https://publisher.example/never')).rejects.toThrow(
    'deadline',
  );
  await vi.advanceTimersByTimeAsync(5001);
  await failed;
});
it('terminates an unresponsive DNS resolver before attempting HTTP', async () => {
  vi.useFakeTimers();
  upstream.lookup.mockImplementation(() => new Promise(() => {}));
  const failed = expect(fetchPublicImage('https://publisher.example/dns')).rejects.toThrow(
    'DNS timeout',
  );
  await vi.advanceTimersByTimeAsync(5001);
  await failed;
  expect(upstream.request).not.toHaveBeenCalled();
});
