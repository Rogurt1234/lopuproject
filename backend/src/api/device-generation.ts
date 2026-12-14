import { z } from 'zod';
export const deviceGenerationHeaderSchema = z.object({
  'x-hommik-generation': z.coerce.number().int().positive(),
});
