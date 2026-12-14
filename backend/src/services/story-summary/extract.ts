import { createHash } from 'node:crypto';
import { AppError } from '../../lib/errors.js';
import { storySummaryResponse } from '../../api/summary-types.js';
import { eligibleStoryArticles } from '../story-articles.js';
import { candidatePool, type SummaryRow } from './candidates.js';
import { selectMmr } from './mmr.js';
import { summaryNotice } from './policy.js';
import { sameStory, storySignature } from '../../lib/story-matching.js';
export const summaryFingerprint = (row: SummaryRow) =>
  createHash('sha256')
    .update(
      JSON.stringify([
        row.id,
        row.sourceId,
        row.title,
        row.summary,
        row.url,
        row.publishedAt.toISOString(),
        row.source.name,
        row.source.language,
      ]),
    )
    .digest('hex');
export function buildStorySummary(storyId: string, rows: SummaryRow[], now = new Date()) {
  if (rows.length > 5000)
    throw new AppError(
      503,
      'SUMMARY_CAPACITY_BOUND',
      'The story exceeds the summary capacity bound.',
    );
  const { articles, observations } = eligibleStoryArticles(rows);
  if (observations.size > 100)
    throw new AppError(
      503,
      'SUMMARY_CAPACITY_BOUND',
      'The story exceeds the summary capacity bound.',
    );
  if (!articles.length) throw new AppError(404, 'SUMMARY_NOT_FOUND', 'Story summary not found.');
  const anchor = articles.at(-1)!,
    anchorSignature = storySignature(anchor.title),
    cohort = articles.filter(
      (row) => row.id === anchor.id || sameStory(anchorSignature, storySignature(row.title)),
    ),
    candidates = candidatePool(cohort),
    chosen = observations.size >= 3 ? selectMmr(candidates.pool) : [],
    available = chosen.length >= 2,
    sentences = available ? chosen : [],
    data = storySummaryResponse.parse({
      storyId,
      title: anchor.title,
      mode: 'extractive',
      algorithm: 'rss-mmr-2',
      outletCount: observations.size,
      candidateOutlets: candidates.candidateOutlets,
      selectedOutlets: sentences.length,
      sentences,
      text: sentences.map((row) => row.text).join(' '),
      available,
      reason: available
        ? null
        : observations.size < 3
          ? 'INSUFFICIENT_OUTLETS'
          : 'INSUFFICIENT_SOURCE_TEXT',
      selectionTruncated: candidates.selectionTruncated,
      notice: summaryNotice,
      updatedAt: now.toISOString(),
      stale: false,
    });
  const byId = new Map(articles.map((row) => [row.id, row]));
  return {
    data,
    articleIds: [...observations.values()].flatMap((items) => items.map((row) => row.id)),
    anchorId: anchor.id,
    snapshots: [...new Set([...sentences.map((sentence) => sentence.articleId), anchor.id])].map(
      (id) => ({ id, hash: summaryFingerprint(byId.get(id)!) }),
    ),
  };
}
