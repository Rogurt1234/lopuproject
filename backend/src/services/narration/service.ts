import { createHash } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../logger.js';
import type { FeatureSubject } from '../../api/feature-types.js';
import { narrationCache, narrationReason, narrationResponse } from '../../api/narration-types.js';
import { monitoredJob } from '../monitoring.js';
import { withFeatureSubject } from '../flags/index.js';
import {
  narrationOrigin,
  narrationKey,
  queueKey,
  narrationNotice,
  narrationPolicy,
} from './policy.js';
import { buildSpeechScript, validScript, speechId, type Script } from './scripts.js';
import { cleanupSpeechFiles, readSpeechFile, writeSpeechFile } from './store.js';
import { synthesizeSpeech } from './provider.js';
import { parseWav, speechChunks } from './wav.js';
const fresh = 7 * 86400000,
  hard = 14 * 86400000;
function parseEntry(value: unknown, id?: string) {
  const parsed = narrationCache.safeParse(value);
  if (!parsed.success || parsed.data.origin !== narrationOrigin()) return null;
  const entry = parsed.data,
    refs = new Set(entry.script.segments.flatMap((segment) => segment.articleIds));
  if (
    entry.script.text !== entry.script.segments.map((segment) => segment.text).join(' ') ||
    refs.size !== entry.script.snapshots.length ||
    entry.script.snapshots.some((snapshot) => !refs.has(snapshot.id))
  )
    return null;
  if (
    id &&
    ((entry.origin === 'real' && speechId(entry.script) !== id) ||
      (entry.audio &&
        (entry.audio.id !== id || entry.audio.url !== '/api/v1/narration/audio/' + id)))
  )
    return null;
  return entry;
}
const fromError = (error: unknown) => {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    ['ENOSPC', 'EDQUOT'].includes(String(error.code))
  )
    return 'DISK_LOW' as const;
  const parsed = narrationReason.safeParse(error instanceof Error ? error.message : null);
  return parsed.success ? parsed.data : ('UPSTREAM_UNAVAILABLE' as const);
};
async function entryFor(id: string) {
  const row = await db.apiCache.findUnique({ where: { key: narrationKey(id) } });
  return row?.origin === narrationOrigin() && +row.expiresAt > Date.now()
    ? parseEntry(row.payload, id)
    : null;
}
async function queue(script: Script, id: string, missingFile = false) {
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      const now = new Date(),
        key = narrationKey(id),
        old = await tx.apiCache.findUnique({ where: { key } }),
        cached = old && +old.expiresAt > +now ? parseEntry(old.payload, id) : null;
      if (
        cached &&
        (cached.state === 'queued' ||
          Date.parse(cached.retryAt) > +now ||
          (!missingFile &&
            cached.state === 'ready' &&
            cached.generatedAt &&
            Date.parse(cached.generatedAt) + fresh > +now))
      )
        return cached;
      const value = narrationCache.parse({
          origin: narrationOrigin(),
          script,
          state: 'queued',
          audio: missingFile ? null : (cached?.audio ?? null),
          generatedAt: missingFile ? null : (cached?.generatedAt ?? null),
          reason: 'AUDIO_PENDING',
          retryAt: now.toISOString(),
        }),
        data = {
          payload: value,
          origin: narrationOrigin(),
          fetchedAt: now,
          expiresAt: new Date(+now + hard),
        };
      await tx.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
      const key2 = queueKey(id),
        queued = {
          payload: { id },
          origin: narrationOrigin(),
          fetchedAt: now,
          expiresAt: new Date(+now + hard),
        };
      await tx.apiCache.upsert({
        where: { key: key2 },
        create: { key: key2, ...queued },
        update: queued,
      });
      return value;
    }),
  );
}
export function kickNarration() {
  void monitoredJob('narration', processPendingNarration).catch((error) =>
    logger.warn({ code: fromError(error) }, 'Narration work could not complete'),
  );
}
export async function processPendingNarration() {
  return withFeatureSubject({}, async () => {
    const now = Date.now(),
      deadline = now + 50000,
      rows = await db.apiCache.findMany({
        where: {
          key: { startsWith: 'narration-queue:v21:' + narrationOrigin() + ':' },
          origin: narrationOrigin(),
          fetchedAt: { lte: new Date() },
          expiresAt: { gt: new Date() },
        },
        orderBy: { fetchedAt: 'asc' },
        take: 4,
      });
    let processed = 0,
      failed = 0;
    for (const row of rows) {
      if (Date.now() >= deadline) break;
      const input = z
        .object({ id: z.string().regex(/^[a-f0-9]{64}$/) })
        .strict()
        .safeParse(row.payload);
      if (!input.success) {
        await db.apiCache.deleteMany({ where: { key: row.key } });
        continue;
      }
      const id = input.data.id,
        entry = await entryFor(id);
      if (!entry || !(await validScript(entry.script))) {
        await db.apiCache.deleteMany({ where: { key: { in: [row.key, narrationKey(id)] } } });
        continue;
      }
      try {
        const policy = await narrationPolicy({});
        if (!policy.provider) throw new Error(policy.reason ?? 'FEATURE_DISABLED');
        const bytes = await synthesizeSpeech(entry.script.text, deadline),
          finalPolicy = await narrationPolicy({});
        if (!finalPolicy.provider) throw new Error(finalPolicy.reason ?? 'FEATURE_DISABLED');
        if (!(await validScript(entry.script))) {
          await db.apiCache.deleteMany({ where: { key: { in: [row.key, narrationKey(id)] } } });
          continue;
        }
        await writeSpeechFile(id, bytes);
        const generatedAt = new Date(),
          value = narrationCache.parse({
            ...entry,
            state: 'ready',
            reason: null,
            generatedAt: generatedAt.toISOString(),
            retryAt: generatedAt.toISOString(),
            audio: {
              id,
              url: '/api/v1/narration/audio/' + id,
              contentType: 'audio/wav',
              bytes: bytes.length,
              sha256: createHash('sha256').update(bytes).digest('hex'),
              durationSeconds: Number(parseWav(bytes).duration.toFixed(3)),
              expiresAt: new Date(+generatedAt + hard).toISOString(),
            },
          });
        await databaseWrite(() =>
          db.$transaction(async (tx) => {
            await tx.apiCache.updateMany({
              where: { key: narrationKey(id), origin: narrationOrigin() },
              data: {
                payload: value,
                fetchedAt: generatedAt,
                expiresAt: new Date(+generatedAt + hard),
              },
            });
            await tx.apiCache.deleteMany({ where: { key: row.key } });
          }),
        );
        processed++;
      } catch (error) {
        const reason = fromError(error),
          retryAt = new Date(Date.now() + 60000),
          value = narrationCache.parse({
            ...entry,
            state: 'failed',
            reason,
            retryAt: retryAt.toISOString(),
          });
        await databaseWrite(() =>
          db.$transaction(async (tx) => {
            await tx.apiCache.updateMany({
              where: { key: narrationKey(id), origin: narrationOrigin() },
              data: { payload: value },
            });
            if (
              [
                'FEATURE_DISABLED',
                'FLAGS_UNAVAILABLE',
                'LICENSE_REQUIRED',
                'NOT_CONFIGURED',
                'TEXT_TOO_LONG',
              ].includes(reason)
            )
              await tx.apiCache.deleteMany({ where: { key: row.key } });
            else
              await tx.apiCache.updateMany({
                where: { key: row.key },
                data: { fetchedAt: retryAt },
              });
          }),
        );
        failed++;
      }
    }
    if (failed)
      throw new AppError(
        503,
        'NARRATION_REFRESH_FAILED',
        'Some narration assets could not be refreshed.',
      );
    return { processed, failed };
  });
}
export async function getNarration(
  kind: 'event' | 'digest',
  eventId?: string,
  userId?: string,
  subject?: FeatureSubject,
) {
  let policy = await narrationPolicy(subject);
  const script = await buildSpeechScript(kind, eventId, userId),
    id = speechId(script);
  let entry = await entryFor(id),
    audio = entry?.audio ?? null,
    reason: z.infer<typeof narrationReason> | null = policy.reason,
    stale = script.stale,
    missingFile = false;
  if (audio)
    try {
      if (Date.parse(audio.expiresAt) <= Date.now()) throw new Error('EXPIRED');
      await readSpeechFile(id, audio.sha256);
    } catch {
      audio = null;
      entry = null;
      missingFile = true;
    }
  if (policy.provider) {
    try {
      speechChunks(script.text);
    } catch {
      reason = 'TEXT_TOO_LONG';
    }
    if (!script.segments.length) reason = 'NOT_CONFIGURED';
    const expired = entry?.generatedAt ? Date.parse(entry.generatedAt) + fresh <= Date.now() : true;
    if (!reason && (!audio || expired)) {
      entry = await queue(script, id, missingFile);
      reason = entry.reason ?? 'AUDIO_PENDING';
      if (entry.state === 'queued') kickNarration();
    }
    if (audio && entry) {
      stale ||= entry.state !== 'ready' || expired;
      reason = null;
    }
  } else audio = null;
  policy = await narrationPolicy(subject);
  if (!policy.provider) {
    audio = null;
    reason = policy.reason;
  }
  if (!(await validScript(script)))
    throw new AppError(404, 'NARRATION_NOT_FOUND', 'Narration sources are unavailable.');
  return narrationResponse.parse({
    kind,
    contextId: script.contextId,
    language: 'et',
    text: script.text,
    segments: script.segments,
    audio,
    available: Boolean(audio),
    reason: audio ? null : (reason ?? 'NOT_CONFIGURED'),
    fallback: { available: policy.browser, language: 'et-EE' },
    notice: narrationNotice,
    updatedAt: audio && entry?.generatedAt ? entry.generatedAt : script.updatedAt,
    stale,
  });
}
export async function readNarrationAudio(id: string, subject?: FeatureSubject) {
  const policy = await narrationPolicy(subject);
  if (!policy.provider)
    throw new AppError(
      503,
      policy.reason === 'FLAGS_UNAVAILABLE' ? 'FEATURE_FLAGS_UNAVAILABLE' : 'NARRATION_UNAVAILABLE',
      'Narration audio is unavailable.',
    );
  const entry = await entryFor(id);
  if (
    !entry?.audio ||
    Date.parse(entry.audio.expiresAt) <= Date.now() ||
    !(await validScript(entry.script))
  )
    throw new AppError(404, 'NARRATION_NOT_FOUND', 'Narration audio not found.');
  let bytes: Buffer;
  try {
    bytes = await readSpeechFile(id, entry.audio.sha256);
  } catch {
    throw new AppError(404, 'NARRATION_NOT_FOUND', 'Narration audio not found.');
  }
  if (!(await narrationPolicy(subject)).provider || !(await validScript(entry.script)))
    throw new AppError(404, 'NARRATION_NOT_FOUND', 'Narration audio not found.');
  return {
    bytes,
    stale:
      entry.state !== 'ready' ||
      !entry.generatedAt ||
      Date.parse(entry.generatedAt) + fresh <= Date.now(),
  };
}
export async function cleanupNarration() {
  const result = await cleanupSpeechFiles();
  await db.apiCache.deleteMany({
    where: {
      origin: narrationOrigin(),
      key: { startsWith: 'narration' },
      expiresAt: { lt: new Date() },
    },
  });
  return result;
}
