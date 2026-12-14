import { outletId } from './news-ranking.js';
import { normalizeArticleUrl } from '../lib/news-normalization.js';
type HeadlineRow = {
  id: string;
  sourceId: string;
  title: string;
  url: string;
  publishedAt: Date;
  source: { name: string };
};
export const compareStoryArticles = (a: HeadlineRow, b: HeadlineRow) =>
  +a.publishedAt - +b.publishedAt || a.id.localeCompare(b.id);
export function eligibleStoryArticles<T extends HeadlineRow>(rows: readonly T[]) {
  const unique = new Map<string, T>(),
    observations = new Map<string, T[]>();
  for (const row of [...rows].sort(compareStoryArticles)) {
    try {
      const url = new URL(row.url);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        row.url.length > 4096 ||
        !row.title ||
        row.title.length > 500 ||
        !row.source.name ||
        row.source.name.length > 200
      )
        continue;
      const outlet = outletId(row.sourceId),
        key = outlet + '\0' + normalizeArticleUrl(row.url),
        observed = observations.get(outlet) ?? [];
      observed.push(row);
      observations.set(outlet, observed);
      if (!unique.has(key)) unique.set(key, row);
    } catch {
      continue;
    }
  }
  return { articles: [...unique.values()].sort(compareStoryArticles), observations };
}
