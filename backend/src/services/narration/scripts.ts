import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { AppError } from '../../lib/errors.js';
import { eventBriefing } from '../events.js';
import { getNews } from '../news.js';
import { newsAudience, audienceAccepts } from '../news-audience.js';
import { visibleArticleWhere, visibleEventWhere } from '../admin/curation.js';
import { narrationScript, narrationSegment } from '../../api/narration-types.js';
import { narrationOrigin } from './policy.js';
type Segment = z.infer<typeof narrationSegment>;
export type Script = z.infer<typeof narrationScript>;
export const articleSpeechHash = (row: {
  title: string;
  summary: string;
  source: { language: string };
}) =>
  createHash('sha256')
    .update(JSON.stringify([row.title, row.summary, row.source.language]))
    .digest('hex');
export async function currentSpeechSources(ids: string[]) {
  return db.article.findMany({
    where: { id: { in: ids }, origin: narrationOrigin(), ...visibleArticleWhere() },
    include: { source: true },
  });
}
export async function validScript(script: Script) {
  if (script.kind === 'event') {
    const alias = await db.storyMerge.findUnique({ where: { id: script.contextId } });
    if (
      !(await db.worldEvent.findFirst({
        where: { id: alias?.canonicalId ?? script.contextId, ...visibleEventWhere() },
        select: { id: true },
      }))
    )
      return false;
  }
  const rows = await currentSpeechSources(script.snapshots.map((row) => row.id)),
    byId = new Map(rows.map((row) => [row.id, row]));
  return (
    (script.snapshots.length > 0 || !script.segments.length) &&
    script.snapshots.every((snapshot) => {
      const row = byId.get(snapshot.id);
      return row && articleSpeechHash(row) === snapshot.hash;
    })
  );
}
export async function buildSpeechScript(
  kind: 'event' | 'digest',
  eventId?: string,
  userId?: string,
): Promise<Script> {
  let segments: Segment[], contextId: string, stale: boolean;
  if (kind === 'event') {
    const briefing = await eventBriefing(eventId!, 'et', userId);
    segments = briefing.steps.flatMap((step) => step.sentences);
    contextId = eventId!;
    stale = briefing.stale;
  } else {
    if (!userId) throw new AppError(401, 'AUTH_REQUIRED', 'Sign in to use your digest.');
    const audience = await newsAudience(userId);
    contextId = DateTime.now().setZone(audience.preferences.location.timezone).toISODate()!;
    const stored = await db.digest.findUnique({
        where: { userId_date: { userId, date: contextId } },
        select: { content: true },
      }),
      projection = z
        .object({
          stories: z
            .array(
              z.object({
                articles: z.array(z.object({ id: z.string().min(1).max(100) })).max(200),
              }),
            )
            .max(20),
          unavailable: z.array(z.string()).optional(),
        })
        .safeParse(stored?.content);
    if (projection.success) {
      const candidates = await currentSpeechSources([
          ...new Set(
            projection.data.stories.flatMap((story) => story.articles.map((article) => article.id)),
          ),
        ]),
        allowed = new Map(
          candidates
            .filter((article) => audienceAccepts(article, audience))
            .map((article) => [article.id, article]),
        );
      segments = projection.data.stories.flatMap((story) => {
        const row = story.articles.map((article) => allowed.get(article.id)).find(Boolean);
        return row ? [{ text: row.title, articleIds: [row.id] }] : [];
      });
      stale = Boolean(projection.data.unavailable?.includes('stories'));
    } else {
      const stories = await getNews({ limit: 5, sort: 'top' }, userId, {
        cacheOnly: true,
        preferences: audience.preferences,
      });
      segments = stories.items.map((article) => ({
        text: article.title,
        articleIds: [article.id],
      }));
      stale = stories.stale;
    }
  }
  let ids = [...new Set(segments.flatMap((segment) => segment.articleIds))],
    rows = await currentSpeechSources(ids);
  const allowed = new Set(rows.map((row) => row.id));
  segments = segments.filter((segment) => segment.articleIds.every((id) => allowed.has(id)));
  ids = [...new Set(segments.flatMap((segment) => segment.articleIds))];
  const used = new Set(ids);
  rows = rows.filter((row) => used.has(row.id));
  if (kind === 'event' && !segments.length)
    throw new AppError(404, 'NARRATION_NOT_FOUND', 'Narration sources are unavailable.');
  const text = segments.map((segment) => segment.text).join(' ');
  if (text.length > 24000 || segments.length > 200 || ids.length > 200)
    throw new AppError(
      503,
      'NARRATION_UNAVAILABLE',
      'The source briefing exceeds the narration limit.',
    );
  return narrationScript.parse({
    kind,
    contextId,
    language: 'et',
    text,
    segments,
    stale,
    updatedAt:
      rows
        .map((row) => row.fetchedAt.toISOString())
        .sort()
        .at(-1) ?? new Date().toISOString(),
    snapshots: rows
      .map((row) => ({ id: row.id, hash: articleSpeechHash(row) }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  });
}
export const speechId = (script: Script) =>
  createHash('sha256')
    .update(
      JSON.stringify([
        narrationOrigin(),
        'mari',
        script.kind,
        script.contextId,
        script.text,
        script.snapshots,
      ]),
    )
    .digest('hex');
