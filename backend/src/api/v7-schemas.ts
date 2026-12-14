import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o, timestamp as t } from './v4-types.js';
import { ownerDisplayPatch } from './remote-display.js';
import { rotationTrial } from './display-commands.js';
import { feedQuery } from './display-scenes.js';
import {
  deviceSchema,
  screenSchema,
  displaySettingsSchema,
  deviceFeedSchema,
  engagementSchema,
  deviceHealthSchema,
  deviceActionSchema,
  releaseSchema,
  releaseInputSchema,
} from './device-types.js';
const s = z.string(),
  meta = { updatedAt: t, stale: z.literal(false) },
  action = o({ action: deviceActionSchema }),
  device = o({ device: deviceSchema });
export const deviceRegisterSchema = o({
  hardwareSerial: s
    .trim()
    .min(4)
    .max(128)
    .regex(/^[A-Za-z0-9._:-]+$/),
  appVersion: s.max(80).optional(),
  osVersion: s.max(120).optional(),
  screenSize: screenSchema.optional(),
  reset: z.boolean().optional(),
});
export const v7Endpoints: Endpoint[] = [
  {
    method: 'post',
    path: '/devices/register',
    status: 201,
    body: deviceRegisterSchema,
    response: o({ deviceId: s, deviceToken: s }),
  },
  {
    method: 'post',
    path: '/devices/pairing-code',
    body: o({}).optional(),
    response: o({
      code: s.regex(/^[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}$/),
      qrUrl: z.url(),
      expiresAt: t,
    }),
  },
  {
    method: 'post',
    path: '/devices/pair',
    auth: true,
    body: o({ code: s.regex(/^[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}$/) }),
    response: device,
  },
  {
    method: 'get',
    path: '/devices/:id/status',
    response: o({
      device: deviceSchema,
      owner: o({ displayName: s }).nullable(),
      generation: z.number(),
    }),
  },
  {
    method: 'get',
    path: '/me/devices',
    auth: true,
    response: o({ devices: z.array(deviceSchema), ...meta }),
  },
  {
    method: 'patch',
    path: '/me/devices/:id',
    auth: true,
    body: ownerDisplayPatch,
    response: device.extend({ rotationTrial: rotationTrial.optional() }),
  },
  { method: 'delete', path: '/me/devices/:id', auth: true, status: 204 },
  { method: 'get', path: '/devices/:id/display-settings', response: displaySettingsSchema },
  {
    method: 'put',
    path: '/devices/:id/display-settings',
    auth: true,
    body: z.record(s, z.unknown()),
    response: displaySettingsSchema,
  },
  { method: 'get', path: '/devices/:id/feed', query: feedQuery, response: deviceFeedSchema },
  {
    method: 'post',
    path: '/devices/:id/events',
    status: 202,
    body: engagementSchema,
    response: o({ accepted: z.number(), duplicates: z.number() }),
  },
  {
    method: 'post',
    path: '/devices/:id/heartbeat',
    body: deviceHealthSchema,
    response: o({
      serverTime: t,
      paired: z.boolean(),
      generation: z.number(),
      displayRevision: z.number(),
      actions: z.array(deviceActionSchema),
    }),
  },
  {
    method: 'get',
    path: '/admin/devices',
    auth: true,
    admin: true,
    query: o({
      cursor: s.max(100).optional(),
      limit: z.coerce.number().int().min(1).max(200).optional(),
      ownerId: s.regex(/^[A-Za-z0-9_-]{1,100}$/).optional(),
      paired: z.enum(['true', 'false']).optional(),
      online: z.enum(['true', 'false']).optional(),
    }),
    response: o({ devices: z.array(deviceSchema), nextCursor: s.nullable(), ...meta }),
  },
  {
    method: 'post',
    path: '/devices/:id/actions',
    auth: true,
    status: 201,
    body: o({ type: z.enum(['reload', 'reboot', 'identify']) }),
    response: action,
  },
  {
    method: 'get',
    path: '/devices/:id/actions',
    response: o({ actions: z.array(deviceActionSchema), ...meta }),
  },
  {
    method: 'post',
    path: '/devices/:id/actions/:actionId/ack',
    body: o({ status: z.enum(['completed', 'failed']), error: s.max(1000).optional() }),
    response: o({ acknowledged: z.literal(true) }),
  },
  {
    method: 'get',
    path: '/devices/:id/update',
    query: o({ version: s.min(1).max(80), channel: z.enum(['stable', 'beta']).default('stable') }),
    response: o({
      available: z.boolean(),
      release: releaseSchema
        .omit({ rolloutPercent: true, active: true, createdAt: true })
        .nullable(),
      ...meta,
    }),
  },
  {
    method: 'post',
    path: '/admin/device-releases',
    auth: true,
    admin: true,
    status: 201,
    body: releaseInputSchema,
    response: o({ release: releaseSchema }),
  },
  {
    method: 'get',
    path: '/admin/device-releases',
    auth: true,
    admin: true,
    response: o({ releases: z.array(releaseSchema), ...meta }),
  },
  {
    method: 'patch',
    path: '/admin/device-releases/:id',
    auth: true,
    admin: true,
    body: o({
      rolloutPercent: z.number().int().min(0).max(100).optional(),
      active: z.boolean().optional(),
      rollback: z.boolean().optional(),
    }),
    response: o({ release: releaseSchema }),
  },
  { method: 'get', path: '/media/:key.webp' },
  { method: 'get', path: '/s/:code', status: 302 },
];
