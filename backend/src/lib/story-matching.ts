import { NEWS_STOPWORDS, semanticStem, semanticWords, normalizeNewsText } from './news-text.js';
const generic = new Set([
  'development',
  'example',
  'fictional',
  'fixture',
  'official',
  'officials',
  'emergency',
  'teams',
  'war',
  'army',
  'military',
  'international',
  'leader',
  'state',
  'states',
  'year',
  'years',
  'yearold',
  'latest',
  'group',
  'accused',
  'accuse',
  'believe',
  'believes',
  'week',
  'weeks',
  'day',
  'days',
  'month',
  'months',
  'judge',
  'criminal',
  'human',
  'right',
  'rights',
  'prime',
  'trial',
  'execution',
  'pause',
  'crime',
  'humanity',
  'kill',
  'shoot',
  'guilty',
  'deny',
  'election',
  'arrest',
  'obituary',
  'congress',
  'tariff',
  'earthquake',
  'flood',
  'storm',
]);
const intents = [
  'execution',
  'obituary',
  'trial',
  'arrest',
  'election',
  'earthquake',
  'flood',
  'storm',
  'tariff',
];
const places = new Set([
  'israel',
  'lebanon',
  'philippines',
  'hague',
  'russia',
  'ukraine',
  'estonia',
]);
const eventConcepts = new Set([...intents, 'crime', 'humanity', 'kill', 'shoot', 'guilty', 'deny']);
export function storySignature(title: string, summary = '') {
  const text = title + ' ' + summary.slice(0, 500),
    terms = new Set(semanticWords(text));
  const names = new Set(
    (text.match(/\p{Lu}[\p{L}\p{M}-]{2,}/gu) ?? [])
      .filter((word) => !NEWS_STOPWORDS.has(word.toLocaleLowerCase('et')))
      .map(semanticStem)
      .filter((word) => terms.has(word) && !generic.has(word)),
  );
  const titleTerms = new Set(semanticWords(title));
  return {
    terms,
    names,
    intent:
      intents.find((term) => titleTerms.has(term)) ??
      intents.find((term) => terms.has(term)) ??
      null,
    exact: normalizeNewsText(title),
  };
}
export function sameStory(
  left: ReturnType<typeof storySignature>,
  right: ReturnType<typeof storySignature>,
) {
  if (left.exact === right.exact && left.terms.size >= 2) return true;
  if (left.intent && right.intent && left.intent !== right.intent) return false;
  const common = [...left.terms].filter((term) => right.terms.has(term));
  const sharedNames = common.filter((term) => left.names.has(term) && right.names.has(term));
  const content = common.filter(
    (term) => !sharedNames.includes(term) && (!generic.has(term) || eventConcepts.has(term)),
  );
  const ratio = common.length / Math.max(1, Math.min(left.terms.size, right.terms.size));
  return (
    (sharedNames.length >= 2 && content.length >= 1 && ratio >= 0.25) ||
    (sharedNames.length >= 1 &&
      !sharedNames.every((term) => places.has(term)) &&
      common.length >= 4 &&
      ratio >= 0.5) ||
    (common.length >= 6 &&
      common.length / (left.terms.size + right.terms.size - common.length) >= 0.7)
  );
}
export function tfidfVectors(documents: string[]) {
  const words = documents.map(semanticWords),
    frequency = new Map<string, number>();
  for (const row of words)
    for (const term of new Set(row)) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  return words.map((row) => {
    const counts = new Map<string, number>();
    for (const t of row) counts.set(t, (counts.get(t) ?? 0) + 1);
    return new Map(
      [...counts].map(([t, n]) => [
        t,
        (1 + Math.log(n)) * (1 + Math.log((documents.length + 1) / ((frequency.get(t) ?? 0) + 1))),
      ]),
    );
  });
}
export function cosineSimilarity(left: Map<string, number>, right: Map<string, number>) {
  let dot = 0,
    a = 0,
    b = 0;
  for (const [t, n] of left) {
    dot += n * (right.get(t) ?? 0);
    a += n * n;
  }
  for (const n of right.values()) b += n * n;
  return a && b ? dot / Math.sqrt(a * b) : 0;
}
export type ClusterArticle = { id: string; title: string; summary: string; publishedAt: Date };
export function storyGroups(rows: readonly ClusterArticle[]) {
  const signatures = rows.map((row) => storySignature(row.title, row.summary)),
    vectors = tfidfVectors(rows.map((row) => row.title + ' ' + row.summary.slice(0, 500))),
    parent = rows.map((_, i) => i),
    minimum = rows.map((row) => +row.publishedAt),
    maximum = [...minimum],
    index = new Map<string, number[]>();
  const root = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  for (let i = 0; i < rows.length; i++) {
    const signature = signatures[i]!,
      possible = new Set<number>();
    for (const key of new Set(
      [...signature.names].map((t) => 'n:' + t).concat([...signature.terms].map((t) => 't:' + t)),
    )) {
      const previous = index.get(key) ?? [];
      if (previous.length <= 300) for (const j of previous) possible.add(j);
      if (previous.length <= 300) index.set(key, [...previous, i]);
    }
    for (const j of possible) {
      if (Math.abs(+rows[i]!.publishedAt - +rows[j]!.publishedAt) > 48 * 3600000) continue;
      const a = root(i),
        b = root(j);
      if (
        a === b ||
        Math.max(maximum[a]!, maximum[b]!) - Math.min(minimum[a]!, minimum[b]!) > 48 * 3600000
      )
        continue;
      const sharedName = [...signature.names].some((t) => signatures[j]!.names.has(t));
      if (
        !sameStory(signature, signatures[j]!) &&
        !(
          sharedName &&
          cosineSimilarity(vectors[i]!, vectors[j]!) >= 0.82 &&
          signature.intent === signatures[j]!.intent
        )
      )
        continue;
      parent[b] = a;
      minimum[a] = Math.min(minimum[a]!, minimum[b]!);
      maximum[a] = Math.max(maximum[a]!, maximum[b]!);
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < rows.length; i++) {
    const r = root(i);
    groups.set(r, [...(groups.get(r) ?? []), i]);
  }
  return [...groups.values()];
}
