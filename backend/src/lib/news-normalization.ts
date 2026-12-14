import { canonicalCategory, classifyEditorial } from './news-categories.js';
export function normalizeTitle(title: string) {
  return title
    .normalize('NFKC')
    .toLocaleLowerCase('et')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function normalizeArticleUrl(value: string) {
  const url = new URL(value);
  url.protocol = 'https:';
  url.hash = '';
  url.hostname = url.hostname.replace(/^(?:m|mobile|amp)\./, '').replace(/^www\./, '');
  url.pathname =
    url.pathname
      .replace(/\/(?:amp)(?:\/|$)/gi, '/')
      .replace(/\.amp$/i, '')
      .replace(/\/+$/, '') || '/';
  for (const key of [...url.searchParams.keys()])
    if (
      /^(?:utm_.*|fbclid|gclid|dclid|mc_cid|mc_eid|ref|referrer|source|campaign|tracking.*|_ga|amp|output|cmpid|ocid|s_cid)$/i.test(
        key,
      )
    )
      url.searchParams.delete(key);
  url.searchParams.sort();
  return url.toString().replace(/\/$/, '');
}
export function trigrams(value: string) {
  const text = normalizeTitle(value),
    result = new Set<string>();
  for (let i = 0; i < text.length - 2; i++) result.add(text.slice(i, i + 3));
  return result;
}
export function titleSimilarity(a: string, b: string) {
  const left = trigrams(a),
    right = trigrams(b);
  if (!left.size || !right.size) return normalizeTitle(a) === normalizeTitle(b) ? 1 : 0;
  const intersection = [...left].filter((term) => right.has(term)).length;
  return intersection / (left.size + right.size - intersection);
}
export const categoryForTopic = (topic: string | null): string => canonicalCategory(topic ?? '');
export function classifyCategory(text: string, topic: string | null, fallback = 'world') {
  return classifyEditorial({
    title: text,
    sourceCategory: topic ? categoryForTopic(topic) : fallback,
  }).category;
}

const EVENT_STOPWORDS = new Set(
  'about after again also before from have into latest live more news over report reports says said some that their them then there these they this those today update updates what when where which while will with would your'.split(
    ' ',
  ),
);
export function eventSignature(title: string) {
  const terms = new Set(
    normalizeTitle(title)
      .split(' ')
      .filter((term) => term.length >= 4 && !EVENT_STOPWORDS.has(term)),
  );
  const names = new Set(
    (title.match(/\p{Lu}[\p{L}\p{M}-]{3,}/gu) ?? [])
      .map(normalizeTitle)
      .filter((term) => terms.has(term)),
  );
  return { terms, names };
}
export function sameHeadlineEvent(
  left: ReturnType<typeof eventSignature>,
  right: ReturnType<typeof eventSignature>,
) {
  const shared = [...left.terms].filter((term) => right.terms.has(term));
  return (
    shared.length >= 4 &&
    shared.length / Math.min(left.terms.size, right.terms.size) >= 0.5 &&
    shared.length / (left.terms.size + right.terms.size - shared.length) >= 0.3 &&
    shared.some((term) => left.names.has(term) && right.names.has(term))
  );
}
