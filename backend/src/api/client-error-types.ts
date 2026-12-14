import { z } from 'zod';
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const instant = z.iso.datetime({ offset: true });
export const clientErrorKinds = ['render', 'unhandled-rejection', 'network', 'unknown'] as const;
export const clientErrorKindSchema = z.enum(clientErrorKinds);
export const clientErrorNames = [
  'Error',
  'TypeError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'ChunkLoadError',
  'AbortError',
  'UnknownError',
] as const;
export const clientErrorRoutes = [
  '/',
  '/ekraan',
  '/uudised',
  '/maailm',
  '/turud',
  '/turud/:symbol',
  '/elekter',
  '/salvestatud',
  '/alusta',
  '/seaded',
  '/seaded/seadmed',
  '/seo',
  '/hommik',
  '/signaalid',
  '/kaart',
  '/laanemeri',
  '/riik/:iso2',
  '/liikumine',
  '/kodu',
  '/automaatika',
  '/households/invite',
  '/connect/calendar/callback',
  '/teavitused',
  '/login',
  '/registreeru',
  '/mis-on-uut',
  '/unustasin-parooli',
  '/taasta-parool',
  '/kinnita-email',
  '/dev/motion',
  '/admin',
  '/admin/:section',
  '/other',
] as const;
export const clientErrorVersionSchema = z
  .string()
  .max(80)
  .regex(
    /^(?:\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[A-Za-z0-9.-]{1,24})?(?:\+[a-fA-F0-9]{7,40})?|[a-fA-F0-9]{7,40}|dev|unknown)$/,
  );
export const clientErrorDeviceIdSchema = z
  .string()
  .min(1)
  .max(150)
  .regex(/^[A-Za-z0-9_-]+$/);
export const clientErrorInputSchema = object({
  route: z.string().min(1).max(2048),
  version: clientErrorVersionSchema,
  kind: clientErrorKindSchema.default('unknown'),
  errorName: z.string().max(80).optional(),
  deviceId: clientErrorDeviceIdSchema.optional(),
  message: z.string().max(2000).optional(),
  stack: z.string().max(8192).optional(),
  frames: z
    .array(
      object({
        file: z.string().min(1).max(512),
        line: z.number().int().min(1).max(10000000),
        column: z.number().int().min(0).max(1000000),
      }),
    )
    .max(10)
    .optional(),
});
export const clientErrorHeadersSchema = z.object({
  'x-hommik-generation': z.coerce.number().int().nonnegative().optional(),
});
export const clientErrorSchema = object({
  id: clientErrorDeviceIdSchema,
  routeTemplate: z.enum(clientErrorRoutes),
  version: clientErrorVersionSchema,
  kind: clientErrorKindSchema,
  errorName: z.enum(clientErrorNames),
  frames: z
    .array(
      object({
        assetHash: z.string().regex(/^[A-Za-z0-9_-]{8}$/),
        line: z.number().int().min(1).max(10000000),
        column: z.number().int().min(0).max(1000000),
      }),
    )
    .max(10),
  userId: z.string().nullable(),
  deviceId: clientErrorDeviceIdSchema.nullable(),
  deviceGeneration: z.number().int().nonnegative().nullable(),
  createdAt: instant,
});
const meta = {
  updatedAt: instant,
  stale: z.boolean(),
  source: object({
    id: z.literal('hommik:client-errors'),
    type: z.literal('derived'),
    observedAt: instant,
  }),
};
export const clientErrorAcceptedSchema = object({
  reportId: clientErrorDeviceIdSchema,
  accepted: z.literal(true),
  ...meta,
});
export const clientErrorPageSchema = object({
  items: z.array(clientErrorSchema),
  nextCursor: z.string().max(512).nullable(),
  retention: object({
    days: z.number().int().min(1).max(30),
    maxRecords: z.number().int().min(100).max(100000),
  }),
  ...meta,
});
export const clientErrorQuerySchema = object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  from: instant.optional(),
  to: instant.optional(),
  kind: clientErrorKindSchema.optional(),
  version: clientErrorVersionSchema.optional(),
  deviceId: clientErrorDeviceIdSchema.optional(),
}).refine((value) => !value.from || !value.to || Date.parse(value.from) <= Date.parse(value.to), {
  path: ['to'],
  message: 'End must not precede start.',
});
export type ClientErrorInput = z.infer<typeof clientErrorInputSchema>;
export type ClientErrorQuery = z.infer<typeof clientErrorQuerySchema>;
export type ClientErrorDto = z.infer<typeof clientErrorSchema>;
