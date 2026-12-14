import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { coverageInput, coverageResponse, coverageReference } from './coverage-types.js';
import { deviceGenerationHeaderSchema } from './device-generation.js';
export const coverageEndpoints: Endpoint[] = [
  { method: 'get', path: '/news/stories/:id/coverage', response: coverageResponse },
  {
    method: 'post',
    path: '/devices/:id/coverage',
    headers: deviceGenerationHeaderSchema,
    body: coverageInput,
    response: coverageResponse.extend({ generation: z.number().int().nonnegative() }),
  },
  { method: 'get', path: '/reference/coverage-regions', response: coverageReference },
];
