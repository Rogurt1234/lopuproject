import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { encode } from 'blurhash';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { displayImage, displayImageKey, displayVariant } from '../api/display-scenes.js';
import { fetchPublicImage } from './device-media.js';
import { logger } from '../logger.js';

const dimensions = [
  [720, 1280],
  [1080, 1920],
  [1280, 800],
  [1920, 1080],
] as const;
const formats = ['webp', 'avif'] as const;
const manifest = z.object({
  imageQuality: z.enum(['good', 'low']),
  fingerprint: z.string().nullable(),
  images: z.array(displayImage).max(8),
});
type Manifest = z.infer<typeof manifest>;
const keyOf = (url: string) =>
  createHash('sha256')
    .update('wall-image-v1:' + url)
    .digest('hex');
export const imageManifestPrefix = 'wall-image:';
export const displayImageDirectory = () => path.resolve(config.MEDIA_DIR, 'wall-v1');

export function displayImageFile(key: string, variant: string) {
  return path.join(
    displayImageDirectory(),
    displayImageKey.parse(key),
    displayVariant.parse(variant),
  );
}

export async function renderDisplayImages(bytes: Buffer, key: string): Promise<Manifest> {
  const source = sharp(bytes, { limitInputPixels: 25000000, animated: false }).timeout({
    seconds: 5,
  });
  const meta = await source.metadata();
  if (
    !meta.width ||
    !meta.height ||
    Math.min(meta.width, meta.height) < 400 ||
    (meta.pages ?? 1) > 1
  )
    return { imageQuality: 'low', fingerprint: null, images: [] };
  const tiny = await source
    .clone()
    .autoOrient()
    .resize(8, 8, { fit: 'fill' })
    .greyscale()
    .raw()
    .toBuffer();
  const average = tiny.reduce((sum, pixel) => sum + pixel, 0) / tiny.length;
  const variation = tiny.reduce((sum, pixel) => sum + (pixel - average) ** 2, 0) / tiny.length;
  if (variation < 80) return { imageQuality: 'low', fingerprint: null, images: [] };
  const fingerprint = Array.from(tiny, (pixel) => (pixel >= average ? '1' : '0')).join('');
  const { dominant } = await source
    .clone()
    .resize(64, 64, { fit: 'inside' })
    .toBuffer()
    .then((sample) => sharp(sample).stats());
  const dominantColor =
    '#' + [dominant.r, dominant.g, dominant.b].map((c) => c.toString(16).padStart(2, '0')).join('');
  const images: Manifest['images'] = [];
  for (const [width, height] of dimensions) {
    const sized = source
      .clone()
      .autoOrient()
      .resize(width, height, { fit: 'cover', position: sharp.strategy.attention });
    let blurhash: string | undefined;
    for (const format of formats) {
      let output: Buffer | null = null;
      for (const quality of [72, 53, 38, 22, 8, 2]) {
        const codec = sized.clone();
        const candidate = await (
          format === 'avif'
            ? codec.avif({ quality, effort: 2 })
            : codec.webp({ quality, effort: 3 })
        ).toBuffer();
        if (candidate.length <= 150000) {
          output = candidate;
          break;
        }
      }
      if (!output) continue;
      if (!blurhash) {
        const pixels = await sharp(output)
          .resize(24, 24, { fit: 'fill' })
          .ensureAlpha()
          .raw()
          .toBuffer();
        blurhash = encode(new Uint8ClampedArray(pixels), 24, 24, 4, 3);
      }
      const variant = `${width}x${height}.${format}`;
      const file = displayImageFile(key, variant),
        temporary = file + '.' + randomUUID();
      await mkdir(path.dirname(file), { recursive: true });
      try {
        await writeFile(temporary, output);
        await rename(temporary, file);
      } finally {
        await rm(temporary, { force: true }).catch(() => undefined);
      }
      images.push({
        url: new URL('/api/v1/display/image/' + key + '/' + variant, config.PUBLIC_APP_URL).href,
        format,
        width,
        height,
        bytes: output.length,
        dominantColor,
        blurhash,
      });
    }
  }
  return images.length
    ? { imageQuality: 'good', fingerprint, images }
    : { imageQuality: 'low', fingerprint: null, images: [] };
}

export async function findDisplayImages(urls: (string | null)[]) {
  const keys = [...new Set(urls.flatMap((url) => (url ? [imageManifestPrefix + keyOf(url)] : [])))];
  const rows = keys.length
    ? await db.apiCache.findMany({
        where: {
          key: { in: keys },
          expiresAt: { gt: new Date() },
          origin: 'real',
        },
      })
    : [];
  const values = new Map<string, Manifest>();
  for (const row of rows) {
    const item = manifest.safeParse(row.payload);
    if (item.success) values.set(row.key, item.data);
  }
  return (url: string | null) => (url ? values.get(imageManifestPrefix + keyOf(url)) : undefined);
}

export async function refreshDisplayImages() {
  const now = new Date(),
    cutoff = new Date(+now - 14 * 86400000);
  const articles = await db.article.findMany({
    where: { imageUrl: { not: null }, publishedAt: { gte: cutoff } },
    orderBy: { publishedAt: 'desc' },
    select: { id: true, imageUrl: true, publishedAt: true },
    take: 80,
  });
  const existing = await findDisplayImages(articles.map(({ imageUrl }) => imageUrl));
  const urls = new Set<string>();
  const pending = articles
    .filter(({ imageUrl }) => {
      if (!imageUrl || urls.has(imageUrl) || existing(imageUrl)) return false;
      urls.add(imageUrl);
      return true;
    })
    .slice(0, 6);
  let prepared = 0;
  for (const article of pending) {
    const url = article.imageUrl!,
      key = keyOf(url);
    try {
      const payload = await renderDisplayImages(await fetchPublicImage(url), key);
      const validity = {
        payload,
        origin: 'real',
        fetchedAt: now,
        expiresAt: new Date(+article.publishedAt + 14 * 86400000),
      };
      const cacheKey = imageManifestPrefix + key;
      await db.apiCache.upsert({
        where: { key: cacheKey },
        create: { key: cacheKey, ...validity },
        update: validity,
      });
      prepared++;
    } catch (error) {
      logger.debug({ articleId: article.id, err: error }, 'Display image preparation failed');
    }
  }
  return prepared;
}

export async function isReadyDisplayImage(key: string, variant: string) {
  const file = displayImageFile(key, variant);
  const details = await stat(file).catch(() => null);
  return details?.isFile() && details.size <= 150000 ? file : null;
}
