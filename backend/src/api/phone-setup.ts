import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { deviceSchema, screenSchema } from './device-types.js';
import { strict as o, timestamp } from './v4-types.js';

const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const orientation = z.enum(['portrait', 'landscape']);
export const setupTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
export const setupCodeSchema = z.string().regex(/^[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}$/);
export const issueSetupInput = o({
  bootId: z.uuid(),
  model: z.string().trim().min(1).max(100).optional(),
  screenSize: screenSchema.optional(),
  orientation: orientation.optional(),
});
export const setupSessionResponse = o({
  setupUrl: z.url(),
  shortCode: setupCodeSchema,
  expiresAt: timestamp,
});
export const setupReadResponse = o({
  suggestedName: z.string(),
  model: z.string().nullable(),
  screenSize: screenSchema,
  orientation,
  status: z.literal('available'),
  expiresAt: timestamp,
});
export const setupCodeInput = o({ shortCode: setupCodeSchema });
export const setupClaimInput = o({ copyFromDeviceId: identifier.optional() });
export const setupCredentialResponse = o({
  deviceId: identifier,
  deviceToken: z.string().regex(/^[a-f0-9]{64}$/),
  generation: z.number().int().positive(),
});
const setupFrame = o({
  deviceId: identifier,
  generation: z.number().int().nonnegative(),
  updatedAt: timestamp,
});
export const setupStreamSchemas = {
  'setup.opened': setupFrame,
  'setup.progress': z.union([
    setupFrame.extend({ step: z.enum(['opened', 'claimed']) }),
    setupFrame.extend({ step: z.enum(['draft_created', 'draft_updated']), draftId: z.uuid() }),
  ]),
};

export const phoneSetupEndpoints: Endpoint[] = [
  {
    method: 'post',
    path: '/devices/:id/setup-session',
    body: issueSetupInput,
    response: setupSessionResponse,
  },
  {
    method: 'get',
    path: '/setup/:token',
    params: o({ token: setupTokenSchema }),
    response: setupReadResponse,
  },
  { method: 'post', path: '/setup/by-code', body: setupCodeInput, response: setupReadResponse },
  {
    method: 'post',
    path: '/setup/claim',
    auth: true,
    body: setupClaimInput,
    response: o({ device: deviceSchema }),
  },
  {
    method: 'post',
    path: '/devices/:id/setup-credential',
    body: o({}),
    response: setupCredentialResponse,
  },
];
