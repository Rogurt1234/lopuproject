import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { expect, it } from 'vitest';
import sharp from 'sharp';
import { isBlurhashValid } from 'blurhash';
import {
  imageInfoSchema,
  imageRecordSchema,
  ownerImagePageSchema,
  deviceImagePageSchema,
  imageQuerySchema,
  imageUploadBodySchema,
  imagePatchSchema,
  imageLinkOptionsSchema,
  imageStorageCapacitySchema,
  imageUploadLimitsSchema,
  imageRequestLimit,
} from '../src/api/image-types.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { capabilitiesSchema } from '../src/api/capability-types.js';
import { additionalExportSchema } from '../src/api/privacy-types.js';
import fixture from '../tests/mocks/data/v35-images.json' with { type: 'json' };

const responses: Record<string, z.ZodType> = {
  'GET /img/info': imageInfoSchema,
  'GET /me/images': ownerImagePageSchema,
  'POST /me/images': imageRecordSchema,
  'PATCH /me/images/:id': imageRecordSchema,
  'POST /me/images/:id/url': imageInfoSchema,
  'GET /devices/:id/images': deviceImagePageSchema,
  'POST /devices/:id/images/:imageId/url': imageInfoSchema,
};
for (const [operation, schema] of Object.entries(responses))
  it('validates exact native/canonical fixtures: ' + operation, () => {
    const entry = z
      .object({ response: z.unknown(), canonicalResponse: z.unknown() })
      .parse(fixture.operations[operation as keyof typeof fixture.operations]);
    schema.parse(entry.response);
    const [method, path] = operation.split(' ');
    canonicalModel({
      method: z.enum(['get', 'post', 'patch']).parse(method!.toLowerCase()),
      path: path!,
      response: schema,
    }).schema.parse(entry.canonicalResponse);
  });
it('covers every new operation and validates empty collections, capacities and export schema20', () => {
  expect(Object.keys(fixture.operations)).toHaveLength(9);
  ownerImagePageSchema.parse(fixture.emptyOwnerPage);
  deviceImagePageSchema.parse(fixture.emptyDevicePage);
  imageInfoSchema.parse(fixture.avifInfo);
  capabilitiesSchema
    .extend({
      limits: capabilitiesSchema.shape.limits.extend({
        photoStorage: imageStorageCapacitySchema,
        imageUpload: imageUploadLimitsSchema,
      }),
    })
    .parse(fixture.capabilities);
  const parsed = additionalExportSchema.parse(fixture.exportExample);
  expect(parsed.schemaVersion).toBe(22);
  expect(parsed.records).toHaveLength(61);
  expect(parsed.records.filter((row) => row.kind === 'imageAssets')).toHaveLength(1);
  expect(imageRequestLimit(3145728)).toBe(4198400);
});
it('has self-authored valid binary fixtures matching their recorded metadata and placeholders', async () => {
  for (const [format, record] of Object.entries(fixture.binaries)) {
    const bytes = readFileSync(new URL('../tests/mocks/data/' + record.file, import.meta.url));
    expect(bytes.toString('base64')).toBe(record.contentBase64);
    expect(bytes.length).toBe(record.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(record.sha256);
    const info = await sharp(bytes).metadata();
    expect([info.width, info.height]).toEqual([128, 96]);
    expect(info.format).toBe(format === 'avif' ? 'heif' : format);
    expect(info.exif).toBeUndefined();
  }
  expect(isBlurhashValid(fixture.operations['GET /img/info'].response.image.blurhash).result).toBe(
    true,
  );
  expect(isBlurhashValid(fixture.avifInfo.image.blurhash).result).toBe(true);
});
it('validates source exclusivity, geometry, bounded signatures and canonical base64', () => {
  imageQuerySchema.parse(fixture.operations['GET /img'].request.query);
  imageUploadBodySchema().parse(fixture.operations['POST /me/images'].request.body);
  imagePatchSchema.parse(fixture.operations['PATCH /me/images/:id'].request.body);
  imageLinkOptionsSchema.parse(fixture.operations['POST /me/images/:id/url'].request.body);
  for (const input of [
    {},
    { assetId: 'asset' },
    { token: 'token' },
    { url: 'https://example.test/a.png', assetId: 'asset', token: 'token' },
    { url: 'file:///private.png' },
    { url: 'https://user:secret@example.test/a.png' },
    { url: 'https://example.test/a.png', w: 0 },
    { url: 'https://example.test/a.png', w: 2561 },
    { url: 'https://example.test/a.png', fit: 'cover' },
  ])
    expect(imageQuerySchema.safeParse(input).success).toBe(false);
  for (const data of ['A', 'Zh==', 'AA=A', '====', 'Zg==\n', 'AAAA'.repeat(10)])
    expect(
      imageUploadBodySchema(4).safeParse({ contentType: 'image/png', contentBase64: data }).success,
    ).toBe(false);
  expect(imagePatchSchema.safeParse({}).success).toBe(false);
  expect(imageLinkOptionsSchema.safeParse({ expiresInSeconds: 301 }).success).toBe(false);
});
