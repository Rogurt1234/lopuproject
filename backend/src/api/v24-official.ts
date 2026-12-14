import type { Endpoint } from './schemas.js';
import { officialSourceCatalogue } from './official-source-types.js';
export const officialSourceEndpoints: Endpoint[] = [
  { method: 'get', path: '/reference/official-sources', response: officialSourceCatalogue },
];
