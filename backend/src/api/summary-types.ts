import { z } from 'zod';
import { strict as o, timestamp } from './v4-types.js';
import { resourceId, bilingualTextSchema, adminMeta } from './admin-types.js';
export const summarySentence = o({
  articleId: resourceId,
  outletId: resourceId,
  sourceId: resourceId,
  sourceName: z.string().min(1).max(200),
  url: z.httpUrl().max(4096),
  language: z.string().max(20).nullable(),
  publishedAt: timestamp,
  text: z.string().min(40).max(500),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
}).refine((value) => value.end - value.start === value.text.length);
export const storySummaryResponse = o({
  storyId: resourceId,
  title: z.string().min(1).max(500),
  mode: z.literal('extractive'),
  algorithm: z.literal('rss-mmr-2'),
  outletCount: z.number().int().min(1).max(100),
  candidateOutlets: z.number().int().min(0).max(100),
  selectedOutlets: z.number().int().min(0).max(3),
  sentences: z.array(summarySentence).max(3),
  text: z.string().max(1502),
  available: z.boolean(),
  reason: z.enum(['INSUFFICIENT_OUTLETS', 'INSUFFICIENT_SOURCE_TEXT']).nullable(),
  selectionTruncated: z.boolean(),
  notice: bilingualTextSchema,
  ...adminMeta,
}).refine(
  (value) =>
    value.candidateOutlets <= value.outletCount &&
    value.text === value.sentences.map((row) => row.text).join(' ') &&
    value.selectedOutlets === new Set(value.sentences.map((row) => row.outletId)).size &&
    (value.available
      ? value.reason === null &&
        value.outletCount >= 3 &&
        value.sentences.length >= 2 &&
        value.selectedOutlets === value.sentences.length
      : value.sentences.length === 0 &&
        value.selectedOutlets === 0 &&
        (value.reason === 'INSUFFICIENT_OUTLETS'
          ? value.outletCount < 3
          : value.reason === 'INSUFFICIENT_SOURCE_TEXT' && value.outletCount >= 3)),
);
export const storySummaryInput = o({ storyId: resourceId });
export const storySummaryCache = o({
  origin: z.literal('real'),
  data: storySummaryResponse,
  articleIds: z.array(resourceId).min(1).max(5000),
  anchorId: resourceId,
  snapshots: z
    .array(o({ id: resourceId, hash: z.string().regex(/^[a-f0-9]{64}$/) }))
    .min(1)
    .max(4),
}).refine((value) => {
  const ids = new Set([...value.data.sentences.map((row) => row.articleId), value.anchorId]);
  return (
    value.snapshots.length === ids.size &&
    new Set(value.snapshots.map((row) => row.id)).size === ids.size &&
    value.snapshots.every((row) => ids.has(row.id) && value.articleIds.includes(row.id)) &&
    new Set(value.articleIds).size === value.articleIds.length
  );
});
export type StorySummary = z.infer<typeof storySummaryResponse>;
export type SummarySentence = z.infer<typeof summarySentence>;
