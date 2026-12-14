import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp as time } from './v4-types.js';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
export const deviceCommand = z.enum([
  'identify',
  'restart',
  'wifi-setup',
  'unpair',
  'factory-reset',
]);
export const commandInput = o({ confirmationId: id.optional() });
export const commandState = o({
  id,
  command: deviceCommand,
  status: z.enum(['queued', 'completed', 'failed', 'timed_out']),
  createdAt: time,
  expiresAt: time,
  message: z.string().nullable(),
});
export const rotationInput = o({
  orientation: z.enum(['portrait', 'landscape']),
  rotationDegrees: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
});
export const rotationTrial = rotationInput.extend({
  id,
  applied: z.boolean(),
  expiresAt: time,
});
export const rotationStreamSchema = {
  'device.rotation.trial': o({
    deviceId: id,
    generation: z.number().int().nonnegative(),
    updatedAt: time,
    trial: rotationTrial,
  }),
};

export const displayCommandEndpoints: Endpoint[] = [
  {
    method: 'post',
    path: '/me/devices/:id/commands/:command',
    auth: true,
    status: 202,
    params: o({ id, command: deviceCommand }),
    body: commandInput,
    response: z.union([
      o({ action: commandState }),
      o({ confirmation: o({ id, expiresAt: time }) }),
    ]),
  },
  {
    method: 'get',
    path: '/me/devices/:id/commands/:actionId',
    auth: true,
    response: o({ action: commandState }),
  },
  {
    method: 'post',
    path: '/me/devices/:id/rotation/:trialId/confirm',
    auth: true,
    body: o({}),
    response: o({ confirmed: z.literal(true) }),
  },
  {
    method: 'post',
    path: '/devices/:id/rotation/:trialId/ack',
    body: o({ applied: z.boolean() }),
    response: o({ expiresAt: time }),
  },
];
