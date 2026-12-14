import { describe, expect, it } from 'vitest';
import type { Article, WorldEvent } from '../../api/types';
import { coversStory, rankDashboardNews } from '../feed';

function article(source: string, title: string, storyId: string | null = null): Article {
  return {
    id: source,
    title,
    summary: '',
    url: 'https://example.test/' + source,
    source,
    sourceName: source,
    topic: null,
    publishedAt: '2026-12-11T08:00:00Z',
    publishedAtEstimated: false,
    imageUrl: null,
    saved: false,
    region: 'world',
    category: 'politics',
    storyId,
    countries: [],
    primaryCountry: null,
    mentionedCountries: [],
    location: null,
  };
}

describe('dashboard news', () => {
  const regional = article('allafrica', 'A local election endorsement', 'world-story');
  const major = article('bbc', 'Negotiations resume after a ceasefire', 'world-story');
  const event: WorldEvent = {
    id: 'event',
    title: major.title,
    category: 'politics',
    importance: 82,
    isBreaking: false,
    location: { name: 'Tallinn', lat: 59.437, lon: 24.7536 },
    countries: [],
    startedAt: major.publishedAt,
    updatedAt: major.publishedAt,
    outletCount: 2,
    articles: [regional, major],
  };

  it('keeps domestic headlines and major world coverage ahead of a regional feed in the same cluster', () => {
    const local = article('official-government', 'Valitsuse istung');
    const items = [regional, major, local];
    expect(rankDashboardNews(items, [event], 'et')).toEqual([local, major, regional]);
    expect(rankDashboardNews(items, [event], 'en')).toEqual(items);
  });

  it('recognises the same story across outlets and leaves unrelated events visible', () => {
    expect(coversStory(event, article('dw', 'A different headline', 'world-story'))).toBe(true);
    expect(coversStory(event, article('guardian', 'Unrelated story'))).toBe(false);
  });
});
