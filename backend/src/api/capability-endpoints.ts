import type { Endpoint } from './schemas.js';
import { capabilitiesSchema, capabilityQuerySchema } from './capability-types.js';
export const capabilityEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/capabilities',
    query: capabilityQuerySchema,
    response: capabilitiesSchema,
  },
];
