import { createHash } from 'node:crypto';
import Parser from 'rss-parser';
import sanitize from 'sanitize-html';
import { decodeHTML } from 'entities';
import { z } from 'zod';
import { Prisma, type NewsSource } from '@prisma/client';
import { db } from '../db/client.js';
import { fetchText } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { cached } from './cache.js';
import { logger } from '../logger.js';
import { normalizeArticleUrl, normalizeTitle, titleSimilarity } from '../lib/news-normalization.js';
import {
  classifyEditorial,
  canonicalCategory,
  NEWS_CATEGORIES,
  type EditorialInput,
} from '../lib/news-categories.js';
import {
  loadClassifierContext,
  recheckClassifierContext,
  classifierCountries,
  categoryWithClassifier,
  geographyWithClassifier,
  persistClassifierTrace,
} from './classifiers/context.js';
import {
  rankArticles,
  rankingFingerprint,
  matchesSuppression,
  type RankArticle,
} from './news-ranking.js';
import { config } from '../config.js';
import { GEOTAG_VERSION, geotagArticle, countryTagsSchema, locationSchema } from './geotagging.js';
import { databaseWrite as persistFeed } from '../db/write.js';
import { getPreferences } from './preferences.js';
import type { PreferencesDocument } from '../api/preferences-types.js';
import { publicationDate, mergePublication, SOURCE_TIMEZONES } from '../lib/publication-date.js';
import { activeCurations, visibleArticleWhere } from './admin/curation.js';
import { assertFeatureRule, assertUserFeature } from './flags/index.js';
import { recordQuality } from './quality/observe.js';
import { featureEnabled, assertFeature } from './flags/index.js';
import { newsRankingRevision, invalidateNewsRankings } from './news-ranking-revision.js';

export const textOnly = (html: string) =>
  decodeHTML(sanitize(decodeHTML(html), { allowedTags: [], allowedAttributes: {} }))
    .replace(/\s+/g, ' ')
    .trim();
