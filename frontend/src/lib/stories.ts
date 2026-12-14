type StoryArticle = { id: string; storyId: string | null; source: string };

/** Groups articles of one story cluster (first article wins), so each story appears once with its outlet count. */
export function byStory<T extends StoryArticle>(articles: T[]): { article: T; outlets: number }[] {
  const groups = new Map<string, { article: T; sources: Set<string> }>();
  for (const article of articles) {
    const key = article.storyId ?? article.id;
    const group = groups.get(key);
    if (group) group.sources.add(article.source);
    else groups.set(key, { article, sources: new Set([article.source]) });
  }
  return [...groups.values()].map(({ article, sources }) => ({ article, outlets: sources.size }));
}
