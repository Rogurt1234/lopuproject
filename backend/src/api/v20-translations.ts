import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { deviceGenerationHeaderSchema } from './device-generation.js';
import * as s from './translation-types.js';
export const translationEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/news/:id/translation',
    query: s.translationQuery,
    response: s.translationSingle,
  },
  {
    method: 'post',
    path: '/news/translations',
    body: s.translationInput,
    response: s.translationBatch,
  },
  {
    method: 'post',
    path: '/devices/:id/translations',
    headers: deviceGenerationHeaderSchema,
    body: s.translationInput,
    response: s.translationBatch.extend({ generation: z.number().int().nonnegative() }),
  },
];
