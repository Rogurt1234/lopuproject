import { lookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { request as httpRequest } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, writeFile, rename, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { setTimeout as delay } from 'node:timers/promises';
import { config } from '../config.js';
import { singleFlight } from './cache.js';
const mediaWaiters: Array<() => void> = [];
let activeMedia = 0;
async function mediaPermit<T>(load: () => Promise<T>): Promise<T> {
  if (activeMedia < 4) activeMedia++;
  else await new Promise<void>((resolve) => mediaWaiters.push(resolve));
  try {
    return await load();
  } finally {
    const next = mediaWaiters.shift();
    if (next) next();
    else activeMedia--;
  }
}
import { publicAddress } from '../lib/public-url.js';
import { withCircuit } from '../lib/circuit.js';
export { publicAddress } from '../lib/public-url.js';
export async function fetchPublicImage(value: string, redirects = 0): Promise<Buffer> {
  return withCircuit(value, () => requestPublicImage(value, redirects));
}
async function requestPublicImage(value: string, redirects: number): Promise<Buffer> {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !['80', '443'].includes(url.port)) ||
    redirects > 3
  )
    throw new Error('Image URL rejected');
  let dnsTimer: ReturnType<typeof setTimeout> | undefined;
  const addresses = await Promise.race([
    lookup(url.hostname, { all: true }),
    new Promise<never>((_, reject) => {
      dnsTimer = setTimeout(() => reject(new Error('Image DNS timeout')), 5000);
    }),
  ]).finally(() => {
    if (dnsTimer) clearTimeout(dnsTimer);
  });
  if (!addresses.length || addresses.some((a) => !publicAddress(a.address)))
    throw new Error('Private image destination rejected');
  const address = addresses[0]!;
  return new Promise((resolve, reject) => {
    const request = (url.protocol === 'https:' ? httpsRequest : httpRequest)(
      url,
      {
        timeout: 5000,
        headers: {
          'User-Agent': 'Hommik/7.0 (RSS image cache)',
          Accept: 'image/avif,image/webp,image/png,image/jpeg',
        },
        lookup: (_host, _options, callback) => callback(null, address.address, address.family),
      },
      (response) => {
        if ([301, 302, 303, 307, 308].includes(response.statusCode ?? 0)) {
          response.resume();
          if (!response.headers.location) return reject(new Error('Invalid image redirect'));
          const target = new URL(response.headers.location, url);
          if (url.protocol === 'https:' && target.protocol !== 'https:')
            return reject(new Error('Insecure image redirect rejected'));
          void requestPublicImage(target.href, redirects + 1).then(resolve, reject);
          return;
        }
        if (
          response.statusCode !== 200 ||
          !/^image\/(?:jpeg|png|webp|avif)(?:;|$)/i.test(response.headers['content-type'] ?? '') ||
          Number(response.headers['content-length'] ?? 0) > 8 * 1024 * 1024
        ) {
          response.resume();
          reject(new Error('Image response rejected'));
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        response.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > 8 * 1024 * 1024) {
            request.destroy(new Error('Image exceeds byte limit'));
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', () => resolve(Buffer.concat(chunks)));
        response.on('error', reject);
      },
    );
    const deadline = setTimeout(() => request.destroy(new Error('Image deadline exceeded')), 5000);
    request.once('close', () => clearTimeout(deadline));
    request.on('timeout', () => request.destroy(new Error('Image timeout')));
    request.on('error', reject);
    request.end();
  });
}
export function mediaPath(key: string) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Invalid media key');
  return path.resolve(config.MEDIA_DIR, key + '.webp');
}
export async function prefetchMedia(url: string | null, width: number, height: number) {
  if (!url) return null;
  const key = createHash('sha256').update(`${url}:${width}:${height}`).digest('hex'),
    file = mediaPath(key);
  return singleFlight('media:' + key, () =>
    mediaPermit(async () => {
      if (
        await stat(file).then(
          () => true,
          () => false,
        )
      )
        return new URL(`/api/v1/media/${key}.webp`, config.PUBLIC_APP_URL).href;
      for (let attempt = 0; attempt < 2; attempt++) {
        let temp: string | undefined;
        try {
          const bytes = await fetchPublicImage(url),
            input = sharp(bytes, { limitInputPixels: 25000000, animated: false }),
            metadata = await input.metadata();
          if (!['jpeg', 'png', 'webp', 'heif'].includes(metadata.format ?? ''))
            throw new Error('Unsupported raster image');
          const output = await input
            .rotate()
            .resize({
              width: Math.min(width, 1920),
              height: Math.min(height, 1920),
              fit: 'inside',
              withoutEnlargement: true,
            })
            .webp({ quality: 78 })
            .toBuffer();
          if (output.length > 2 * 1024 * 1024) throw new Error('Resized image exceeds limit');
          await mkdir(path.dirname(file), { recursive: true });
          temp = file + '.' + randomBytes(4).toString('hex') + '.tmp';
          await writeFile(temp, output, { flag: 'wx' });
          await rename(temp, file);
          return new URL(`/api/v1/media/${key}.webp`, config.PUBLIC_APP_URL).href;
        } catch {
          if (temp) await unlink(temp).catch(() => undefined);
          if (attempt === 0) await delay(200);
        }
      }
      return null;
    }),
  );
}