export function safeUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}
export function canonicalUrl(value: string) {
  return normalizeArticleUrl(value);
}
export type NewsCandidate = {
  guid: string;
  url: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  topic: string | null;
  publishedAt: Date;
  publishedAtEstimated?: boolean;
  category?: string;
};
export function deduplicateArticles(items: readonly NewsCandidate[]) {
  const guids = new Set<string>(),
    urls = new Set<string>();
  return items
    .filter((item) => {
      const url = canonicalUrl(item.url);
      if (guids.has(item.guid) || urls.has(url)) return false;
      guids.add(item.guid);
      urls.add(url);
      return true;
    })
    .filter(
      (item, index, all) =>
        !all
          .slice(0, index)
          .some(
            (previous) =>
              normalizeTitle(previous.title) === normalizeTitle(item.title) ||
              (Math.abs(previous.publishedAt.getTime() - item.publishedAt.getTime()) <=
                48 * 3600_000 &&
                titleSimilarity(previous.title, item.title) > 0.85),
          ),
    );
}
export function classifyTopic(value: string): string | null {
  const rules: [string, RegExp][] = [
    ['sports', /sport|jalgpall|korvpall|football|olümp|olympic/i],
    ['business', /majandus|äri|börs|rahandus|business|econom|stock market/i],
    ['technology', /tehnoloog|technology|cyber|küber|tarkvara/i],
    ['science', /teadus|science|kosmos|space research/i],
    ['health', /tervis|health|meditsiin|haigla/i],
    ['culture', /kultuur|culture|muusika|music|teater/i],
    ['world', /välismaa|maailm|world|ukrain|venemaa|russia|international/i],
    ['estonia', /eesti|estonia|tallinn|tartu|riigikogu/i],
  ];
  return rules.find(([, rule]) => rule.test(value))?.[0] ?? null;
}
type FeedItem = Parser.Item & {
  rawPubDate?: string;
  rawPublished?: string;
  rawUpdated?: string;
  rawDcDate?: string;
  'media:content'?: { $?: { url?: string } };
  'media:thumbnail'?: { $?: { url?: string } };
};
const parser = new Parser<Record<string, never>, FeedItem>({
  customFields: {
    item: [
      'media:content',
      'media:thumbnail',
      ['pubDate', 'rawPubDate'],
      ['published', 'rawPublished'],
      ['updated', 'rawUpdated'],
      ['dc:date', 'rawDcDate'],
    ],
  },
});
export async function parseFeedObserved(
  xml: string,
  sourceId: string,
  options: { timeZone?: string; firstSeenAt?: Date; sourceCategory?: string } = {},
) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('RSS document declarations are not allowed');
  const feed = await parser.parseString(xml);
  const candidates: NewsCandidate[] = [];
  const editorialInputs = new WeakMap<NewsCandidate, EditorialInput>();
  for (const item of feed.items.slice(0, 200)) {
    const url = safeUrl(item.link),
      title = textOnly(item.title ?? '').slice(0, 500);
    const publication = publicationDate(
      [
        item.rawPubDate,
        item.rawPublished,
        item.rawDcDate,
        item.rawUpdated,
        item.pubDate,
        item.isoDate,
      ],
      options.timeZone ?? SOURCE_TIMEZONES[sourceId] ?? 'UTC',
      options.firstSeenAt ?? new Date(),
    );
    if (!url || !title) continue;
    const canonical = canonicalUrl(url);
    const rawGuid = item.guid ?? canonical;
    const categories = (item.categories ?? []).flatMap((category) => {
      if (typeof category === 'string') return [category];
      const parsed = z.object({ _: z.string() }).safeParse(category);
      return parsed.success ? [parsed.data._] : [];
    });
    const editorial: EditorialInput = {
      title,
      summary: textOnly(item.content ?? item.summary ?? item.contentSnippet ?? ''),
      url: canonical,
      feedCategories: categories,
      sourceCategory: options.sourceCategory,
    };
    const candidate: NewsCandidate = {
      guid: `${sourceId}:${createHash('sha256').update(rawGuid).digest('hex')}`,
      url: canonical,
      title,
      summary: textOnly(item.content ?? item.summary ?? item.contentSnippet ?? '').slice(0, 1500),
      imageUrl: safeUrl(
        item['media:content']?.$?.url ??
          item['media:thumbnail']?.$?.url ??
          (item.enclosure?.type?.startsWith('image/') ? item.enclosure.url : undefined),
      ),
      topic: classifyTopic([...categories, title].join(' ')),
      category: classifyEditorial(editorial).category,
      ...publication,
    };
    candidates.push(candidate);
    editorialInputs.set(candidate, editorial);
  }
  const items = deduplicateArticles(candidates);
  return {
    items,
    editorialInputs,
    inputCount: Math.min(200, feed.items.length),
    invalidCount: Math.min(200, feed.items.length) - candidates.length,
    duplicateCount: candidates.length - items.length,
  };
}
export async function parseFeed(
  xml: string,
  sourceId: string,
  options: Parameters<typeof parseFeedObserved>[2] = {},
): Promise<NewsCandidate[]> {
  return (await parseFeedObserved(xml, sourceId, options)).items;
}
export async function ingestFeed(source: NewsSource) {
  if (source.official) await assertFeature('integration.official-feeds', {});
  return cached(
    `rss:${source.id}`,
    10 * 60_000,
    z.object({ count: z.number() }).parse,
    async () => {
      const attempt = await persistFeed(() =>
        db.feedFetch.create({ data: { sourceId: source.id } }),
      );
      let upstreamNewestAt: Date | null = null,
        createdCount = 0;
      let phase: 'fetch' | 'parse' | 'ingest' = 'fetch';
      let observed: Awaited<ReturnType<typeof parseFeedObserved>> | undefined;
      try {
        const xml = await fetchText(source.feedUrl);
        phase = 'parse';
        observed = await parseFeedObserved(xml, source.id, {
          timeZone: source.timeZone,
          firstSeenAt: attempt.startedAt,
          sourceCategory: source.category,
        });
        const candidates = observed.items;
        if (!candidates.length) throw new Error(`Feed ${source.id} has no valid articles`);
        phase = 'ingest';
        const classifiers = await loadClassifierContext(),
          countries = await classifierCountries(classifiers);
        const prepared = new Map(
          await Promise.all(
            candidates.map(async (item) => {
              const geo = await geotagArticle(item.title, item.summary);
              return [
                item.guid,
                {
                  baselineGeo: geo,
                  geography: geographyWithClassifier(
                    geo,
                    item.title,
                    item.summary,
                    source.language,
                    classifiers.location,
                    countries,
                  ),
                  category: categoryWithClassifier(
                    observed!.editorialInputs.get(item) ?? {
                      title: item.title,
                      summary: item.summary,
                      url: item.url,
                      sourceCategory: source.category,
                    },
                    source.language,
                    classifiers.category,
                  ),
                },
              ] as const;
            }),
          ),
        );
        const explicitDates = candidates
          .filter((item) => !item.publishedAtEstimated)
          .map((item) => +item.publishedAt);
        upstreamNewestAt = explicitDates.length ? new Date(Math.max(...explicitDates)) : null;
        await persistFeed(() =>
          db.$transaction(
            async (tx) => {
              const active = await recheckClassifierContext(tx, classifiers);
              for (const item of candidates) {
                const calculated = prepared.get(item.guid)!,
                  categoryModelId =
                    calculated.category.modelId === active.category?.id
                      ? calculated.category.modelId
                      : null,
                  locationModelId =
                    calculated.geography.modelId === active.location?.id
                      ? calculated.geography.modelId
                      : null,
                  geo = locationModelId ? calculated.geography.geo : calculated.baselineGeo,
                  classification = {
                    categoryModelId,
                    locationModelId,
                    baselineCategory: calculated.category.baseline,
                    baselineCountry: calculated.baselineGeo.primaryCountry,
                  },
                  geotag = {
                    countries: geo.countries,
                    primaryCountry: geo.primaryCountry,
                    mentionedCountries: geo.mentionedCountries,
                    location: geo.location ?? Prisma.DbNull,
                    geoVersion: GEOTAG_VERSION,
                  },
                  category = categoryModelId
                    ? calculated.category.category
                    : calculated.category.baseline;
                const existing = await tx.article.findFirst({
                  where: {
                    OR: [
                      { guid: item.guid },
                      { normalizedUrl: canonicalUrl(item.url) },
                      { sourceId: source.id, normalizedTitle: normalizeTitle(item.title) },
                    ],
                  },
                });
                if (existing) {
                  if (existing.sourceId === source.id) {
                    const { guid: _guid, url: _url, publishedAt, ...content } = item;
                    await tx.article.update({
                      where: { id: existing.id },
                      data: {
                        ...content,
                        ...geotag,
                        ...mergePublication(existing, {
                          publishedAt,
                          publishedAtEstimated: item.publishedAtEstimated ?? false,
                        }),
                        reEmittedAt:
                          !item.publishedAtEstimated &&
                          !existing.publishedAtEstimated &&
                          publishedAt.getTime() > existing.publishedAt.getTime() + 5 * 60_000
                            ? new Date()
                            : existing.reEmittedAt,
                        fetchedAt: new Date(),
                        normalizedTitle: normalizeTitle(item.title),
                        region: source.region,
                        category,
                      },
                    });
                    await persistClassifierTrace(tx, existing.id, classification);
                  }
                } else {
                  const recent = await tx.article.findMany({
                    where: {
                      sourceId: source.id,
                      publishedAt: {
                        gte: new Date(item.publishedAt.getTime() - 48 * 3600_000),
                        lte: new Date(item.publishedAt.getTime() + 48 * 3600_000),
                      },
                    },
                    select: { title: true },
                  });
                  if (recent.some((article) => titleSimilarity(article.title, item.title) > 0.85))
                    continue;
                  const created = await tx.article.create({
                    data: {
                      ...item,
                      ...geotag,
                      sourceId: source.id,
                      normalizedUrl: canonicalUrl(item.url),
                      normalizedTitle: normalizeTitle(item.title),
                      region: source.region,
                      category,
                    },
                  });
                  await persistClassifierTrace(tx, created.id, classification);
                  createdCount++;
                }
              }
              if (createdCount) await invalidateNewsRankings(tx);
            },
            { timeout: 30000, maxWait: 30000 },
          ),
        );
        await persistFeed(() =>
          db.feedFetch.update({
            where: { id: attempt.id },
            data: { status: 'success', finishedAt: new Date(), upstreamNewestAt, createdCount },
          }),
        );
        await recordQuality({
          id: 'feed:' + attempt.id,
          sourceId: source.id,
          itemCount: createdCount,
          success: true,
          newestItemAt: upstreamNewestAt,
          inputCount: observed.inputCount,
          invalidCount: observed.invalidCount,
          duplicateCount: observed.duplicateCount,
          parseError: observed.invalidCount > 0,
        });
        return { count: candidates.length };
      } catch (error) {
        await recordQuality({
          id: 'feed:' + attempt.id,
          sourceId: source.id,
          itemCount: 0,
          success: false,
          newestItemAt: upstreamNewestAt,
          ...(observed
            ? {
                inputCount: observed.inputCount,
                invalidCount: observed.invalidCount,
                duplicateCount: observed.duplicateCount,
              }
            : {}),
          parseError: phase === 'parse' ? true : null,
          errorCode:
            phase === 'parse'
              ? 'INVALID_RESPONSE'
              : phase === 'fetch'
                ? 'UPSTREAM_UNAVAILABLE'
                : 'INGESTION_FAILED',
        });
        await persistFeed(() =>
          db.feedFetch.update({
            where: { id: attempt.id },
            data: {
              status: 'failed',
              finishedAt: new Date(),
              upstreamNewestAt,
              error:
                error instanceof AppError
                  ? error.code
                  : error instanceof Error
                    ? error.message.slice(0, 240)
                    : 'RSS_FETCH_FAILED',
            },
          }),
        );
        throw error;
      }
    },
    { strictOrigin: source.official },
  );
}
export async function refreshNews(sourceIds?: string[], force = false) {
  await assertFeatureRule('data.news', {});
  let sources = await db.newsSource.findMany({
    where: { active: true, ...(sourceIds ? { id: { in: sourceIds } } : {}) },
  });
  if (
    sources.some((source) => source.official) &&
    !(await featureEnabled('integration.official-feeds', {}))
  )
    sources = sources.filter((source) => !source.official);
  if (force)
    await persistFeed(() =>
      db.apiCache.updateMany({
        where: { key: { in: sources.map((source) => `rss:${source.id}`) } },
        data: { expiresAt: new Date(0) },
      }),
    );
  const results = await Promise.allSettled(sources.map(ingestFeed));
  results.forEach((result, index) => {
    if (result.status === 'rejected')
      logger.warn(
        { source: sources[index]?.id, err: result.reason as unknown },
        'News feed unavailable',
      );
  });
  return results;
}
const cursorSchema = z
  .object({ publishedAt: z.iso.datetime(), id: z.string().min(1).max(100) })
  .strict();
