import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o } from './v4-types.js';
import { adminMeta, resourceId } from './admin-types.js';
import { flagDecisionSchema, featureKeySchema } from './feature-types.js';

const flags = o({
  flags: z
    .array(flagDecisionSchema)
    .refine((rows) => new Set(rows.map((row) => row.key)).size === rows.length),
  environment: z.string(),
  ...adminMeta,
});
export const effectiveFlagEndpoints: Endpoint[] = [
  { method: 'get', path: '/me/feature-flags', auth: true, response: flags },
  { method: 'get', path: '/devices/:id/feature-flags', response: flags },
  {
    method: 'get',
    path: '/admin/feature-flags/evaluate',
    auth: true,
    admin: true,
    query: o({
      key: featureKeySchema,
      userId: resourceId.optional(),
      deviceId: resourceId.optional(),
      orgId: resourceId.optional(),
    }),
    response: o({ decision: flagDecisionSchema, environment: z.string(), ...adminMeta }),
  },
];
