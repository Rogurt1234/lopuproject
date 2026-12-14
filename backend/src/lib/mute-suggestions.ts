import { NEWS_STOPWORDS, normalizeNewsText } from './news-text.js';
const generic = new Set(
  'video watch read analysis opinion interview exclusive update updates breaking report reports first latest special daily morning evening aruanne intervjuu vaata loe analüüs arvamus värske uudis uudised teade esimene обзор интервью видео смотреть читать первый последние срочно'.split(
    ' ',
  ),
);
const excluded = (word: string) => NEWS_STOPWORDS.has(word) || generic.has(word);
export function muteSuggestions(titles: readonly string[], knownEntities: readonly string[] = []) {
  const entities = new Map<string, Set<string>>();
  for (const raw of knownEntities) {
    const name = normalizeNewsText(raw);
    if (name.length < 3 || name.split(' ').every(excluded)) continue;
    const first = name.split(' ')[0]!;
    if (!entities.has(first)) entities.set(first, new Set());
    entities.get(first)!.add(name);
  }
  const counts = new Map<string, number>();
  for (const title of titles) {
    const text = normalizeNewsText(title),
      padded = ' ' + text + ' ',
      suggested = new Set<string>();
    for (const word of new Set(text.split(' ')))
      for (const name of entities.get(word) ?? [])
        if (padded.includes(' ' + name + ' ')) suggested.add(name);
    for (const raw of title.match(
      /\p{Lu}[\p{L}\p{M}'’-]{2,}(?:\s+\p{Lu}[\p{L}\p{M}'’-]{2,}){1,2}|\b[A-Z]{3,8}\b/gu,
    ) ?? []) {
      const words = normalizeNewsText(raw)
        .split(' ')
        .filter((w) => !excluded(w));
      if (
        words.length >= 2 ||
        (words.length === 1 && /^[A-Z]{3,8}$/.test(raw) && !excluded(words[0]!))
      )
        suggested.add(words.join(' '));
    }
    for (const term of suggested) counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'et'))
    .slice(0, 10)
    .map(([keyword, count]) => ({ keyword, count }));
}