export function decodeCursor(cursor: string) {
  try {
    if (!/^[\w-]+$/.test(cursor)) throw new Error();
    return cursorSchema.parse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as unknown,
    );
  } catch {
    throw new AppError(400, 'INVALID_CURSOR', 'Invalid news cursor.');
  }
}
const articleInclude = {
  source: true,
  saved: { select: { userId: true }, where: { userId: '' } },
} satisfies Prisma.ArticleInclude;
type ArticleRow = Prisma.ArticleGetPayload<{ include: typeof articleInclude }>;
export function serializeArticle(row: ArticleRow) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    url: row.url,
    source: row.sourceId,
    sourceName: row.source.name,
    ...(row.source.official ? { official: true as const } : {}),
    topic: row.topic,
    publishedAt: row.publishedAt.toISOString(),
    publishedAtEstimated: row.publishedAtEstimated,
    imageUrl: row.imageUrl,
    saved: row.saved.length > 0,
    region: row.region,
    category: canonicalCategory(row.category),
    storyId: row.storyId,
    countries: countryTagsSchema.parse(row.countries),
    primaryCountry: row.primaryCountry ?? countryTagsSchema.parse(row.countries)[0]?.iso2 ?? null,
    mentionedCountries: row.primaryCountry
      ? countryTagsSchema.parse(row.mentionedCountries)
      : countryTagsSchema.parse(row.countries).slice(1),
    location: row.location === null ? null : locationSchema.parse(row.location),
  };
}
async function newsFreshness(sourceIds: readonly string[]) {
  const rows = await db.apiCache.findMany({
    where: {
      key: { in: sourceIds.map((id) => 'rss:' + id) },
      ...(config.NODE_ENV !== 'test' ? { origin: 'real' } : {}),
    },
    select: { fetchedAt: true, expiresAt: true },
  });
  return {
    updatedAt: rows.map((r) => r.fetchedAt.toISOString()).sort()[0] ?? null,
    stale: rows.length < sourceIds.length || rows.some((r) => +r.expiresAt < Date.now()),
  };
}
const materializedQuery = z
  .object({
    source: z.string().optional(),
    topic: z.string().optional(),
    region: z.enum(['ee', 'world']).optional(),
    category: z.string().optional(),
  })
  .strict();
