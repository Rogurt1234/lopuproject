import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o } from './v4-types.js';

const id = z.string().regex(/^[A-Za-z0-9:_-]{1,160}$/);
export const displayImageKey = z.string().regex(/^[a-f0-9]{64}$/);
export const displayVariant = z.string().regex(/^(720x1280|1080x1920|1280x800|1920x1080)\.(avif|webp)$/);
export const displayImage = o({
  url: z.url(), format: z.enum(['avif', 'webp']), width: z.number().int().positive(),
  height: z.number().int().positive(), bytes: z.number().int().min(1).max(150000),
  dominantColor: z.string().regex(/^#[0-9a-f]{6}$/), blurhash: z.string().min(6).max(100),
});
export const displaySceneFields = {
  dwellMs: z.number().int().min(10000).max(20000),
  images: z.array(displayImage).max(8),
  imageQuality: z.enum(['good', 'low', 'none']),
  textLength: z.enum(['short', 'medium', 'long']),
  transitionGroup: z.string().min(1).max(30),
  phoneUrl: z.url().nullable(),
};
export const displaySceneMeta = o(displaySceneFields);
export const screenRotationItem = displaySceneMeta.extend({ id, type: z.enum(['news', 'world-event']) });
export const feedVersion = z.uuid();
export const feedQuery = o({ since: feedVersion.optional() });
export const feedDelta = o({ fromVersion: feedVersion, removedSceneIds: z.array(id), sceneOrder: z.array(id) });
export const frameMetrics = {
  transitionFrameP95Ms: z.number().min(0).max(10000).nullable().optional(),
  droppedFramePercent: z.number().min(0).max(100).nullable().optional(),
};

export const displaySceneEndpoints: Endpoint[] = [
  { method: 'get', path: '/display/map/:id', params: o({ id }), binary: 'image/png' },
  { method: 'get', path: '/display/image/:key/:variant', params: o({ key: displayImageKey, variant: displayVariant }),
    binary: 'image/webp', binaryAlternatives: ['image/avif'] },
];
