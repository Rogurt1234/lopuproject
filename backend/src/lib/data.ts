import { config } from '../config.js';
import type { Prisma } from '@prisma/client';
export const dataMeta = () => ({ updatedAt: new Date().toISOString(), stale: false });
export const dataOrigin = () => (config.NODE_ENV === 'test' ? {} : { origin: 'real' });
export const projectionStoryOrigin = (): Prisma.StoryWhereInput =>
  config.NODE_ENV === 'test'
    ? {}
    : { articles: { some: { origin: 'real' }, none: { origin: { not: 'real' } } } };
