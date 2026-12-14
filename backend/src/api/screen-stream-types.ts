import { z } from 'zod';
export const screenSectionIds = [
  'header',
  'news',
  'weather',
  'electricity',
  'heatmaps',
  'watchlist',
  'signals',
  'departures',
  'map',
  'notifications',
] as const;
export const screenUpdatedSchema = z
  .object({
    sectionIds: z.array(z.enum(screenSectionIds)).min(1).max(10),
    updatedAt: z.iso.datetime({ offset: true }),
    stale: z.boolean(),
  })
  .strict();
