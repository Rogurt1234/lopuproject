import Parser from 'rss-parser';
import { writeFile } from 'node:fs/promises';
import { SOURCES } from '../src/db/seed.js';
import { fetchText } from '../src/lib/http.js';
const parser = new Parser({ customFields: { item: ['published', 'updated', 'dc:date'] } });
const rows = await Promise.all(
  SOURCES.map(async (source) => {
    try {
      const feed = await parser.parseString(await fetchText(source.feedUrl));
      const dates = feed.items.slice(0, 3).map((item) => ({
        pubDate: item.pubDate,
        isoDate: item.isoDate,
        published: Reflect.get(item, 'published') as unknown,
        updated: Reflect.get(item, 'updated') as unknown,
        dcDate: Reflect.get(item, 'dc:date') as unknown,
      }));
      return { source: source.id, url: source.feedUrl, dates };
    } catch (error) {
      return {
        source: source.id,
        url: source.feedUrl,
        error: error instanceof Error ? error.message : 'RSS_FAILED',
      };
    }
  }),
);
await writeFile(
  'tests/fixtures/v10-feed-dates.json',
  JSON.stringify({ capturedAt: new Date().toISOString(), sources: rows }, null, 2) + '\n',
);
console.log(
  JSON.stringify(
    rows.map((r) => ({ source: r.source, dates: r.dates?.length ?? 0, error: r.error ?? null })),
  ),
);
