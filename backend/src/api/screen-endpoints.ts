import type { Endpoint } from './schemas.js';
import { screenSchema, screenQuerySchema } from './screen-types.js';
export const screenEndpoints: Endpoint[] = [
  { method: 'get', path: '/screen', query: screenQuerySchema, response: screenSchema },
];