export async function precomputeNewsRankings() {
  const [sources, previous] = await Promise.all([
    db.newsSource.findMany({ where: { active: true }, select: { id: true } }),
    db.newsRanking.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 86400000) } },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: { userId: true, request: true },
    }),
  ]);
  const combinations: { query: z.infer<typeof materializedQuery>; userId?: string }[] = [
    { query: {} },
    { query: { region: 'ee' } },
    { query: { region: 'world' } },
    ...NEWS_CATEGORIES.map((category) => ({ query: { category } })),
    ...sources.map((s) => ({ query: { source: s.id } })),
  ];
  for (const row of previous) {
    const parsed = materializedQuery.safeParse(row.request);
    if (
      parsed.success &&
      (!row.userId ||
        (await db.user.findUnique({ where: { id: row.userId }, select: { id: true } })))
    )
      combinations.push({ query: parsed.data, ...(row.userId ? { userId: row.userId } : {}) });
  }
  const seen = new Set<string>();
  let count = 0,
    unavailable = 0;
  for (const input of combinations) {
    const key = JSON.stringify([input.query, input.userId ?? null]);
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      await getNews({ ...input.query, sort: 'top', limit: 20 }, input.userId);
      count++;
    } catch (error) {
      if (
        error instanceof AppError &&
        ['UPSTREAM_UNAVAILABLE', 'INVALID_SOURCE'].includes(error.code)
      ) {
        unavailable++;
        logger.warn(
          { userId: input.userId, query: input.query, code: error.code },
          'News ranking unavailable',
        );
      } else throw error;
    }
  }
  return { combinations: count, unavailable };
}
export async function getNews(
  query: {
    source?: string;
    topic?: string;
    cursor?: string;
    limit: number;
    region?: string;
    category?: string;
    sort?: 'top' | 'latest';
  },
  userId?: string,
  options: {
    cacheOnly?: boolean;
    candidateLimit?: number;
    preferences?: PreferencesDocument;
    boost?: (article: RankArticle) => number;
  } = {},
) {
  const sort = query.sort ?? 'top';
  await assertUserFeature('data.news', userId);
  const curations = await activeCurations();
  if (query.category) query = { ...query, category: canonicalCategory(query.category) };
  const cursor = sort === 'latest' && query.cursor ? decodeCursor(query.cursor) : null;
  const preferences = options.preferences ?? (userId ? await getPreferences(userId) : null);
  const filters = userId
    ? await db.newsFilter.findMany({ where: { userId }, select: { kind: true, value: true } })
    : [];
  if (preferences)
    filters.push(
      ...preferences.news.mutedSources.map((value) => ({ kind: 'source', value })),
      ...preferences.news.mutedCategories.map((value) => ({ kind: 'category', value })),
      ...preferences.news.mutedKeywords.map((value) => ({ kind: 'keyword', value })),
    );
  if (
    query.source &&
    !(await db.newsSource.findFirst({ where: { id: query.source, active: true } }))
  )
    throw new AppError(400, 'INVALID_SOURCE', 'Unknown or inactive source.');
  const selected = await db.newsSource.findMany({
    where: {
      active: true,
      ...(preferences
        ? { id: { in: preferences.news.sources }, language: { in: preferences.news.languages } }
        : query.source
          ? {}
          : { language: { in: ['et', 'en'] } }),
      ...(query.source ? { id: query.source } : {}),
      ...(query.region
        ? { region: query.region }
        : preferences?.news.regionBalance === 0
          ? { region: 'ee' }
          : preferences?.news.regionBalance === 100
            ? { region: 'world' }
            : {}),
    },
    select: { id: true },
  });
  if (!selected.length)
    return { items: [], nextCursor: null, updatedAt: new Date().toISOString(), stale: false };
  const freshness = await newsFreshness(selected.map((source) => source.id));
  if (!freshness.updatedAt && config.NODE_ENV !== 'test') {
    const cached = await db.article.findFirst({
      where: { origin: 'real', sourceId: { in: selected.map((source) => source.id) } },
      orderBy: { fetchedAt: 'desc' },
      select: { fetchedAt: true },
    });
    if (!cached)
      throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'News could not be loaded right now.');
    freshness.updatedAt = cached.fetchedAt.toISOString();
  }
  const where: Prisma.ArticleWhereInput = {
    source: { active: true },
    AND: [
      visibleArticleWhere(),
      { sourceId: { in: selected.map((s) => s.id) } },
      ...(preferences?.news.categories.length
        ? [
            {
              OR: [
                { category: { in: preferences.news.categories } },
                { topic: { in: preferences.news.categories } },
              ],
            },
          ]
        : []),
    ],
    ...(query.source ? { sourceId: query.source } : {}),
    ...(query.topic ? { topic: query.topic } : {}),
    ...(query.region ? { region: query.region } : {}),
    ...(query.category
      ? { category: { in: query.category === 'muu' ? ['muu', 'world'] : [query.category] } }
      : {}),
    NOT: filters.flatMap<Prisma.ArticleWhereInput>((filter) =>
      filter.kind === 'source'
        ? [{ sourceId: filter.value }]
        : filter.kind === 'category'
          ? [{ category: filter.value }]
          : [],
    ),
    ...(cursor
      ? {
          OR: [
            { publishedAt: { lt: new Date(cursor.publishedAt) } },
            { publishedAt: new Date(cursor.publishedAt), id: { lt: cursor.id } },
          ],
        }
      : {}),
  };
  if (sort === 'top') {
    const revision = await newsRankingRevision();
    const fingerprint = rankingFingerprint(
      {
        revision,
        source: query.source ?? null,
        topic: query.topic ?? null,
        region: query.region ?? null,
        category: query.category ?? null,
        preferences: preferences?.news ?? null,
        sourceIds: selected.map((source) => source.id).sort(),
        curations: curations.map((row) => [row.storyId, row.mode, row.priority, +row.updatedAt]),
      },
      userId,
      filters,
    );
    const storedSchema = z.object({ ids: z.array(z.string()) });
    let snapshot: Awaited<ReturnType<typeof db.newsRanking.findUnique>> = null;
    let offset = 0;
    if (query.cursor) {
      let decoded: { snapshotId: string; offset: number };
      try {
        decoded = z
          .object({
            kind: z.literal('top'),
            snapshotId: z.string().min(1),
            offset: z.number().int().min(0).max(5000),
          })
          .strict()
          .parse(JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8')) as unknown);
      } catch {
        throw new AppError(400, 'INVALID_CURSOR', 'Invalid ranked news cursor.');
      }
      snapshot = await db.newsRanking.findUnique({ where: { id: decoded.snapshotId } });
      offset = decoded.offset;
      if (
        !snapshot ||
        snapshot.userId !== (userId ?? null) ||
        snapshot.fingerprint !== fingerprint ||
        snapshot.expiresAt.getTime() < Date.now()
      )
        throw new AppError(
          400,
          'CURSOR_EXPIRED',
          'News cursor expired or its filters changed; refresh the first page.',
        );
    } else if (!options.cacheOnly)
      snapshot = await db.newsRanking.findFirst({
        where: { fingerprint, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
      });
    if (!snapshot) {
      const candidates = await db.article.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: options.cacheOnly
          ? Math.min(2000, Math.max(query.limit, options.candidateLimit ?? 2000))
          : 2000,
        include: {
          source: true,
          saved: { where: { userId: userId ?? '' }, select: { userId: true } },
        },
      });
      const ranked = rankArticles(candidates, filters, {
        explicitTopic: Boolean(query.category || query.topic),
        regionBalance: preferences?.news.regionBalance,
        boost: options.boost,
        priority: (article) =>
          curations.find((row) => row.mode === 'pin' && row.storyId === article.storyId)
            ?.priority ?? -1,
        ...(options.cacheOnly ? { limit: query.limit } : {}),
      });
      if (options.cacheOnly)
        return {
          items: ranked.slice(0, query.limit).map(serializeArticle),
          nextCursor: null,
          updatedAt: candidates[0]?.fetchedAt.toISOString() ?? new Date().toISOString(),
          stale: freshness.stale,
        };
      if (
        !options.cacheOnly &&
        !candidates.length &&
        freshness.stale &&
        !(await db.article.count({ where: { sourceId: { in: selected.map((s) => s.id) } } }))
      )
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'News providers are unavailable.');
      snapshot = await persistFeed(() =>
        db.newsRanking.create({
          data: {
            userId: userId ?? null,
            fingerprint,
            payload: { ids: ranked.map((article) => article.id) },
            request: {
              ...(query.source ? { source: query.source } : {}),
              ...(query.topic ? { topic: query.topic } : {}),
              ...(query.region ? { region: query.region } : {}),
              ...(query.category ? { category: query.category } : {}),
            },
            expiresAt: new Date(Date.now() + 30 * 60_000),
          },
        }),
      );
    }
    const ids = storedSchema.parse(snapshot.payload).ids;
    const pageIds = ids.slice(offset, offset + query.limit),
      rows = await db.article.findMany({
        where: { ...where, id: { in: pageIds } },
        include: {
          source: true,
          saved: { where: { userId: userId ?? '' }, select: { userId: true } },
        },
      }),
      byId = new Map(rows.map((row) => [row.id, row]));
    return {
      items: pageIds.flatMap((id) => (byId.has(id) ? [serializeArticle(byId.get(id)!)] : [])),
      nextCursor:
        offset + query.limit < ids.length
          ? Buffer.from(
              JSON.stringify({
                kind: 'top',
                snapshotId: snapshot.id,
                offset: offset + query.limit,
              }),
            ).toString('base64url')
          : null,
      updatedAt: freshness.updatedAt ?? snapshot.createdAt.toISOString(),
      stale: freshness.stale,
    };
  }
  const rows = await db.article.findMany({
    where,
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    take: filters.some((filter) => filter.kind === 'keyword') ? 2000 : query.limit + 1,
    include: { source: true, saved: { where: { userId: userId ?? '' }, select: { userId: true } } },
  });
  if (
    !options.cacheOnly &&
    freshness.stale &&
    !rows.length &&
    !(await db.article.count({ where: { sourceId: { in: selected.map((s) => s.id) } } }))
  )
    throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'News providers are unavailable.');
  const visible = rows.filter((row) => !matchesSuppression(row, filters));
  const last =
    visible.length > query.limit
      ? visible[query.limit - 1]
      : rows.length === 2000 && filters.some((filter) => filter.kind === 'keyword')
        ? rows.at(-1)
        : undefined;
  return {
    items: visible.slice(0, query.limit).map(serializeArticle),
    nextCursor: last
      ? Buffer.from(
          JSON.stringify({ publishedAt: last.publishedAt.toISOString(), id: last.id }),
        ).toString('base64url')
      : null,
    updatedAt: freshness.updatedAt ?? rows[0]?.fetchedAt.toISOString() ?? new Date().toISOString(),
    stale: freshness.stale,
  };
}
