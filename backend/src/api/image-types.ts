import { z } from 'zod';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const instant = z.iso.datetime({ offset: true });
export const imageIdSchema = z
  .string()
  .min(1)
  .max(150)
  .regex(/^[A-Za-z0-9_-]+$/);
export const imageFormatSchema = z.enum(['webp', 'avif']);
export const imageInputTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
export const imageRequestLimit = (maxDecodedBytes: number) =>
  Math.ceil(maxDecodedBytes / 3) * 4 + 4096;
export const imageStorageCapacitySchema = z.discriminatedUnion('state', [
  object({ state: z.literal('unavailable'), value: z.literal(0), unit: z.literal('bytes') }),
  object({
    state: z.literal('limited'),
    value: z.number().int().positive(),
    unit: z.literal('bytes'),
  }),
]);
export const imageUploadLimitsSchema = object({
  maxDecodedBytes: z.number().int().positive(),
  maxRequestBytes: z.number().int().positive(),
  maxImages: z.number().int().positive(),
  contentTypes: z.tuple([
    z.literal('image/jpeg'),
    z.literal('image/png'),
    z.literal('image/webp'),
    z.literal('image/avif'),
  ]),
});
export const imageTransformShape = {
  w: z.coerce.number().int().min(1).max(2560).optional(),
  h: z.coerce.number().int().min(1).max(2560).optional(),
  fit: z.enum(['inside', 'cover']).optional(),
  format: imageFormatSchema.optional(),
};
const cover = (input: { w?: number; h?: number; fit?: string }, context: z.RefinementCtx) => {
  if (input.fit === 'cover' && (!input.w || !input.h))
    context.addIssue({
      code: 'custom',
      path: ['fit'],
      message: 'Cover requires width and height.',
    });
};
const publicUrl = z
  .url()
  .max(4096)
  .refine((value) => {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      (!url.port || ['80', '443'].includes(url.port))
    );
  }, 'A public HTTP(S) image URL is required.');
export const imageQuerySchema = object({
  url: publicUrl.optional(),
  assetId: imageIdSchema.optional(),
  token: z.string().min(1).max(2048).optional(),
  ...imageTransformShape,
}).superRefine((input, context) => {
  cover(input, context);
  if (input.url ? Boolean(input.assetId || input.token) : !input.assetId || !input.token)
    context.addIssue({
      code: 'custom',
      path: ['url'],
      message: 'Choose a public URL or a signed private asset.',
    });
});
export const imageLinkOptionsSchema = object({
  ...imageTransformShape,
  expiresInSeconds: z.number().int().min(60).max(300).optional(),
}).superRefine(cover);
export const ownerImageLinkOptionsSchema = object({
  ...imageLinkOptionsSchema.shape,
  deviceId: imageIdSchema.optional(),
}).superRefine(cover);
export const imageUploadBodySchema = (maxDecodedBytes = 3145728) =>
  object({
    contentType: z.enum(imageInputTypes),
    contentBase64: z
      .string()
      .min(4)
      .max(Math.ceil(maxDecodedBytes / 3) * 4)
      .regex(/^[A-Za-z0-9+/]*={0,2}$/)
      .refine((value) => {
        if (value.length % 4 || value.length > Math.ceil(maxDecodedBytes / 3) * 4) return false;
        const bytes = Buffer.from(value, 'base64');
        return bytes.length <= maxDecodedBytes && bytes.toString('base64') === value;
      }, 'Canonical base64 within the upload limit is required.'),
    label: z.string().trim().max(100).default(''),
    sharedWithDevices: z.boolean().default(false),
  });
export const imagePatchSchema = object({
  label: z.string().trim().max(100).optional(),
  sharedWithDevices: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one field is required.');
export const imageListQuerySchema = object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const privateImageSchema = object({
  id: imageIdSchema,
  label: z.string().max(100),
  sharedWithDevices: z.boolean(),
  width: z.number().int().min(1).max(2560),
  height: z.number().int().min(1).max(2560),
  bytes: z.number().int().positive(),
  contentType: z.literal('image/webp'),
  blurhash: z.string().min(6).max(200),
  createdAt: instant,
  updatedAt: instant,
});
export const imageMetaShape = {
  updatedAt: instant,
  stale: z.boolean(),
  source: object({
    id: z.literal('hommik:images'),
    type: z.literal('derived'),
    observedAt: instant,
  }),
};
export const imageInfoSchema = object({
  image: object({
    url: z.url(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    bytes: z.number().int().positive(),
    contentType: z.enum(['image/webp', 'image/avif']),
    blurhash: z.string().min(6).max(200),
    sourceUrl: z.url().nullable(),
    private: z.boolean(),
    expiresAt: instant.nullable(),
  }),
  ...imageMetaShape,
});
export const imageRecordSchema = object({ image: privateImageSchema, ...imageMetaShape });
export const deviceImagePageSchema = object({
  items: z.array(privateImageSchema),
  nextCursor: z.string().min(1).max(512).nullable(),
  ...imageMetaShape,
});
export const ownerImagePageSchema = deviceImagePageSchema.extend({
  storage: object({
    usedBytes: z.number().int().nonnegative(),
    maxBytes: z.number().int().positive(),
    remainingBytes: z.number().int().nonnegative(),
    imageCount: z.number().int().nonnegative(),
    maxImages: z.number().int().positive(),
  }),
});
export type ImageQuery = z.infer<typeof imageQuerySchema>;
export type ImageLinkOptions = z.infer<typeof imageLinkOptionsSchema>;
export type PrivateImage = z.infer<typeof privateImageSchema>;
