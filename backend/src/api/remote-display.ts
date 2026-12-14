import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { deviceSchema, displaySettingsSchema } from './device-types.js';
import { preferencesDocumentSchema } from './preferences-types.js';
import { strict as o, timestamp as time } from './v4-types.js';
import { rotationInput, rotationTrial } from './display-commands.js';
import { stopFavourite } from './stop-picker.js';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const token = z.string().regex(/^[A-Za-z0-9_-]{16}$/);
const fields = displaySettingsSchema.shape;
const news = preferencesDocumentSchema.shape.news.omit({ languages: true });
const watchlist = preferencesDocumentSchema.shape.markets.shape.watchlist;
const favourites = z.array(stopFavourite).max(25);
const markets = o({
  watchlist,
  heatmaps: o({ baltic: z.boolean(), us: z.boolean(), eu: z.boolean() }),
});
const transport = o({ favourites });
const weather = o({ cityId: id });
export const deviceProfile = o({
  scenes: fields.scenes,
  sceneOrder: fields.sceneOrder,
  dayBrightness: fields.dayBrightness,
  nightMode: fields.nightMode,
  speed: z.enum(['calm', 'normal', 'fast']),
  news,
  markets,
  transport,
  weather,
  clockStyle: z.enum(['splitflap', 'digital', 'analog']),
  theme: z.enum(['light', 'dark', 'system']),
});
export const deviceProfilePatch = deviceProfile
  .partial()
  .extend({
    news: news.partial().optional(),
    markets: markets
      .partial()
      .extend({ heatmaps: markets.shape.heatmaps.partial().optional() })
      .optional(),
    nightMode: fields.nightMode.partial().optional(),
    transport: transport.optional(),
    weather: weather.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one display field is required');
export const qrMode = z.enum(['everyone_view', 'household_only', 'locked_24h']);
const qrNotifications = z.enum(['off', 'daily', 'every_change']);
const rights = z.enum(['view', 'full']);
export const remoteQrResponse = o({
  url: z.url(),
  validFrom: time,
  expiresAt: time,
  rotateAt: time,
});
const opened = o({ deviceId: id, rights, expiresAt: time });
const showing = o({
  sceneId: id,
  title: z.string(),
  shownAt: time,
  phoneUrl: z.url().nullable(),
});
export const nowShowingInput = o({ sceneId: id });
export const remoteProfile = opened.extend({
  name: z.string(),
  profile: deviceProfile,
  nowShowing: z.array(showing).max(5),
  attention: z.array(o({ id, title: z.string(), fixPath: z.string().optional() })).max(10),
});
export const remoteChange = o({
  id,
  source: z.enum(['qr', 'owner', 'restore', 'undo']),
  fields: z.array(z.string()),
  changedAt: time,
});
export const remoteSaved = o({ profile: deviceProfile, change: remoteChange });
export const ownerDisplayResponse = o({
  device: deviceSchema,
  profile: deviceProfile,
  rotationTrial: rotationTrial.nullable(),
  remote: o({
    mode: qrMode,
    lockedUntil: time.nullable(),
    notifications: qrNotifications,
    history: z.array(remoteChange).max(100),
    scansByDay: z.array(o({ date: z.iso.date(), count: z.number().int().nonnegative() })).max(30),
    qrChangeCount: z.number().int().nonnegative(),
    mostChanged: z.array(o({ field: z.string(), count: z.number().int().positive() })),
  }),
});
export const ownerDisplayPatch = o({
  name: z.string().trim().min(1).max(80).optional(),
  room: z.string().trim().min(1).max(80).nullable().optional(),
  profile: deviceProfilePatch.optional(),
  accessMode: qrMode.optional(),
  qrNotifications: qrNotifications.optional(),
  performance: fields.performance.optional(),
  rotation: rotationInput.optional(),
});
export const remoteStreamSchemas = {
  'profile.changed': o({
    deviceId: id,
    generation: z.number().int().nonnegative(),
    revision: z.number().int().nonnegative(),
    updatedAt: time,
  }),
};
export const remoteEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/devices/:id/remote-qr',
    query: o({ next: z.literal('1').optional() }),
    response: remoteQrResponse,
  },
  { method: 'get', path: '/r/:token', params: o({ token }), response: opened },
  {
    method: 'get',
    path: '/remote/:deviceId',
    params: o({ deviceId: id }),
    response: remoteProfile,
  },
  {
    method: 'patch',
    path: '/remote/:deviceId/profile',
    params: o({ deviceId: id }),
    body: deviceProfilePatch,
    response: remoteSaved,
  },
  {
    method: 'post',
    path: '/remote/:deviceId/undo',
    params: o({ deviceId: id }),
    body: o({}),
    response: remoteSaved,
  },
  {
    method: 'post',
    path: '/devices/:id/now-showing',
    body: nowShowingInput,
    response: o({ accepted: z.boolean() }),
  },
  { method: 'get', path: '/me/devices/:id', auth: true, response: ownerDisplayResponse },
  {
    method: 'post',
    path: '/me/devices/:id/history/:changeId/restore',
    auth: true,
    body: o({}),
    response: remoteSaved,
  },
];
