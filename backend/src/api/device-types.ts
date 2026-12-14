import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';
import { clockContext } from './clock.js';
import { displayAgenda } from './calendar-types.js';
import { displaySceneMeta, feedDelta, feedVersion, frameMetrics } from './display-scenes.js';
export const sceneTypes = [
  'news',
  'weather',
  'electricity',
  'electricity-week',
  'markets',
  'world-event',
  'baltic',
  'transport',
  'calendar',
  'digest',
  'signals',
] as const;
export const sceneTypeSchema = z.enum(sceneTypes);
export const screenSchema = o({
  widthPx: z.number().int().min(240).max(8192),
  heightPx: z.number().int().min(240).max(8192),
  diagonalInch: z.number().min(2).max(150).nullable(),
});
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  pct = z.number().int().min(0).max(100);
export const displaySettingsSchema = o({
  orientation: z.enum(['portrait', 'landscape']),
  rotationDegrees: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  screenSize: screenSchema,
  scenes: z
    .array(
      o({
        type: sceneTypeSchema,
        enabled: z.boolean(),
        durationSec: z.number().int().min(5).max(600),
      }),
    )
    .min(1)
    .max(sceneTypes.length)
    .refine((a) => new Set(a.map((s) => s.type)).size === a.length, 'Duplicate scenes'),
  sceneOrder: z.enum(['smart', 'fixed']),
  fixedZones: o({
    top: z.literal('clock-weather-electricity'),
    bottom: z.enum(['ticker', 'none']),
  }),
  idleReturnSec: z.number().int().min(5).max(3600),
  nightMode: o({
    enabled: z.boolean(),
    from: time,
    to: time,
    behaviour: z.enum(['dim', 'clock-only', 'off']),
    brightness: pct,
  }),
  dayBrightness: pct,
  performance: z.enum(['auto', 'full', 'lite']),
  burnInProtection: z.boolean(),
  revision: z.number().int().nonnegative(),
  updatedAt: t,
});
export type DisplaySettings = z.infer<typeof displaySettingsSchema>;
export function defaultDisplaySettings(screen?: z.infer<typeof screenSchema>): DisplaySettings {
  return {
    orientation: 'portrait',
    rotationDegrees: 0,
    screenSize: screen ?? { widthPx: 720, heightPx: 1280, diagonalInch: 7 },
    scenes: sceneTypes.map((type) => ({
      type,
      enabled: true,
      durationSec: type === 'news' ? 30 : 20,
    })),
    sceneOrder: 'smart',
    fixedZones: { top: 'clock-weather-electricity', bottom: 'ticker' },
    idleReturnSec: 30,
    nightMode: { enabled: true, from: '23:00', to: '06:30', behaviour: 'dim', brightness: 10 },
    dayBrightness: 80,
    performance: 'auto',
    burnInProtection: true,
    revision: 0,
    updatedAt: new Date().toISOString(),
  };
}
export const deviceHealthSchema = o({
  appVersion: z.string().min(1).max(80),
  agentVersion: z.string().min(1).max(80).optional(),
  osVersion: z.string().min(1).max(120),
  uptimeSec: z.number().nonnegative().max(1e10),
  cpuTempC: z.number().min(-50).max(150).nullable(),
  freeDiskBytes: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable(),
  wifiSignalDbm: z.number().min(-150).max(0).nullable(),
  currentScene: z.string().max(200).nullable(),
  lastError: z.string().max(1000).nullable(),
  timeSynced: z.boolean().optional(),
  clockOffsetMs: z.number().int().safe().nullable().optional(),
  ...frameMetrics,
});
export const deviceSchema = o({
  id: z.string(),
  name: z.string(),
  room: z.string().nullable(),
  serialSuffix: z.string(),
  paired: z.boolean(),
  createdAt: t,
  lastSeenAt: t.nullable(),
  offline: z.boolean(),
  health: deviceHealthSchema.nullable(),
  displaySettings: displaySettingsSchema,
  clockNeedsAttention: z.boolean().optional(),
});
const sceneData = new Map<string, z.ZodType>();
export const configureSceneSchemas = (schemas: Record<string, z.ZodType>) => {
  for (const [k, v] of Object.entries(schemas)) sceneData.set(k, v);
};
export const newsSceneDataSchema = o({
  articleId: z.string(),
  storyId: z.string().nullable(),
  headline: z.string(),
  summary: z.string(),
  summarySentences: z
    .array(o({ text: z.string(), articleId: z.string() }))
    .min(1)
    .max(3),
  source: z.string(),
  sourceName: z.string(),
  time: t,
  imageUrl: z.url().nullable(),
  shortUrl: z.url().optional(),
  importance: z.number().min(0).max(100),
});
const sceneBase = o({
  ...displaySceneMeta.partial().shape,
  id: z.string(),
  type: sceneTypeSchema,
  durationSec: z.number(),
  createdAt: t,
  expiresAt: t,
  majorUpdate: z.boolean(),
  articleIds: z.array(z.string()),
  data: z.unknown(),
});
const sceneFor = <T extends (typeof sceneTypes)[number]>(type: T) =>
  sceneBase.extend({ type: z.literal(type), data: z.lazy(() => sceneData.get(type) ?? z.never()) });
