import type { Prisma } from '@prisma/client';
import { config } from '../config.js';
export function streamOrigin(): Prisma.StreamMessageWhereInput {
  return config.NODE_ENV === 'test' ? { origin: { in: ['real', 'fixture'] } } : { origin: 'real' };
}
export function brokerStreamOrigin(): Prisma.StreamMessageWhereInput {
  return streamOrigin();
}
export function matchesStreamOrigin(origin: string) {
  return origin === 'real' || (config.NODE_ENV === 'test' && origin === 'fixture');
}
