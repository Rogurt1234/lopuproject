import type { PreferencesDocument } from '../api/preferences-types.js';
import { getPreferences } from './preferences.js';
import { db } from '../db/client.js';
import { matchesSuppression, type RankArticle, type Suppression } from './news-ranking.js';
export type NewsAudience = {
  preferences: PreferencesDocument;
  filters: Suppression[];
  sources: Map<string, { language: string; active: boolean }>;
};
export async function newsAudience(userId: string): Promise<NewsAudience> {
  const [preferences, filters, sources] = await Promise.all([
    getPreferences(userId),
    db.newsFilter.findMany({ where: { userId }, select: { kind: true, value: true } }),
    db.newsSource.findMany({ select: { id: true, language: true, active: true } }),
  ]);
  return {
    preferences,
    filters: [
      ...filters,
      ...preferences.news.mutedSources.map((value) => ({ kind: 'source', value })),
      ...preferences.news.mutedCategories.map((value) => ({ kind: 'category', value })),
      ...preferences.news.mutedKeywords.map((value) => ({ kind: 'keyword', value })),
    ],
    sources: new Map(sources.map((row) => [row.id, row])),
  };
}
export function audienceAccepts(article: Omit<RankArticle, 'source'>, audience: NewsAudience) {
  const p = audience.preferences.news,
    source = audience.sources.get(article.sourceId);
  return Boolean(
    source?.active &&
      p.sources.includes(article.sourceId) &&
      p.languages.some((language) => language === source.language) &&
      (!p.categories.length ||
        p.categories.includes(article.category) ||
        Boolean(article.topic && p.categories.includes(article.topic))) &&
      (p.regionBalance !== 0 || article.region === 'ee') &&
      (p.regionBalance !== 100 || article.region === 'world') &&
      !matchesSuppression(article, audience.filters),
  );
}