export const sceneSchema = z.discriminatedUnion('type', [
  sceneFor('news'),
  sceneFor('weather'),
  sceneFor('electricity'),
  sceneFor('electricity-week'),
  sceneFor('markets'),
  sceneFor('world-event'),
  sceneFor('baltic'),
  sceneFor('transport'),
  sceneFor('calendar'),
  sceneFor('digest'),
  sceneFor('signals'),
]);
export type DisplayScene = z.infer<typeof sceneSchema>;
export const deviceFeedSchema = o({
  deviceId: z.string(),
  generation: z.number(),
  planId: z.string(),
  feedVersion: feedVersion.optional(),
  delta: feedDelta.optional(),
  performanceMode: z.enum(['full', 'lite']).optional(),
  cacheBudgetMb: z.literal(500).optional(),
  displayOptions: o({
    theme: z.enum(['light', 'dark', 'system']),
    heatmaps: o({ baltic: z.boolean(), us: z.boolean(), eu: z.boolean() }),
  }).optional(),
  scenes: z.array(sceneSchema),
  displaySettings: displaySettingsSchema,
  generatedAt: t,
  validUntil: t,
  ownerLeaseExpiresAt: t,
  clock: clockContext.optional(),
  clockCorrectionMs: z.number().int().safe().nullable().optional(),
  agenda: displayAgenda.optional(),
  available: z.boolean(),
  updatedAt: t,
  stale: z.boolean(),
});
export const deviceActionSchema = o({
  id: z.string(),
  type: z.enum(['reload', 'reboot', 'identify', 'wifi-setup', 'unpair', 'factory-reset']),
  createdAt: t,
  expiresAt: t,
});
export const releaseSchema = o({
  id: z.string(),
  version: z.string(),
  channel: z.enum(['stable', 'beta']),
  downloadUrl: z.url(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  sizeBytes: z.number().int().positive(),
  rolloutPercent: pct,
  rollback: z.boolean(),
  active: z.boolean(),
  createdAt: t,
});
export const releaseInputSchema = releaseSchema
  .omit({ id: true, active: true, createdAt: true })
  .extend({ rollback: z.boolean().default(false) });
export const engagementSchema = o({
  events: z
    .array(
      o({
        id: z.string().regex(/^[A-Za-z0-9_-]{8,100}$/),
        type: z.enum([
          'scene.shown',
          'tap',
          'qr.shown',
          'qr.scanned',
          'show-more',
          'show-less',
          'swipe-away',
        ]),
        sceneId: z.string().min(1).max(100),
        articleId: z.string().max(100).optional(),
        durationMs: z.number().int().min(0).max(3600000).optional(),
        occurredAt: t,
      }),
    )
    .min(1)
    .max(100),
});
export const deviceStreamSchemas = {
  'feed.updated': o({ feedVersion }),
  'device.feed.updated': o({
    deviceId: z.string(),
    generation: z.number().int().nonnegative(),
    reason: z.enum([
      'news',
      'electricity',
      'forecast',
      'preferences',
      'engagement',
      'calendar',
      'household',
    ]),
    updatedAt: t,
  }),
  'device.paired': o({
    deviceId: z.string(),
    generation: z.number(),
    paired: z.literal(true),
    updatedAt: t,
  }),
  'device.unpaired': o({
    deviceId: z.string(),
    generation: z.number(),
    paired: z.literal(false),
    updatedAt: t,
  }),
  'device.settings': o({
    deviceId: z.string(),
    generation: z.number(),
    settings: displaySettingsSchema,
    updatedAt: t,
  }),
  'device.action': o({
    deviceId: z.string(),
    generation: z.number(),
    action: deviceActionSchema,
    updatedAt: t,
  }),
};
