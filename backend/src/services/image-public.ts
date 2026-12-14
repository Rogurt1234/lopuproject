import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { publicFetch } from '../lib/public-url.js';
import { cached } from './cache.js';
import { renderImage } from './image-renderer.js';
import type { ImageLinkOptions } from '../api/image-types.js';

const storedImage = z
  .object({
    mode: z.enum(['real', 'mock']),
    url: z.string(),
    created: z.number(),
    contentBase64: z.string().max(2796204),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    contentType: z.enum(['image/webp', 'image/avif']),
    blurhash: z.string().min(6),
  })
  .strict();
export const imageMeta = (updatedAt = new Date().toISOString(), stale = false) => ({
  updatedAt,
  stale,
  source: {
    id: 'hommik:images' as const,
    type: 'derived' as const,
    observedAt: updatedAt,
  },
});
export function imageUrl(query: Record<string, string | number | undefined>) {
  const url = new URL('/api/v1/img', config.PUBLIC_APP_URL);
  for (const [key, value] of Object.entries(query))
    if (value !== undefined) url.searchParams.set(key, String(value));
  return url.href;
}
export const imageTransform = (options: ImageLinkOptions) => ({
  w: options.w ?? (options.h ? undefined : 960),
  h: options.h,
  fit: options.fit ?? 'inside',
  format: options.format ?? 'webp',
});
export async function publicImage(url: string, options: ImageLinkOptions) {
  const transform = imageTransform(options),
    mode = 'real',
    prefix = `images:v35:${mode}:`;
  const key =
    prefix +
    createHash('sha256')
      .update(JSON.stringify([url, transform]))
      .digest('hex');
  const parse = (input: unknown) => {
    const data = storedImage.parse(input);
    if (
      data.mode !== mode ||
      data.url !== url ||
      data.created > Date.now() + 60000 ||
      Date.now() - data.created > 7 * 86400000 ||
      !data.contentBase64 ||
      Buffer.from(data.contentBase64, 'base64').toString('base64') !== data.contentBase64
    )
      throw new Error('Invalid image cache');
    return data;
  };
  const result = await cached(
    key,
    21600000,
    parse,
    async () => {
      let bytes: Buffer | undefined;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await publicFetch(url, {
            maxBytes: 8388608,
            timeoutMs: 1800,
            headers: {
              Accept: 'image/avif,image/webp,image/png,image/jpeg,image/svg+xml',
              'User-Agent': 'Hommik/35 image proxy',
            },
          });
          if (
            !response.ok ||
            !/^image\/(?:jpeg|png|webp|avif|svg\+xml)(?:;|$)/i.test(
              response.headers.get('content-type') ?? '',
            )
          )
            throw new Error('Image provider failed');
          bytes = Buffer.from(await response.arrayBuffer());
          break;
        } catch (error) {
          if (attempt) throw error;
          await delay(100);
        }
      }
      const rendered = await renderImage(bytes!, options, undefined, true);
      return {
        mode,
        url,
        created: Date.now(),
        contentBase64: rendered.bytes.toString('base64'),
        width: rendered.width,
        height: rendered.height,
        contentType: rendered.contentType,
        blurhash: rendered.blurhash,
      };
    },
    { strictOrigin: true },
  );
  await databaseWrite(async () => {
    const old = await db.apiCache.findMany({
      where: { key: { startsWith: prefix } },
      orderBy: [{ fetchedAt: 'desc' }, { key: 'asc' }],
      skip: config.IMAGE_CACHE_MAX_ENTRIES,
      select: { key: true },
    });
    if (old.length)
      await db.apiCache.deleteMany({ where: { key: { in: old.map((row) => row.key) } } });
  });
  return {
    bytes: Buffer.from(result.data.contentBase64, 'base64'),
    info: {
      image: {
        url: imageUrl({ url, ...transform }),
        width: result.data.width,
        height: result.data.height,
        bytes: Buffer.from(result.data.contentBase64, 'base64').length,
        contentType: result.data.contentType,
        blurhash: result.data.blurhash,
        sourceUrl: url,
        private: false,
        expiresAt: null,
      },
      ...imageMeta(result.updatedAt, result.stale),
    },
  };
}
