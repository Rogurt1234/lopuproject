import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { storySummaryInput, storySummaryResponse } from './summary-types.js';
import { deviceGenerationHeaderSchema } from './device-generation.js';
export const storySummaryEndpoints: Endpoint[] = [
  { method: 'get', path: '/news/stories/:id/summary', response: storySummaryResponse },
  {
    method: 'post',
    path: '/devices/:id/story-summary',
    body: storySummaryInput,
    headers: deviceGenerationHeaderSchema,
    response: storySummaryResponse.safeExtend({ generation: z.number().int().nonnegative() }),
  },
];
