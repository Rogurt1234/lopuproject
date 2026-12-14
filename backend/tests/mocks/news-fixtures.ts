import type { DateTime } from 'luxon';
import { z } from 'zod';
import { db } from '../../src/db/client.js';
import { SOURCES } from '../../src/db/seed.js';
import {
  categoryForTopic,
  normalizeArticleUrl,
  normalizeTitle,
} from '../../src/lib/news-normalization.js';
import { writeCache } from '../../src/services/cache.js';

const stories = [
  {
    slot: 0,
    minutesAgo: 3,
    topic: 'business',
    region: 'ee',
    summary:
      'Elering avaldas novembri elektritootmise andmed. Eesti tuuleparkide toodang oli tugeva tuule tõttu rekordiline, eriti Saaremaal ja Lääne-Eestis.',
    coverage: [
      ['err-et', 'Eesti tuulepargid püstitasid novembris tootmisrekordi'],
      ['postimees', 'Elering: Eesti tuuleenergia tootmine jõudis novembris rekordini'],
      ['delfi', 'Tuuline november tõi Eesti tuuleparkidele tootmisrekordi'],
    ],
  },
  {
    slot: 1,
    minutesAgo: 48,
    topic: 'estonia',
    region: 'ee',
    summary:
      'Tallinna linnavalitsuse sõnul hakkab Kopli tramm detsembris taas sõitma pärast rööbaste remonti. Telliskivi peatus avatakse järgmisel esmaspäeval.',
    coverage: [
      ['err-et', 'Tallinn taastab pärast remonti Kopli trammiliikluse'],
      ['postimees', 'Kopli trammid naasevad Tallinna sõiduplaani'],
      ['delfi', 'Telliskivi peatus avatakse koos Kopli trammiliiklusega'],
    ],
  },
  {
    slot: 3,
    minutesAgo: 105,
    topic: 'science',
    region: 'ee',
    summary:
      'Tartu Ülikooli uurimisrühm mõõtis Peipsi järves vee kvaliteeti. Teadlased avaldasid kaardi, mis kirjeldab vetikaõitsengute ulatust suvekuudel.',
    coverage: [
      ['err-et', 'Tartu Ülikooli teadlased kaardistasid Peipsi vetikaõitsengud'],
      ['postimees', 'Peipsi vetikaõitsengute kaart valmis Tartu Ülikooli teadlastel'],
      ['delfi', 'Tartu teadlased avaldasid Peipsi vee kvaliteedi uuringu'],
    ],
  },
  {
    slot: 1,
    minutesAgo: 68,
    topic: 'world',
    region: 'world',
    summary:
      'Spain reopened a damaged rail link between Valencia and Alicante. Regional trains resumed on Saturday after engineers repaired a bridge and inspected the tracks.',
    coverage: [
      ['france24', 'Spain reopens Valencia–Alicante railway after bridge repairs'],
      ['bbc', 'Trains return to Spain’s Valencia–Alicante line after repairs'],
      ['guardian', 'Valencia–Alicante rail services resume after Spain repairs bridge'],
    ],
  },
  {
    slot: 2,
    minutesAgo: 29,
    topic: 'business',
    region: 'world',
    summary:
      'The European Commission and the Port of Rotterdam announced a pilot to supply dockside electricity to cargo ships. The project is due to cut engine use while vessels are berthed.',
    coverage: [
      ['bbc-business', 'Rotterdam port announces dockside power pilot for cargo ships'],
      ['bbc', 'Cargo ships to test shore power at the Port of Rotterdam'],
      ['guardian', 'Rotterdam shore power trial aims to cut cargo ship emissions'],
      ['dw', 'European Commission backs Rotterdam’s dockside power trial'],
    ],
  },
] as const;

const digestStories = z.object({
  stories: z.array(z.object({ articles: z.array(z.object({ id: z.string() })) })),
});

export async function loadNewsFixtures(now: DateTime, ttl: number) {
  const rows = stories.flatMap((story) =>
    story.coverage.map(([sourceId, title], index) => {
      const id = `fixture-${sourceId}-${story.slot}`;
      const url = `https://example.com/hommik/${id}`;
      const publishedAt = now.minus({ minutes: story.minutesAgo + index * 6 }).toJSDate();
      return {
        id,
        guid: id,
        sourceId,
        title,
        summary: story.summary,
        topic: story.topic,
        region: story.region,
        category: categoryForTopic(story.topic),
        url,
        normalizedUrl: normalizeArticleUrl(url),
        normalizedTitle: normalizeTitle(title),
        imageUrl: null,
        publishedAt,
        publishedAtEstimated: false,
        firstSeenAt: publishedAt,
        fetchedAt: now.toJSDate(),
        origin: 'fixture',
        geoVersion: 0,
      };
    }),
  );

  const currentIds = new Set(rows.map((row) => row.id));
  const retiredIds = new Set(
    SOURCES.flatMap(({ id }) =>
      Array.from({ length: 5 }, (_, slot) => `fixture-${id}-${slot}`),
    ).filter((id) => !currentIds.has(id)),
  );

  await db.$transaction(async (tx) => {
    const retired = await tx.article.deleteMany({
      where: { id: { in: [...retiredIds] }, origin: 'fixture' },
    });
    if (retired.count) {
      // A copied mock database may already have digests for today's retired headlines.
      const digests = await tx.digest.findMany({
        where: { date: { gte: now.minus({ days: 1 }).toISODate()! } },
        select: { id: true, content: true },
      });
      const stale = digests.filter(({ content }) => {
        const parsed = digestStories.safeParse(content);
        return (
          parsed.success &&
          parsed.data.stories.some((story) =>
            story.articles.some((article) => retiredIds.has(article.id)),
          )
        );
      });
      await tx.digest.deleteMany({ where: { id: { in: stale.map((row) => row.id) } } });
    }
    for (const { id, ...data } of rows)
      await tx.article.upsert({ where: { id }, create: { id, ...data }, update: data });
  });
  for (const { id } of SOURCES) {
    const count = rows.filter((row) => row.sourceId === id).length;
    await writeCache('rss:' + id, { count }, ttl, 'fixture');
  }
}
