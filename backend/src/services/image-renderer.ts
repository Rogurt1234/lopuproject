import sharp from 'sharp';
import { encode } from 'blurhash';
import { load } from 'cheerio';
import type { Element } from 'domhandler';
import { XMLValidator } from 'fast-xml-parser';
import { AppError } from '../lib/errors.js';
import type { ImageLinkOptions } from '../api/image-types.js';

export const invalidImage = () =>
  new AppError(400, 'IMAGE_INVALID', 'The image cannot be processed safely.');
const elements = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'defs',
  'clipPath',
  'mask',
  'linearGradient',
  'radialGradient',
  'stop',
  'title',
  'desc',
  'use',
]);
const attributes = new Set([
  'xmlns',
  'xmlns:xlink',
  'version',
  'width',
  'height',
  'viewBox',
  'preserveAspectRatio',
  'id',
  'd',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'points',
  'fill',
  'fill-rule',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'opacity',
  'transform',
  'clip-path',
  'clip-rule',
  'mask',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientUnits',
  'gradientTransform',
  'spreadMethod',
  'fx',
  'fy',
  'href',
  'xlink:href',
]);

/** Rebuild geometry only, before libvips sees any SVG bytes. */
export function sanitizeImageSvg(bytes: Buffer): Buffer {
  if (bytes.length > 262144) throw invalidImage();
  const text = bytes.toString('utf8');
  if (/<!DOCTYPE|<!ENTITY|\u0000|\uFFFD/i.test(text) || XMLValidator.validate(text) !== true)
    throw invalidImage();
  const $ = load(text, { xmlMode: true });
  if ($.root().children().length !== 1 || $.root().children()[0]?.tagName !== 'svg')
    throw invalidImage();
  let count = 0;
  $('*').each((_index, node) => {
    if (!('tagName' in node) || !('attribs' in node)) throw invalidImage();
    if (++count > 2048 || !elements.has(node.tagName) || $(node).parents().length > 32)
      throw invalidImage();
    for (const [key, value] of Object.entries(node.attribs)) {
      if (key === 'xmlns' && value === 'http://www.w3.org/2000/svg') continue;
      if (key === 'xmlns:xlink' && value === 'http://www.w3.org/1999/xlink') {
        $(node).removeAttr(key);
        continue;
      }
      if (
        !attributes.has(key) ||
        value.length > 32768 ||
        /[<>\\]|(?:https?:|data:|file:|javascript:|@import|expression\s*\()/i.test(value)
      )
        throw invalidImage();
      if (/url\s*\(/i.test(value) && !/^url\(#[A-Za-z][\w-]{0,80}\)$/.test(value))
        throw invalidImage();
      if (
        ['href', 'xlink:href'].includes(key) &&
        (node.tagName !== 'use' || !/^#[A-Za-z][\w-]{0,80}$/.test(value))
      )
        throw invalidImage();
      if (key === 'xmlns' && value !== 'http://www.w3.org/2000/svg') throw invalidImage();
      if (key === 'xmlns:xlink') $(node).removeAttr(key);
    }
  });
  $('title,desc').remove();
  const ids = new Map<string, Element>();
  $('[id]').each((_index, node) => {
    if (!('attribs' in node)) throw invalidImage();
    const id = node.attribs.id!;
    if (!/^[A-Za-z][\w-]{0,80}$/.test(id) || ids.has(id)) throw invalidImage();
    ids.set(id, node);
  });
  let expanded = 0,
    serializedBytes = 0;
  const bound = (markup: string) => {
    serializedBytes += Buffer.byteLength(markup);
    if (serializedBytes > 1048576) throw invalidImage();
    return markup;
  };
  const escape = (value: string) =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  function geometry(node: Element, chain: Set<Element>, depth: number, copy = false): string {
    if (++expanded > 2048 || depth > 32 || chain.has(node)) throw invalidImage();
    const next = new Set([...chain, node]);
    if (node.tagName === 'use') {
      const href = node.attribs.href ?? node.attribs['xlink:href'];
      const target = href ? ids.get(href.slice(1)) : undefined;
      if (!target) throw invalidImage();
      const x = node.attribs.x ?? '0',
        y = node.attribs.y ?? '0';
      if (!/^-?\d{1,6}(?:\.\d{1,5})?$/.test(x) || !/^-?\d{1,6}(?:\.\d{1,5})?$/.test(y))
        throw invalidImage();
      const values = {
        ...node.attribs,
        transform: (node.attribs.transform ?? '') + ` translate(${x} ${y})`,
      };
      const attrs = Object.entries(values)
        .filter(([key]) => !['href', 'xlink:href', 'x', 'y', 'id'].includes(key))
        .map(([key, value]) => ` ${key}="${escape(value)}"`)
        .join('');
      const start = bound(`<g${attrs}>`);
      bound('</g>');
      return `${start}${geometry(target, next, depth + 1, true)}</g>`;
    }
    if (
      copy &&
      (['defs', 'mask', 'clipPath', 'linearGradient', 'radialGradient', 'stop', 'svg'].includes(
        node.tagName,
      ) ||
        Object.values(node.attribs).some((value) => /url\s*\(/i.test(value)))
    )
      throw invalidImage();
    const attrs = Object.entries(node.attribs)
      .filter(([key]) => !(copy && key === 'id'))
      .map(([key, value]) => ` ${key}="${escape(value)}"`)
      .join('');
    const start = bound(`<${node.tagName}${attrs}>`),
      end = bound(`</${node.tagName}>`);
    return `${start}${node.children
      .filter((child): child is Element => 'tagName' in child)
      .map((child) => geometry(child, next, depth + 1, copy))
      .join('')}${end}`;
  }
  return Buffer.from(geometry($.root().children()[0]!, new Set(), 0));
}
function rasterType(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return 'image/png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP')
    return 'image/webp';
  if (
    bytes.subarray(4, 8).toString() === 'ftyp' &&
    /avif|avis/.test(bytes.subarray(8, 32).toString())
  )
    return 'image/avif';
  return null;
}
let active = 0;
const waiting: Array<() => void> = [];
async function permit<T>(work: () => Promise<T>) {
  if (active >= 4) {
    if (waiting.length >= 16)
      throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Image processing is busy. Please retry.');
    await new Promise<void>((resolve) => waiting.push(resolve));
  } else active++;
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}
export type RenderedImage = {
  bytes: Buffer;
  width: number;
  height: number;
  contentType: 'image/webp' | 'image/avif';
  blurhash: string;
};
export async function renderImage(
  bytes: Buffer,
  options: ImageLinkOptions = {},
  declaredType?: string,
  allowSvg = false,
): Promise<RenderedImage> {
  return permit(async () => {
    try {
      if (!bytes.length || bytes.length > 8388608) throw invalidImage();
      const type = rasterType(bytes);
      if (declaredType && type !== declaredType) throw invalidImage();
      const input = type
        ? bytes
        : allowSvg
          ? sanitizeImageSvg(bytes)
          : (() => {
              throw invalidImage();
            })();
      const image = sharp(input, {
        limitInputPixels: 25000000,
        animated: false,
        failOn: 'warning',
      }).timeout({ seconds: 4 });
      const metadata = await image.metadata();
      if (
        !metadata.width ||
        !metadata.height ||
        (metadata.pages ?? 1) > 1 ||
        metadata.width * metadata.height > 25000000
      )
        throw invalidImage();
      const resized = image.rotate().resize({
        width: options.w ?? (options.h ? undefined : 960),
        height: options.h,
        fit: options.fit ?? 'inside',
        withoutEnlargement: true,
      });
      const format = options.format ?? 'webp';
      const result = await (
        format === 'avif'
          ? resized.avif({ quality: 55, effort: 2 })
          : resized.webp({ quality: 80, effort: 3 })
      ).toBuffer({ resolveWithObject: true });
      if (result.data.length > 2097152) throw invalidImage();
      const preview = await sharp(result.data)
        .resize({ width: 32, height: 32, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      return {
        bytes: result.data,
        width: result.info.width,
        height: result.info.height,
        contentType: format === 'avif' ? 'image/avif' : 'image/webp',
        blurhash: encode(
          new Uint8ClampedArray(preview.data),
          preview.info.width,
          preview.info.height,
          Math.min(4, preview.info.width),
          Math.min(3, preview.info.height),
        ),
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw invalidImage();
    }
  });
}
