import { z } from 'zod';
import specification from './errors.json' with { type: 'json' };
type Code = keyof typeof specification.errors;
export const serverErrorCodeSchema = z.enum(Object.keys(specification.errors) as [Code, ...Code[]]);
export const apiErrorCatalogSchema = z.record(
  serverErrorCodeSchema,
  z
    .object({
      httpStatuses: z.array(z.number().int().min(400).max(599)).min(1),
      meaning: z.string().min(1).max(1000),
      recovery: z.enum([
        'correct',
        'authenticate',
        'permissions',
        'refresh',
        'wait',
        'configure',
        'report',
      ]),
    })
    .strict(),
);
export const apiErrorCatalog = apiErrorCatalogSchema.parse(specification.errors);
