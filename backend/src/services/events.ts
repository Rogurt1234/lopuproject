import { databaseWrite } from '../db/write.js';
import type { WorldEvent } from '@prisma/client';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { serializeArticle } from './news.js';
import { outletId } from './news-ranking.js';
import { countryTagsSchema, locationSchema } from '../api/article.js';
import { eventSchema, briefingStepSchema } from '../api/v3-schemas.js';
import { publishStream } from './stream.js';
import { singleFlight } from './cache.js';
import { timeRange } from './maps/geo.js';
import { classifyEditorial, canonicalCategory } from '../lib/news-categories.js';
import { localizedPlace, type PlaceLanguage } from './place-names.js';
import { getPreferences } from './preferences.js';
import { visibleEventWhere } from './admin/curation.js';
import { acquireStoryProjectionLease } from './story-projection-lease.js';
import { releaseJobLease } from './job-leases.js';
import {
  beginProjection,
  completeProjection,
  projectionFreshness,
  projectionStoryOrigin,
} from './story-projection-state.js';
import { dataOrigin } from '../lib/data.js';
export function eventCategory(text: string, fallback: string) {
  return classifyEditorial({ title: text, sourceCategory: fallback }).category;
}
export function importanceScore(input: {
  outlets: number;
  newOutlets2h: number;
  outletCountries: number;
  category: string;
}) {
  const weights: Record<string, number> = {
    conflict: 25,
    disaster: 25,
    accident: 25,
    climate: 12,
    crime: 8,
    health: 9,
    elections: 22,
    politics: 14,
    economy: 10,
    world: 10,
    science: 7,
    tech: 7,
    culture: 4,
    sport: 4,
    lifestyle: 0,
  };
  return Math.max(
    0,
    Math.min(
      100,
      Math.round(
        Math.min(45, Math.log2(Math.max(0, input.outlets) + 1) * 16) +
          Math.min(20, Math.max(0, input.newOutlets2h) * 4) +
          Math.min(15, Math.max(0, input.outletCountries) * 4) +
          (weights[input.category] ?? 5),
      ),
    ),
  );
}
export function isBreakingEvent(
  importance: number,
  newOutlets60m: number,
  firstArticleAt: Date | number,
  now = Date.now(),
) {
  const age = now - +firstArticleAt;
  return (
    importance >= Math.max(80, config.EVENT_BREAKING_THRESHOLD) &&
    newOutlets60m >= Math.max(3, config.EVENT_BREAKING_MIN_OUTLETS) &&
    age >= 0 &&
    age < 3 * 3600000
  );
}
export function breakingWinners(
  rows: readonly { id: string; importance: number; growth: number; startedAt: Date }[],
  now = Date.now(),
) {
  return new Set(
    rows
      .filter((r) => isBreakingEvent(r.importance, r.growth, r.startedAt, now))
      .sort(
        (a, b) =>
          b.importance - a.importance ||
          b.growth - a.growth ||
          +b.startedAt - +a.startedAt ||
          a.id.localeCompare(b.id),
      )
      .slice(0, 2)
      .map((r) => r.id),
  );
}
export async function eventById(id: string, userId?: string, language: PlaceLanguage = 'en') {
  await (await import('./flags/index.js')).assertUserFeature('data.news', userId);
  const alias = await db.storyMerge.findUnique({ where: { id } });
  const event = await db.worldEvent.findFirst({
    where: { id: alias?.canonicalId ?? id, ...visibleEventWhere(), story: projectionStoryOrigin() },
  });
  if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  return storedEvent(
    event,
    await eventArticles(z.array(z.string()).parse(event.articleIds), userId),
    language,
  );
}
async function eventArticles(ids: string[], userId?: string) {
  if (!ids.length) return [];
  return db.article.findMany({
    where: { ...dataOrigin(), id: { in: ids } },
    include: {
      source: true,
      saved: { where: { userId: userId ?? '' }, select: { userId: true } },
    },
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
  });
}
async function storedEvent(
  event: WorldEvent,
  articles: Awaited<ReturnType<typeof eventArticles>>,
  language: PlaceLanguage,
) {
  return eventSchema.parse({
    id: event.id,
    title: event.title,
    category: canonicalCategory(event.category),
    importance: event.importance,
    isBreaking:
      event.isBreaking &&
      +event.startedAt <= Date.now() &&
      Date.now() - +event.startedAt < 3 * 3600000,
    location: await localizedPlace(locationSchema.parse(event.location), language),
    countries: event.countries,
    startedAt: event.startedAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    outletCount: event.outletCount,
    articles: await Promise.all(
      articles.map(async (row) => {
        const article = serializeArticle(row);
        return {
          ...article,
          location: article.location ? await localizedPlace(article.location, language) : null,
        };
      }),
    ),
  });
}
export async function synchronizeEvents(options: { emit?: boolean; backfill?: boolean } = {}) {
  await (await import('./flags/index.js')).assertFeatureRule('data.news', {});
  return singleFlight('events:synchronize', async () => {
    const lease = await acquireStoryProjectionLease();
    if (!lease)
      throw new AppError(503, 'STORY_PROJECTION_BUSY', 'Story updates are busy; retry shortly.');
    try {
      const now = Date.now(),
        cutoff = new Date(now - 48 * 3600_000),
        attempt = await beginProjection('events', new Date(now));
      const stories = await db.story.findMany({
        where: {
          AND: [projectionStoryOrigin()],
          articles: {
            some: { ...dataOrigin(), publishedAt: { gte: cutoff }, source: { active: true } },
          },
        },
        include: {
          articles: {
            where: { ...dataOrigin(), source: { active: true }, publishedAt: { gte: cutoff } },
            include: { source: true },
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
          },
        },
      });
      const valid: string[] = [];
      const pending: {
        values: Parameters<typeof db.worldEvent.upsert>[0]['create'];
        previous: Awaited<ReturnType<typeof db.worldEvent.findUnique>>;
        growth: number;
      }[] = [];
      for (const story of stories) {
        const outlets = new Map<string, { firstSeenAt: Date; countryIso2: string | null }>();
        const countryScores = new Map<string, number>();
        for (const article of story.articles) {
          const outlet = outletId(article.sourceId),
            seen = options.backfill
              ? new Date(Math.min(article.firstSeenAt.getTime(), article.publishedAt.getTime()))
              : article.firstSeenAt,
            old = outlets.get(outlet);
          if (!old || seen < old.firstSeenAt)
            outlets.set(outlet, { firstSeenAt: seen, countryIso2: article.source.countryIso2 });
          for (const tag of countryTagsSchema.parse(article.countries))
            countryScores.set(
              tag.iso2,
              (countryScores.get(tag.iso2) ?? 0) +
                tag.confidence *
                  (tag.iso2 ===
                  (article.primaryCountry ?? countryTagsSchema.parse(article.countries)[0]?.iso2)
                    ? 3
                    : 1),
            );
        }
        const primary = [...countryScores].sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
        )[0]?.[0];
        const lead =
          story.articles.find(
            (article) =>
              article.location !== null &&
              countryTagsSchema.parse(article.countries)[0]?.iso2 === primary,
          ) ?? story.articles.find((article) => article.location !== null);
        if (outlets.size < 2 || !lead) continue;
        valid.push(story.id);
        for (const [outlet, observation] of outlets) {
          await databaseWrite(() =>
            db.eventOutlet.upsert({
              where: { storyId_outletId: { storyId: story.id, outletId: outlet } },
              create: { storyId: story.id, outletId: outlet, ...observation },
              update: {},
            }),
          );
        }
        const observations = (
          await db.eventOutlet.findMany({ where: { storyId: story.id } })
        ).filter((row) => outlets.has(row.outletId));
        const category = canonicalCategory(lead.category),
          importance = importanceScore({
            outlets: outlets.size,
            newOutlets2h: observations.filter(
              (row) => row.firstSeenAt.getTime() >= now - 2 * 3600_000,
            ).length,
            outletCountries: new Set(
              observations.flatMap((row) => (row.countryIso2 ? [row.countryIso2] : [])),
            ).size,
            category,
          });
        const previous = await db.worldEvent.findUnique({ where: { id: story.id } }),
          growth = observations.filter(
            (row) => +row.firstSeenAt >= now - 3600000 && +row.firstSeenAt <= now,
          ).length;
        const largest = Math.max(...countryScores.values());
        const countries = [...countryScores]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([iso2, total]) => ({
            iso2,
            confidence: Math.min(0.99, Math.round((0.5 + (0.49 * total) / largest) * 100) / 100),
          }));
        const values = {
          id: story.id,
          storyId: story.id,
          title: lead.title,
          category,
          importance,
          isBreaking: false,
          location: locationSchema.parse(lead.location),
          countries,
          articleIds: story.articles.map((row) => row.id),
          outletCount: outlets.size,
          startedAt: new Date(
            Math.min(
              previous ? +previous.startedAt : Infinity,
              ...story.articles.map((row) => row.publishedAt.getTime()),
            ),
          ),
          signature: '',
        };
        pending.push({ values, previous, growth });
      }
      const winners = breakingWinners(
          pending.map((r) => ({
            id: r.values.id,
            importance: r.values.importance,
            growth: r.growth,
            startedAt: new Date(r.values.startedAt),
          })),
          now,
        ),
        changed: typeof pending = [];
      await databaseWrite(() =>
        db.$transaction(
          async (tx) => {
            for (const row of pending) {
              const values = { ...row.values, isBreaking: winners.has(row.values.id) };
              values.signature = createHash('sha256')
                .update(JSON.stringify({ ...values, signature: undefined }))
                .digest('hex');
              if (row.previous?.signature === values.signature) continue;
              await tx.worldEvent.upsert({
                where: { id: values.id },
                create: values,
                update: { ...values, updatedAt: new Date() },
              });
              changed.push({ ...row, values });
            }
            await tx.worldEvent.updateMany({
              where: { isBreaking: true, id: { notIn: [...winners] } },
              data: { isBreaking: false },
            });
            await tx.worldEvent.deleteMany({
              where: { startedAt: { gte: cutoff }, storyId: { notIn: valid } },
            });
          },
          { timeout: 60000, maxWait: 30000 },
        ),
      );
      if (options.emit)
        for (const row of changed) {
          const dto = await eventById(row.values.id);
          await publishStream(
            dto.isBreaking && !row.previous?.isBreaking ? 'event.breaking' : 'event.updated',
            { event: dto, updatedAt: dto.updatedAt, stale: false },
          );
        }
      await completeProjection('events', attempt);
      return valid.length;
    } finally {
      await releaseJobLease(lease);
    }
  });
}
export async function getEvents(
  input: {
    since?: string;
    minImportance?: number;
    limit?: number;
    from?: string;
    to?: string;
    language?: PlaceLanguage;
  },
  userId?: string,
) {
  await (await import('./flags/index.js')).assertUserFeature('data.news', userId);
  const range = input.from || input.to ? timeRange(input) : null;
  const rows = await db.worldEvent.findMany({
    where: {
      ...visibleEventWhere(),
      story: projectionStoryOrigin(),
      ...(input.since || !range
        ? { updatedAt: { gte: new Date(input.since ?? Date.now() - 86400_000) } }
        : {}),
      ...(range ? { startedAt: { gte: range.from, lt: range.to } } : {}),
      importance: { gte: input.minImportance ?? 0 },
    },
    orderBy: [{ importance: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }],
    take: input.limit ?? 100,
  });
  const language = input.language ?? (userId ? (await getPreferences(userId)).language : 'et');
  const articleIds = new Map(
      rows.map((row) => [row.id, z.array(z.string()).parse(row.articleIds)]),
    ),
    articles = await eventArticles([...new Set([...articleIds.values()].flat())], userId),
    byArticle = new Map(articles.map((row) => [row.id, row])),
    current = rows.length
      ? await db.worldEvent.findMany({
          where: {
            id: { in: rows.map((row) => row.id) },
            ...visibleEventWhere(),
            story: projectionStoryOrigin(),
          },
          select: { id: true },
        })
      : [],
    visible = new Set(current.map((row) => row.id));
  const freshness = await projectionFreshness(
    'events',
    rows.length ? new Date(Math.max(...rows.map((row) => +row.updatedAt))) : null,
  );
  return {
    events: await Promise.all(
      rows
        .filter((row) => visible.has(row.id))
        .map((row) =>
          storedEvent(
            row,
            [...new Set(articleIds.get(row.id))]
              .flatMap((id) => {
                const article = byArticle.get(id);
                return article ? [article] : [];
              })
              .sort(
                (a, b) =>
                  +b.publishedAt - +a.publishedAt || (a.id === b.id ? 0 : a.id < b.id ? 1 : -1),
              ),
            language,
          ),
        ),
    ),
    updatedAt: freshness.updatedAt,
    stale: freshness.stale || visible.size !== rows.length,
  };
}
type Step = z.infer<typeof briefingStepSchema>;
export function makeStep(
  kind: Step['kind'],
  sentences: Step['sentences'],
  focus?: Step['focus'],
): Step {
  return {
    kind,
    text: sentences.map((sentence) => sentence.text).join(' '),
    sentences,
    articleIds: [...new Set(sentences.flatMap((sentence) => sentence.articleIds))],
    ...(focus ? { focus } : {}),
  };
}
export async function eventBriefing(id: string, language: PlaceLanguage, userId?: string) {
  const event = await eventById(id, userId, language),
    sourceLanguages = new Map(
      (
        await db.newsSource.findMany({
          where: { id: { in: event.articles.map((article) => article.source) } },
        })
      ).map((source) => [source.id, source.language]),
    );
  const lead =
    event.articles.find(
      (article) =>
        sourceLanguages.get(article.source) === language &&
        article.location?.name === event.location.name,
    ) ??
    event.articles.find((article) => sourceLanguages.get(article.source) === language) ??
    event.articles[0];
  if (!lead) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event has no source articles.');
  const et = language === 'et',
    sources = [
      ...new Map(event.articles.map((article) => [outletId(article.source), article])).values(),
    ];
  const summary = (lead.summary || lead.title)
    .split(/(?<=[.!?])\s+/u)
    .filter(Boolean)
    .slice(0, 2);
  const place = event.location.name;
  const locationArticle =
    event.articles.find((article) => article.location?.name === event.location.name) ?? lead;
  const steps: Step[] = [
    makeStep(
      'where',
      [
        {
          text: `${et ? 'Asukoht' : 'Location'}: ${place}.`,
          articleIds: [locationArticle.id],
        },
      ],
      { lat: event.location.lat, lon: event.location.lon, zoom: 5 },
    ),
    makeStep(
      'what',
      summary.map((text) => ({
        text: `${et ? 'Allika kirjeldus' : 'Source report'}: “${text}”`,
        articleIds: [lead.id],
      })),
    ),
    makeStep('sources', [
      {
        text: et
          ? `Kajastab ${event.outletCount} eri väljaannet.`
          : `Covered by ${event.outletCount} distinct outlets.`,
        articleIds: event.articles.map((article) => article.id),
      },
      ...sources.slice(0, 5).map((article) => ({
        text: `${article.sourceName}: “${article.title}”`,
        articleIds: [article.id],
      })),
    ]),
  ];
  const primary = event.countries[0]?.iso2;
  const earlier = await db.worldEvent.findMany({
    where: {
      ...visibleEventWhere(),
      id: { not: id },
      startedAt: {
        lt: new Date(event.startedAt),
        gte: new Date(Date.parse(event.startedAt) - 30 * 86400_000),
      },
    },
    orderBy: { startedAt: 'desc' },
    take: 200,
  });
  const related = earlier
    .filter((row) =>
      countryTagsSchema.parse(row.countries).some((country) => country.iso2 === primary),
    )
    .slice(0, 3);
  const context: Step['sentences'] = [];
  for (const row of related) {
    const previous = await eventById(row.id, userId),
      article = previous.articles[0];
    if (article)
      context.push({
        text: `${et ? 'Varasem kajastus' : 'Earlier coverage'} (${article.publishedAt.slice(0, 10)}): “${article.title}”`,
        articleIds: [article.id],
      });
  }
  if (context.length) steps.push(makeStep('context', context));
  steps.push(
    makeStep(
      'timeline',
      [...sources]
        .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt))
        .map((article) => ({
          text: `${new Intl.DateTimeFormat(et ? 'et-EE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Tallinn' }).format(new Date(article.publishedAt))} (Europe/Tallinn), ${article.sourceName}: “${article.title}”`,
          articleIds: [article.id],
        })),
    ),
  );
  const referenced = [...new Set(steps.flatMap((step) => step.articleIds))],
    existing = await db.article.count({ where: { id: { in: referenced } } });
  if (existing !== referenced.length)
    throw new AppError(503, 'BRIEFING_SOURCES_CHANGED', 'Source articles changed; please retry.');
  return {
    eventId: id,
    language,
    mode: 'extractive' as const,
    steps,
    updatedAt: event.updatedAt,
    stale: (await projectionFreshness('events', new Date(event.updatedAt))).stale,
  };
}
