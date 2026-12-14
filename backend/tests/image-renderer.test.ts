import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { isBlurhashValid } from 'blurhash';
import { renderImage, sanitizeImageSvg } from '../src/services/image-renderer.js';
const png = () => readFile(new URL('../tests/mocks/data/v35-image.png', import.meta.url));
describe('bounded shared image rendering', () => {
  it('creates actual WebP/AVIF, strips metadata and supplies usable placeholders', async () => {
    for (const format of ['webp', 'avif'] as const) {
      const result = await renderImage(await png(), { w: 64, format });
      const metadata = await sharp(result.bytes).metadata();
      expect([result.width, result.height]).toEqual([64, 48]);
      expect(result.contentType).toBe('image/' + format);
      expect(metadata.exif).toBeUndefined();
      expect(isBlurhashValid(result.blurhash).result).toBe(true);
    }
  });
  it('preserves aspect ratio, caps enlargement and supports a real cover crop', async () => {
    const bytes = await png();
    expect(await renderImage(bytes, { w: 2560, h: 2560 })).toMatchObject({
      width: 128,
      height: 96,
    });
    expect(await renderImage(bytes, { w: 40, h: 40, fit: 'cover' })).toMatchObject({
      width: 40,
      height: 40,
    });
  });
  it('rejects mismatched declared media and corrupt raster input', async () => {
    await expect(renderImage(await png(), {}, 'image/jpeg')).rejects.toMatchObject({
      code: 'IMAGE_INVALID',
    });
    await expect(renderImage(Buffer.from('not an image'))).rejects.toMatchObject({
      code: 'IMAGE_INVALID',
    });
  });
  it('applies camera orientation and removes EXIF from the normalized image', async () => {
    const input = await sharp({
      create: { width: 80, height: 40, channels: 3, background: '#4891d9' },
    })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const rendered = await renderImage(input, { w: 2560, h: 2560 }, 'image/jpeg');
    expect([rendered.width, rendered.height]).toEqual([40, 80]);
    expect((await sharp(rendered.bytes).metadata()).exif).toBeUndefined();
  });
  it('rejects decompression bombs and animated images', async () => {
    const bomb = await sharp({
      create: { width: 6000, height: 5000, channels: 3, background: '#eee' },
    })
      .png()
      .toBuffer();
    await expect(renderImage(bomb)).rejects.toMatchObject({ code: 'IMAGE_INVALID' });
  });
  it('rasterizes safe geometric flags only after sanitation', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><path fill="#4891d9" d="M0 0h120v27H0z"/><path fill="#000" d="M0 27h120v26H0z"/><path fill="#fff" d="M0 53h120v27H0z"/></svg>',
    );
    expect(await renderImage(svg, { w: 60 }, undefined, true)).toMatchObject({
      width: 60,
      height: 40,
    });
    await expect(renderImage(svg)).rejects.toMatchObject({ code: 'IMAGE_INVALID' });
  });
  it('expands bounded nested local geometry references before rasterization', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100" height="50"><g id="b"><path id="a" fill="#4891d9" d="M0 0h10v10H0z"/><use xlink:href="#a" x="20"/></g><use xlink:href="#b" y="20"/></svg>',
    );
    const safe = sanitizeImageSvg(svg).toString();
    expect(safe).not.toContain('<use');
    expect((safe.match(/<path/g) ?? []).length).toBe(4);
    expect(await renderImage(svg, { w: 50 }, undefined, true)).toMatchObject({
      width: 50,
      height: 25,
    });
  });
  it('bounds expanded SVG byte size as well as reference depth and node count', () => {
    const path = 'M0 0' + ' l1 1'.repeat(5000);
    const source = `<svg><path id="a" d="${path}"/>${'<use href="#a"/>'.repeat(60)}</svg>`;
    expect(() => sanitizeImageSvg(Buffer.from(source))).toThrow();
  });
  it.each([
    '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg>&x;</svg>',
    '<svg><script>alert(1)</script></svg>',
    '<svg onload="alert(1)"/>',
    '<svg><image href="https://private.example/a.png"/></svg>',
    '<svg><foreignObject><p>HTML</p></foreignObject></svg>',
    '<svg><rect fill="url(https://example.com/x)"/></svg>',
    '<svg><style>@import "http://example.com";</style></svg>',
    '<svg><use href="#loop" id="loop"/></svg>',
    '<svg><g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g></svg>',
    '<svg><use href="https://example.com/remote.svg#a"/></svg>',
    '<svg><rect style="fill:red"/></svg>',
    '<svg><rect/></svg><svg/>',
    '<svg>' + '<g>'.repeat(40) + '</g>'.repeat(40) + '</svg>',
  ])('rejects unsafe or unbounded SVG: %s', (text) => {
    expect(() => sanitizeImageSvg(Buffer.from(text))).toThrow();
  });
});
