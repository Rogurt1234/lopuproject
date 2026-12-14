import { createHash } from 'node:crypto';
import {
  normalizeTitle,
  trigrams,
  eventSignature,
  sameHeadlineEvent,
} from '../lib/news-normalization.js';
export type RankArticle = {
  id: string;
  sourceId: string;
  region?: string;
  title: string;
  summary: string;
  publishedAt: Date;
  category: string;
  topic: string | null;
  storyId: string | null;
  reEmittedAt?: Date | null;
  normalizedUrl?: string | null;
  source?: { name: string };
  firstSeenAt?: Date;
};
export type Suppression = { kind: string; value: string };
export const RANKING_POLICY = 'outlet-cap-2' as const;
export type RankingPolicy = 'source-cap-1' | typeof RANKING_POLICY;
export function matchesSuppression(article: RankArticle, filters: readonly Suppression[]) {
  const text = normalizeTitle(`${article.title} ${article.summary}`);
  return filters.some((filter) =>
    filter.kind === 'source'
      ? article.sourceId === filter.value
      : filter.kind === 'category'
        ? article.category === filter.value
        : text.includes(normalizeTitle(filter.value)),
  );
}
export function outletId(sourceId: string) {
  return sourceId === 'bbc-business'
    ? 'bbc'
    : sourceId === 'err-en' || sourceId === 'err-et' || sourceId === 'err-ru'
      ? 'err'
      : sourceId === 'postimees-ru'
        ? 'postimees'
        : sourceId === 'delfi-ru'
          ? 'delfi'
          : sourceId;
}
function headline(article: RankArticle) {
  const prefix = article.source?.name + ':';
  return normalizeTitle(
    prefix && article.title.startsWith(prefix) ? article.title.slice(prefix.length) : article.title,
  );
}
export function rankingScore(article: RankArticle, outlets: number, now = Date.now()) {
  const ageHours = Math.max(0, (now - article.publishedAt.getTime()) / 3600_000);
  const promotional =
    /\b(?:sponsored|advertorial|press release|paid content|partner content|buying guide|gift guide|best deals|on sale|i bought|we bought)\b|sisuturundus|pressiteade|partnerlugu|horoskoop|horoscope|how to buy/i.test(
      `${article.title} ${article.summary}`,
    );
  const penalty =
    (promotional ? 0.08 : 1) *
    (article.reEmittedAt && ageHours > 24 ? 0.25 : 1) *
    (article.publishedAt.getTime() > now + 10 * 60_000 ? 0.1 : 1);
  return Math.max(1, outlets) ** 2 * 2 ** (-ageHours / 6) * penalty;
}
export function rankArticles<T extends RankArticle>(
  articles: readonly T[],
  filters: readonly Suppression[] = [],
  options: {
    now?: number;
    explicitTopic?: boolean;
    boost?: (article: T) => number;
    priority?: (article: T) => number;
    regionBalance?: number;
    limit?: number;
    policy?: RankingPolicy;
  } = {},
) {
  const available = articles.filter(
    (article) =>
      !matchesSuppression(article, filters) &&
      (article.region === undefined ||
        ((options.regionBalance !== 0 || article.region === 'ee') &&
          (options.regionBalance !== 100 || article.region === 'world'))),
  );
  const groups = new Map<string, Set<string>>();
  for (const article of articles) {
    const key = article.storyId ?? headline(article);
    groups.set(key, new Set([...(groups.get(key) ?? []), outletId(article.sourceId)]));
  }
  const score = (article: T) =>
    rankingScore(
      article,
      groups.get(article.storyId ?? headline(article))?.size ?? 1,
      options.now,
    ) * (options.boost?.(article) ?? 1);
  const signatures = new Map(
    available.map((article) => [
      article.id,
      {
        title: headline(article),
        grams: trigrams(headline(article)),
        event: eventSignature(article.title),
      },
    ]),
  );
  function nearDuplicate(left: T, right: T) {
    const a = signatures.get(left.id)!,
      b = signatures.get(right.id)!;
    if (a.title === b.title) return true;
    if (
      Math.abs(left.publishedAt.getTime() - right.publishedAt.getTime()) <= 36 * 3600_000 &&
      left.category === right.category &&
      sameHeadlineEvent(a.event, b.event)
    )
      return true;
    if (
      Math.abs(left.publishedAt.getTime() - right.publishedAt.getTime()) > 48 * 3600_000 ||
      Math.min(a.grams.size, b.grams.size) / Math.max(a.grams.size, b.grams.size) <= 0.85
    )
      return false;
    let overlap = 0;
    for (const gram of a.grams) if (b.grams.has(gram)) overlap++;
    return overlap / (a.grams.size + b.grams.size - overlap) > 0.85;
  }
  const namedIndex = new Map<string, Set<string>>(),
    titleIndex = new Map<string, Set<string>>(),
    gramIndex = new Map<string, Set<string>>(),
    gramFrequency = new Map<string, number>();
  for (const signature of signatures.values())
    for (const gram of signature.grams) gramFrequency.set(gram, (gramFrequency.get(gram) ?? 0) + 1);
  for (const [id, signature] of signatures) {
    for (const name of signature.event.names) {
      if (!namedIndex.has(name)) namedIndex.set(name, new Set());
      namedIndex.get(name)!.add(id);
    }
    if (!titleIndex.has(signature.title)) titleIndex.set(signature.title, new Set());
    titleIndex.get(signature.title)!.add(id);
    const prefix = [...signature.grams]
      .sort((a, b) => gramFrequency.get(a)! - gramFrequency.get(b)! || a.localeCompare(b))
      .slice(0, Math.floor(signature.grams.size * 0.15) + 1);
    for (const gram of prefix) {
      if (!gramIndex.has(gram)) gramIndex.set(gram, new Set());
      gramIndex.get(gram)!.add(id);
    }
  }
  const candidates = available
    .map((article) => ({ article, score: score(article) }))
    .sort(
      (a, b) =>
        (options.priority?.(b.article) ?? -1) - (options.priority?.(a.article) ?? -1) ||
        b.score - a.score ||
        b.article.publishedAt.getTime() - a.article.publishedAt.getTime() ||
        (a.article.id < b.article.id ? 1 : -1),
    );
  const selected: T[] = [],
    sourceCounts = new Map<string, number>(),
    categoryCounts = new Map<string, number>(),
    topicCounts = new Map<string, number>(),
    seenClusters = new Set<string>(),
    seenUrls = new Set<string>(),
    duplicateIds = new Set<string>();
  const diversityKey = (article: T) =>
    options.policy === 'source-cap-1' ? article.sourceId : outletId(article.sourceId);
  while (candidates.length && selected.length < (options.limit ?? 5000)) {
    const eligible = ({ article }: (typeof candidates)[number]) => {
      if (
        (article.storyId && seenClusters.has(article.storyId)) ||
        (article.normalizedUrl && seenUrls.has(article.normalizedUrl))
      )
        return false;
      if (duplicateIds.has(article.id)) return false;
      if (selected.length < 20 && (sourceCounts.get(diversityKey(article)) ?? 0) >= 3) return false;
      if (
        selected.length >= 2 &&
        diversityKey(selected.at(-1)!) === diversityKey(article) &&
        diversityKey(selected.at(-2)!) === diversityKey(article)
      )
        return false;
      return (
        selected.length >= 10 ||
        options.explicitTopic ||
        ((categoryCounts.get(article.category) ?? 0) < 2 &&
          (topicCounts.get(article.topic ?? article.category) ?? 0) < 2)
      );
    };
    const desired =
      options.regionBalance === undefined
        ? null
        : Math.round(((selected.length + 1) * options.regionBalance) / 100) >
            selected.filter((a) => a.region === 'world').length
          ? 'world'
          : 'ee';
    let index =
      desired === null
        ? -1
        : candidates.findIndex(
            (c) => eligible(c) && 'region' in c.article && c.article.region === desired,
          );
    if (index < 0) index = candidates.findIndex(eligible);
    if (index < 0) break;
    const article = candidates.splice(index, 1)[0]!.article;
    selected.push(article);
    if (selected.length >= (options.limit ?? 5000)) break;
    const signature = signatures.get(article.id)!,
      possible = new Set(titleIndex.get(signature.title) ?? []);
    for (const name of signature.event.names)
      for (const id of namedIndex.get(name) ?? []) possible.add(id);
    for (const gram of signature.grams)
      for (const id of gramIndex.get(gram) ?? []) possible.add(id);
    for (const candidate of candidates)
      if (
        possible.has(candidate.article.id) &&
        !duplicateIds.has(candidate.article.id) &&
        nearDuplicate(article, candidate.article)
      )
        duplicateIds.add(candidate.article.id);
    sourceCounts.set(diversityKey(article), (sourceCounts.get(diversityKey(article)) ?? 0) + 1);
    categoryCounts.set(article.category, (categoryCounts.get(article.category) ?? 0) + 1);
    topicCounts.set(
      article.topic ?? article.category,
      (topicCounts.get(article.topic ?? article.category) ?? 0) + 1,
    );
    if (article.storyId) seenClusters.add(article.storyId);
    if (article.normalizedUrl) seenUrls.add(article.normalizedUrl);
  }
  return selected;
}
export function rankingFingerprint(
  query: object,
  userId?: string,
  filters: readonly Suppression[] = [],
) {
  return createHash('sha256')
    .update(
      JSON.stringify({
        policy: RANKING_POLICY,
        query,
        userId: userId ?? null,
        filters: [...filters].sort((a, b) => (a.kind + a.value).localeCompare(b.kind + b.value)),
      }),
    )
    .digest('hex');
}
