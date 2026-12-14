import { z } from 'zod';
import { NEWS_CATEGORIES } from '../lib/news-categories.js';
export const countryTagsSchema = z.array(
  z.object({ iso2: z.string().regex(/^[A-Z]{2}$/), confidence: z.number().min(0).max(1) }).strict(),
);
export const locationSchema = z
  .object({
    name: z.string(),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
  })
  .strict();
export const articleSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    summary: z.string(),
    url: z.url(),
    source: z.string(),
    sourceName: z.string(),
    official: z.literal(true).optional(),
    topic: z.string().nullable(),
    publishedAt: z.iso.datetime({ offset: true }),
    publishedAtEstimated: z.boolean(),
    imageUrl: z.url().nullable(),
    saved: z.boolean(),
    region: z.enum(['ee', 'world']),
    category: z.enum(NEWS_CATEGORIES),
    storyId: z.string().nullable(),
    countries: countryTagsSchema,
    primaryCountry: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .nullable(),
    mentionedCountries: countryTagsSchema,
    location: locationSchema.nullable(),
  })
  .strict();
