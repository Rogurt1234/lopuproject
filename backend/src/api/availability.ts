import { z } from 'zod';
export const sectionSchema = z.union([
  z
    .object({
      status: z.enum(['ok', 'stale']),
      data: z.union([
        z.null(),
        z.string(),
        z.number(),
        z.boolean(),
        z.array(z.unknown()),
        z.record(z.string(), z.unknown()),
      ]),
    })
    .strict(),
  z
    .object({
      status: z.literal('error'),
      error: z.object({ code: z.string(), message: z.string() }).strict(),
    })
    .strict(),
]);
export type Section = z.infer<typeof sectionSchema>;
