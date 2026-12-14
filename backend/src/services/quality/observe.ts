import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { within } from '../../lib/deadline.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../logger.js';

export const qualityOrigin = () => 'real';
const sampleSchema = z
  .object({
    id: z.string().max(120).optional(),
    sourceId: z.string().regex(/^[a-z0-9._:-]{1,100}$/),
    observedAt: z.date().optional(),
    itemCount: z.number().int().nonnegative(),
    inputCount: z.number().int().nonnegative().nullable().optional(),
    invalidCount: z.number().int().nonnegative().nullable().optional(),
    duplicateCount: z.number().int().nonnegative().nullable().optional(),
    parseError: z.boolean().nullable().optional(),
    success: z.boolean(),
    newestItemAt: z.date().nullable().optional(),
    implausible: z.boolean().optional(),
    errorCode: z
      .string()
      .regex(/^[A-Z0-9_]{1,80}$/)
      .nullable()
      .optional(),
  })
  .strict();
export type QualitySampleInput = z.input<typeof sampleSchema>;
export async function recordQuality(input: QualitySampleInput) {
  try {
    const { id = randomUUID(), ...sample } = sampleSchema.parse(input);
    await within(
      databaseWrite(() =>
        db.sourceQualitySample.upsert({
          where: { id },
          create: { id, ...sample, origin: qualityOrigin() },
          update: sample,
        }),
      ),
      1000,
    );
  } catch {
    logger.warn({ sourceId: input.sourceId }, 'Quality observation could not be recorded');
  }
}
export function payloadCount(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (!value || typeof value !== 'object') return 0;
  const obj = value as Record<string, unknown>;
  if (typeof obj.count === 'number' && Number.isInteger(obj.count) && obj.count >= 0)
    return obj.count;
  const arrays = Object.values(obj).filter(Array.isArray);
  return arrays.length ? Math.max(...arrays.map((a) => a.length)) : 1;
}
export async function observeSource<T>(
  sourceId: string,
  work: () => Promise<T>,
  measure: (value: T) => Partial<QualitySampleInput> = (value) => ({
    itemCount: payloadCount(value),
  }),
): Promise<T> {
  try {
    const value = await work();
    await recordQuality({
      sourceId,
      itemCount: payloadCount(value),
      success: true,
      parseError: false,
      newestItemAt: new Date(),
      ...measure(value),
    });
    return value;
  } catch (error) {
    if (
      error instanceof AppError &&
      ['FEATURE_DISABLED', 'FEATURE_FLAGS_UNAVAILABLE'].includes(error.code)
    )
      throw error;
    await recordQuality({
      sourceId,
      itemCount: 0,
      success: false,
      parseError: error instanceof z.ZodError ? true : null,
      implausible: error instanceof AppError && error.code === 'DATA_QUALITY_REJECTED',
      errorCode:
        error instanceof AppError
          ? error.code
          : error instanceof z.ZodError
            ? 'INVALID_RESPONSE'
            : 'UPSTREAM_UNAVAILABLE',
    });
    throw error;
  }
}
export function qualitySourceForCache(key: string) {
  if (key.startsWith('weather:')) return 'weather';
  if (key === 'currency:EUR') return 'currency';
  if (/^(?:market:v2:|quote:)/.test(key) || key === 'markets:baltic') return 'market-data';
  if (key.startsWith('transport:departures:')) return 'transport';
  return null;
}
