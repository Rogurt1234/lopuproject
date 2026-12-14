import { it, expect } from 'vitest';
import fixture from './fixtures/v10-categories.json' with { type: 'json' };
import {
  classifyEditorial,
  NEWS_CATEGORIES,
  canonicalCategory,
} from '../src/lib/news-categories.js';
import { parseFeed } from '../src/services/news.js';
import { eventCategory } from '../src/services/events.js';
for (const [title, category] of fixture)
  it('classifies: ' + title, () => {
    expect(classifyEditorial({ title: title! }).category).toBe(category);
  });
it('gives editorial categories and meaningful URL sections priority over passing keywords', () => {
  expect(
    classifyEditorial({ title: 'President opens a new stadium', feedCategories: ['Sport'] })
      .category,
  ).toBe('sport');
  expect(
    classifyEditorial({
      title: 'Government plans new funding',
      url: 'https://news.test/tervis/123456789/new-funding',
    }).category,
  ).toBe('health');
  expect(
    classifyEditorial({
      title: 'What happened today',
      summary: 'A president mentioned an election in a passing comment.',
    }).category,
  ).toBe('muu');
  expect(canonicalCategory('õnnetus')).toBe('accident');
  expect(NEWS_CATEGORIES).toHaveLength(13);
  expect(classifyEditorial({ title: 'What happened today', sourceCategory: 'tech' }).category).toBe(
    'tech',
  );
});
it('retains the feed category as the strongest editorial signal during parsing', async () => {
  const rows = await parseFeed(
    '<rss version="2.0"><channel><title>News</title><link>https://news.test</link><description>News</description><item><title>President opens a new stadium</title><category>Sport</category><link>https://news.test/story/1</link><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>',
    'test',
  );
  expect(rows[0]!.category).toBe('sport');
});
it('does not reintroduce the three reported errors through event classification', () => {
  expect(eventCategory('Suri ajakirjanik Peeter Kaldre', 'world')).toBe('culture');
  expect(eventCategory("Nvidia's Jensen Huang to appear on Capitol Hill", 'world')).toBe('tech');
  expect(eventCategory('Video shows ICE officers arresting a student', 'world')).toBe('crime');
});
