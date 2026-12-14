import {
  matchesSuppression,
  outletId,
  type RankArticle,
  type Suppression,
} from '../news-ranking.js';
const maximumCount = (keys: string[]) => {
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return Math.max(0, ...counts.values());
};
const gain = (value: number, position: number) => (2 ** value - 1) / Math.log2(position + 2);
export function qualityMetrics(
  rows: readonly RankArticle[],
  pool: readonly RankArticle[],
  filters: readonly Suppression[],
  at: number,
  labels?: Record<string, number>,
) {
  const relevance = new Map(Object.entries(labels ?? {}));
  const top = rows.slice(0, 10),
    outlets = top.map((row) => outletId(row.sourceId)),
    ages = top.map((row) => Math.max(0, (at - +row.publishedAt) / 3600000));
  let longest = 0,
    streak = 0,
    previous: string | undefined;
  for (const row of rows) {
    const key = outletId(row.sourceId);
    streak = key === previous ? streak + 1 : 1;
    longest = Math.max(longest, streak);
    previous = key;
  }
  const stories = rows.flatMap((row) => (row.storyId ? [row.storyId] : [])),
    ideal = labels
      ? pool
          .map((row) => relevance.get(row.id) ?? 0)
          .sort((a, b) => b - a)
          .slice(0, 10)
          .reduce((s, value, i) => s + gain(value, i), 0)
      : 0;
  return {
    selected: rows.length,
    distinctOutlets: new Set(outlets).size,
    distinctCategories: new Set(top.map((row) => row.category)).size,
    outletDiversity: top.length ? new Set(outlets).size / top.length : null,
    meanAgeHours: ages.length ? ages.reduce((s, n) => s + n, 0) / ages.length : null,
    freshWithin6hShare: ages.length ? ages.filter((age) => age <= 6).length / ages.length : null,
    maxOutletTop20: maximumCount(rows.slice(0, 20).map((row) => outletId(row.sourceId))),
    maxConsecutiveOutlet: longest,
    maxTopicTop10: maximumCount(top.map((row) => row.topic ?? row.category)),
    duplicateStories: stories.length - new Set(stories).size,
    suppressedShown: rows.filter((row) => matchesSuppression(row, filters)).length,
    ndcg10: ideal
      ? Math.min(1, top.reduce((s, row, i) => s + gain(relevance.get(row.id) ?? 0, i), 0) / ideal)
      : null,
  };
}
export function meanMetrics(values: ReturnType<typeof qualityMetrics>[]) {
  const keys = Object.keys(values[0]!) as (keyof ReturnType<typeof qualityMetrics>)[];
  return Object.fromEntries(
    keys.map((key) => {
      const observed = values.map((row) => row[key]).filter((n): n is number => n !== null);
      return [
        key,
        observed.length ? observed.reduce((sum, n) => sum + n, 0) / observed.length : null,
      ];
    }),
  );
}
