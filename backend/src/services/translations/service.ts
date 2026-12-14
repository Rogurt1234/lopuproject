import { z } from 'zod';
import type { ApiCache } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import { within } from '../../lib/deadline.js';
import { requestContext } from '../../lib/request-context.js';
import {
  translationCache,
  translationInput,
  type translationLanguage,
  translationItem,
} from '../../api/translation-types.js';
import type { FeatureSubject } from '../../api/feature-types.js';
import { singleFlight } from '../cache.js';
import { visibleArticleWhere } from '../admin/curation.js';
import {
  translationPolicy,
  translationKey,
  translationNotice,
  translationOrigin,
  originalText,
  sourceLanguage,
  credits,
  type TranslationRow,
  type TranslationPolicy,
} from './policy.js';
import {
  translateTexts,
  TranslationFailure,
  type ProviderReason,
  type ProviderName,
} from './provider.js';
type Target = z.infer<typeof translationLanguage>;
type Cached = z.infer<typeof translationCache>;
const ttl = 30 * 86400000;
const activeBatches = new Set<symbol>();
function parseEntry(entry: ApiCache | undefined, target: Target) {
  if (entry?.origin !== translationOrigin()) return null;
  const result = translationCache.safeParse(entry.payload);
  return result.success &&
    result.data.language === target &&
    result.data.attribution.name === credits[result.data.provider].name &&
    result.data.attribution.url === credits[result.data.provider].url
    ? { value: result.data, fetchedAt: entry.fetchedAt, expiresAt: entry.expiresAt }
    : null;
}
async function fill(
  rows: TranslationRow[],
  target: Target,
  policy: TranslationPolicy,
  deadline: number,
  subject?: FeatureSubject,
) {
  const reasons = new Map<string, ProviderReason>();
  if (activeBatches.size >= 8)
    return new Map(rows.map((row) => [row.id, 'UPSTREAM_UNAVAILABLE' as const]));
  const token = Symbol();
  activeBatches.add(token);
  try {
    for (const source of ['en', 'et'] as const) {
      const group = rows.filter((row) => sourceLanguage(row) === source);
      if (!group.length) continue;
      const texts: string[] = [],
        positions = group.map((row) => {
          const original = originalText(row),
            title = texts.push(original.title) - 1,
            summary = original.summary ? texts.push(original.summary) - 1 : null;
          return { row, title, summary };
        });
      let result: string[] | undefined,
        provider: ProviderName | undefined,
        last: ProviderReason = 'NOT_CONFIGURED';
      for (const choice of ['tartunlp', 'argos'] as const) {
        if (!policy[choice]) continue;
        if (Date.now() >= deadline) {
          last = 'UPSTREAM_UNAVAILABLE';
          break;
        }
        try {
          const providerDeadline =
            choice === 'tartunlp' && policy.argos
              ? Math.min(deadline, Date.now() + 3500)
              : deadline;
          result = await translateTexts(choice, texts, source, target, providerDeadline, subject);
          provider = choice;
          break;
        } catch (error) {
          last = error instanceof TranslationFailure ? error.reason : 'UPSTREAM_UNAVAILABLE';
        }
      }
      const current = await translationPolicy(subject);
      if (result && provider && current.enabled && current[provider]) {
        const generatedAt = new Date();
        await databaseWrite(() =>
          db.$transaction(async (tx) => {
            for (const position of positions) {
              const value = translationCache.parse({
                  title: result![position.title],
                  summary: position.summary === null ? '' : result![position.summary],
                  language: target,
                  machineTranslated: true,
                  provider,
                  attribution: credits[provider!],
                  generatedAt: generatedAt.toISOString(),
                }),
                key = translationKey(position.row, target, policy),
                data = {
                  payload: value,
                  origin: translationOrigin(),
                  fetchedAt: generatedAt,
                  expiresAt: new Date(+generatedAt + ttl),
                };
              await tx.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
            }
          }),
        );
      } else
        for (const row of group)
          reasons.set(row.id, !current.enabled ? (current.reason ?? 'FEATURE_DISABLED') : last);
    }
    return reasons;
  } finally {
    activeBatches.delete(token);
  }
}
function item(
  row: TranslationRow,
  target: Target,
  policy: TranslationPolicy,
  entry: ReturnType<typeof parseEntry>,
  reason?: ProviderReason,
) {
  const original = originalText(row),
    source = sourceLanguage(row),
    same = source === target;
  let translation: Cached | null = null,
    available = true,
    failure: ProviderReason | 'UNSUPPORTED_LANGUAGE' | null = null,
    stale = false,
    updatedAt = row.fetchedAt.toISOString();
  if (!policy.enabled) {
    available = false;
    failure = policy.reason;
  } else if (!source) {
    available = false;
    failure = 'UNSUPPORTED_LANGUAGE';
  } else if (!same) {
    if (entry && policy[entry.value.provider]) {
      translation = entry.value;
      updatedAt = entry.fetchedAt.toISOString();
      stale = entry.expiresAt <= new Date();
    } else {
      available = false;
      failure = reason ?? policy.noProvider;
    }
  }
  return translationItem.parse({
    articleId: row.id,
    original,
    targetLanguage: target,
    translation: translation
      ? {
          title: translation.title,
          summary: translation.summary,
          language: translation.language,
          machineTranslated: true,
          provider: translation.provider,
          attribution: translation.attribution,
        }
      : null,
    available,
    reason: failure,
    updatedAt,
    stale,
  });
}
export async function translateArticles(value: unknown, subject?: FeatureSubject) {
  const input = translationInput.parse(value),
    policy = await translationPolicy(subject),
    rows = await db.article.findMany({
      where: {
        id: { in: input.articleIds },
        origin: translationOrigin(),
        ...visibleArticleWhere(),
      },
      include: { source: true },
    }),
    byId = new Map(rows.map((row) => [row.id, row]));
  const keys = rows.map((row) => translationKey(row, input.language, policy)),
    entries = await db.apiCache.findMany({
      where: { key: { in: keys }, origin: translationOrigin() },
    }),
    byKey = new Map(entries.map((row) => [row.key, row]));
  const missing = policy.enabled
    ? rows.filter((row) => {
        const language = sourceLanguage(row);
        if (!language || language === input.language) return false;
        const entry = parseEntry(
          byKey.get(translationKey(row, input.language, policy)),
          input.language,
        );
        return !entry || !policy[entry.value.provider] || entry.expiresAt <= new Date();
      })
    : [];
  let reasons = new Map<string, ProviderReason>();
  if (missing.length && (policy.tartunlp || policy.argos)) {
    const deadline = Math.min(
        Date.now() + 7500,
        (requestContext.getStore()?.deadlineAt ?? Infinity) - 300,
      ),
      key =
        'translation-fill:' +
        missing
          .map((row) => translationKey(row, input.language, policy))
          .sort()
          .join('|');
    try {
      reasons = await within(
        singleFlight(key, () => fill(missing, input.language, policy, deadline, subject)),
        Math.max(1, Math.min(7800, deadline - Date.now() + 200)),
      );
    } catch {
      reasons = new Map(missing.map((row) => [row.id, 'UPSTREAM_UNAVAILABLE']));
    }
    const updated = await db.apiCache.findMany({
      where: { key: { in: keys }, origin: translationOrigin() },
    });
    for (const row of updated) byKey.set(row.key, row);
  }
  const finalPolicy = await translationPolicy(subject),
    visible = await db.article.findMany({
      where: {
        id: { in: input.articleIds },
        origin: translationOrigin(),
        ...visibleArticleWhere(),
      },
      select: { id: true },
    }),
    allowed = new Set(visible.map((row) => row.id)),
    items = input.articleIds.flatMap((id) => {
      const row = byId.get(id);
      if (!row || !allowed.has(id)) return [];
      return [
        item(
          row,
          input.language,
          finalPolicy,
          finalPolicy.fingerprint === policy.fingerprint
            ? parseEntry(byKey.get(translationKey(row, input.language, policy)), input.language)
            : null,
          reasons.get(id),
        ),
      ];
    }),
    notFound = input.articleIds.filter((id) => !byId.has(id) || !allowed.has(id));
  return {
    items,
    notFound,
    notice: translationNotice,
    updatedAt:
      items
        .map((row) => row.updatedAt)
        .sort()
        .at(-1) ?? new Date().toISOString(),
    stale: items.some((row) => row.stale),
  };
}
export async function translateArticle(id: string, language: Target, subject?: FeatureSubject) {
  const result = await translateArticles({ articleIds: [id], language }, subject);
  if (!result.items[0])
    throw new AppError(404, 'TRANSLATION_ARTICLE_NOT_FOUND', 'Article not found.');
  return { ...result.items[0], notice: result.notice };
}
