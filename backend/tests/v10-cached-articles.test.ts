import { it, expect } from 'vitest';
import { upgradeCachedArticles } from '../src/lib/cached-articles.js';
import { articleSchema } from '../src/api/article.js';
const old = {
  id: 'old',
  title: 'Archived headline',
  summary: 'Original report.',
  url: 'https://example.test/old',
  source: 'bbc',
  sourceName: 'BBC',
  topic: null,
  publishedAt: '2026-11-30T12:00:00Z',
  imageUrl: null,
  saved: false,
  region: 'world',
  category: 'world',
  storyId: null,
  countries: [
    { iso2: 'EE', confidence: 0.9 },
    { iso2: 'RU', confidence: 0.7 },
  ],
  location: { name: 'Estonia', lat: 59, lon: 26 },
};
it('upgrades archived article shapes for reconnect and digest reads without inventing publication certainty', () => {
  const result = articleSchema.parse(upgradeCachedArticles(old));
  expect(result.primaryCountry).toBe('EE');
  expect(result.mentionedCountries).toEqual([{ iso2: 'RU', confidence: 0.7 }]);
  expect(result.publishedAtEstimated).toBe(true);
  expect(result.category).toBe('muu');
  expect(result.title).toBe(old.title);
  expect(result.summary).toBe(old.summary);
  expect(upgradeCachedArticles(result)).toEqual(result);
});
it('walks nested cached envelopes while leaving unrelated data and current certainty intact', () => {
  const current = { ...old, publishedAtEstimated: false };
  const result = upgradeCachedArticles({
    event: { category: 'world', articles: [current] },
    price: 100,
  });
  expect(result).toMatchObject({
    event: { category: 'muu', articles: [{ publishedAtEstimated: false, primaryCountry: 'EE' }] },
    price: 100,
  });
  expect(upgradeCachedArticles({ name: 'Company', price: 100 })).toEqual({
    name: 'Company',
    price: 100,
  });
});
