import { z } from 'zod';
import { DateTime } from 'luxon';
import { NEWS_CATEGORIES } from './lib/news-categories.js';
export const panelSchema = z.enum([
  'news',
  'weather',
  'electricity',
  'markets',
  'currency',
  'map',
  'baltic',
  'signals',
  'transport',
  'calendar',
  'digest',
]);
export const topicSchema = z.enum([
  'estonia',
  'world',
  'business',
  'technology',
  'sports',
  'culture',
  'science',
  'health',
]);
export const symbolSchema = z.string().regex(/^[A-Z^][A-Z0-9.^=-]{0,19}$/);
export const regionSchema = z.enum(['ee', 'world']);
export const categorySchema = z.enum([
  ...NEWS_CATEGORIES,
  'world',
  'majandus',
  'tehnoloogia',
  'teadus',
  'tervis',
  'krimi',
  'õnnetus',
  'kliima',
  'kultuur',
  'poliitika',
  'valimised',
  'konflikt',
]);
export const citySchema = z
  .object({
    id: z.string().min(1).max(50),
    name: z.string().min(1).max(100),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
  })
  .strict();
export const uniqueStrings = <T extends z.ZodType<string>>(item: T, max: number) =>
  z
    .array(item)
    .max(max)
    .refine((values) => new Set(values).size === values.length, 'Duplicate values are not allowed');
export const preferencesSchema = z
  .object({
    city: citySchema,
    sources: uniqueStrings(z.string().min(1).max(50), 100),
    topics: uniqueStrings(topicSchema, 8),
    watchlist: uniqueStrings(symbolSchema, 100),
    layout: uniqueStrings(panelSchema, 10),
    language: z.enum(['et', 'en']),
    readingHistoryEnabled: z.boolean().default(true),
    digestEmailEnabled: z.boolean().default(false),
  })
  .strict();
export const dayQuery = z.object({ day: z.enum(['today', 'tomorrow']).default('today') }).strict();
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => DateTime.fromISO(value).isValid, 'Invalid calendar date');
export const stopIdSchema = z.string().regex(/^(?:\d{1,12}|gtfs:[A-Za-z0-9._:-]{1,150})$/);
export const passwordSchema = z
  .string()
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') >= 10 && Buffer.byteLength(value, 'utf8') <= 72,
    'Password must be 10–72 UTF-8 bytes',
  );
export const emailSchema = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
