import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { narrationQuery, narrationResponse, narrationInput } from './narration-types.js';
import { deviceGenerationHeaderSchema } from './device-generation.js';
export const narrationEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/events/:id/briefing/audio',
    query: narrationQuery,
    response: narrationResponse,
  },
  {
    method: 'get',
    path: '/me/digest/today/audio',
    auth: true,
    query: narrationQuery,
    response: narrationResponse,
  },
  {
    method: 'post',
    path: '/devices/:id/narration',
    headers: deviceGenerationHeaderSchema,
    body: narrationInput,
    response: narrationResponse.extend({ generation: z.number().int().nonnegative() }),
  },
  { method: 'get', path: '/narration/audio/:id', binary: 'audio/wav' },
];
