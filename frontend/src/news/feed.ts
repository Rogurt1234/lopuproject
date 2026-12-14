import type { Article, Preferences, WorldEvent } from '../api/types';

/** The API filters by one source and one topic, so the overview over-fetches and narrows to the reader's picks. */
export const DASHBOARD_NEWS_LIMIT = 40;

export function matchesPrefs(article: Article, prefs: Preferences): boolean {
  if (!prefs.sources.includes(article.source)) return false;
  return prefs.topics.length === 0 || prefs.topics.some((topic) => topic === article.topic);
}

const estonianOutlets = new Set([
  'err-et', 'err-en', 'err-ru', 'delfi', 'delfi-ru', 'postimees', 'postimees-ru', 'official-government',
]);
const internationalOutlets = new Set(['bbc', 'bbc-business', 'guardian', 'aljazeera', 'dw', 'france24', 'npr']);
const internationalNews = new Set<Article['category']>(['conflict', 'elections', 'politics', 'economy', 'accident', 'climate']);
const regionalOutlets = new Set(['allafrica', 'buenosaires', 'mercopress', 'the-hindu', 'cna', 'abc-australia']);
const headline = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function coversStory(event: WorldEvent, lead: Article): boolean {
  const title = headline(lead.title);
  return headline(event.title) === title || event.articles.some((article) =>
    article.id === lead.id ||
    (lead.storyId !== null && article.storyId === lead.storyId) ||
    article.url === lead.url ||
    headline(article.title) === title,
  );
}

export function rankDashboardNews(items: Article[], events: readonly WorldEvent[], lang: string): Article[] {
  if (lang !== 'et') return items;
  const majorEvents = events.filter((event) => event.isBreaking || event.importance >= 70);
  return items
    .map((article) => {
      if (estonianOutlets.has(article.source)) return { article, rank: 3 };
      if (regionalOutlets.has(article.source)) return { article, rank: 0 };
      const major = (internationalOutlets.has(article.source) && internationalNews.has(article.category)) ||
        majorEvents.some((event) => coversStory(event, article));
      return { article, rank: major ? 2 : 1 };
    })
    .sort((a, b) => b.rank - a.rank)
    .map(({ article }) => article);
}
