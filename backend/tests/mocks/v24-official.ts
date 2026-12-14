import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import fixture from './data/v24-official.json' with { type: 'json' };
import { officialStatusCache } from '../../src/api/official-source-types.js';
import { VERIFIED_OFFICIAL_FEEDS } from '../../src/services/official-sources/definitions.js';
import { Prisma } from '@prisma/client';
export async function loadOfficialSourceFixtures() {
  if (config.NODE_ENV !== 'test')
    throw new Error('Official source fixtures require explicit non-production mock mode.');
  for (const source of VERIFIED_OFFICIAL_FEEDS)
    await db.newsSource.upsert({
      where: { id: source.id },
      create: { ...source, countryIso2: 'EE', timeZone: 'Europe/Tallinn' },
      update: { official: true, active: true },
    });
  const article = fixture.article;
  const record = {
    guid: article.id,
    sourceId: article.source,
    url: article.url,
    title: article.title,
    summary: article.summary,
    topic: article.topic,
    category: article.category,
    region: article.region,
    publishedAt: new Date(article.publishedAt),
    publishedAtEstimated: false,
    origin: 'fixture',
    storyId: null,
    imageUrl: null,
    countries: article.countries,
    primaryCountry: article.primaryCountry,
    mentionedCountries: article.mentionedCountries,
    location: Prisma.DbNull,
  };
  await db.article.upsert({
    where: { id: article.id },
    create: { id: article.id, ...record },
    update: record,
  });
  const now = new Date(),
    key = 'official-source-status:v24:fixture',
    payload = officialStatusCache.parse({
      origin: 'real',
      rows: fixture.catalogue.sources.flatMap((source) =>
        source.sourceId
          ? [
              {
                id: source.sourceId,
                active: true,
                official: true,
                lastSuccessfulFetch: source.lastSuccessfulFetch,
                lastFetch: source.lastFetch,
              },
            ]
          : [],
      ),
    }),
    data = {
      payload: { ...payload, origin: 'fixture' },
      origin: 'fixture',
      fetchedAt: now,
      expiresAt: new Date(+now + 60000),
    };
  await db.apiCache.upsert({ where: { key }, create: { key, ...data }, update: data });
}
