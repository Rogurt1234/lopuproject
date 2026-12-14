import { createHash } from 'node:crypto';
import {
  classifierPayload,
  type ClassifierPayload,
  type ClassifierKind,
} from '../../api/classifier-types.js';
import { NEWS_STOPWORDS } from '../../lib/news-text.js';
import { GEOTAG_VERSION } from '../geotagging.js';

export const baselineVersion = (kind: ClassifierKind) =>
  kind === 'category' ? 'editorial-1' : 'geotag-' + GEOTAG_VERSION;
export const classifierVersion = (payload: ClassifierPayload, corpusHash: string) =>
  payload.kind +
  '-' +
  createHash('sha256')
    .update(JSON.stringify([payload, corpusHash]))
    .digest('hex')
    .slice(0, 40);
export type ClassifierFeatures = {
  language: string;
  title: string;
  summary: string;
  baselineLabel: string;
  baselineConfidence: number;
  allowedLabels: readonly string[];
};
export type ReviewedExample = ClassifierFeatures & {
  id: string;
  group: string;
  updatedAt: Date;
  label: string;
  contentHash: string;
};
export function classifierLanguage(value: string) {
  const language = value.trim().toLowerCase().split('-')[0];
  return language === 'et' || language === 'en' || language === 'ru' ? language : null;
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
function tokens(text: string) {
  return (
    text
      .normalize('NFKC')
      .toLocaleLowerCase('et')
      .match(/[\p{L}\p{M}]+/gu) ?? []
  ).filter((word) => word.length >= 2 && word.length <= 40 && !NEWS_STOPWORDS.has(word));
}
export function contextPhrases(title: string, summary: string) {
  const result = new Map<string, { terms: string[]; weight: number }>();
  for (const [text, weight, limit] of [
    [title.slice(0, 500), 2, 128],
    [summary.slice(0, 500), 1, 64],
  ] as const) {
    const words = tokens(text);
    let kept = 0;
    for (let n = 3; n >= 2; n--)
      for (let i = 0; i + n <= words.length && kept < limit; i++) {
        const terms = words.slice(i, i + n),
          key = JSON.stringify(terms);
        if (!result.has(key)) {
          result.set(key, { terms, weight });
          kept++;
        }
      }
  }
  return result;
}
export function learnRules(
  rows: readonly ReviewedExample[],
  kind: ClassifierKind,
  origin: 'real' | 'fixture',
): ClassifierPayload {
  const features = new Map<
    string,
    { language: 'et' | 'en' | 'ru'; terms: string[]; labels: Map<string, Set<string>> }
  >();
  for (const row of rows) {
    const language = classifierLanguage(row.language);
    if (!language) continue;
    for (const [key, phrase] of contextPhrases(row.title, row.summary)) {
      const token = language + ':' + key,
        entry = features.get(token) ?? {
          language,
          terms: phrase.terms,
          labels: new Map<string, Set<string>>(),
        };
      const groups = entry.labels.get(row.label) ?? new Set<string>();
      groups.add(row.group);
      entry.labels.set(row.label, groups);
      features.set(token, entry);
    }
  }
  const rules = [...features.values()]
    .flatMap((entry) => {
      const ranked = [...entry.labels]
          .map(([label, groups]) => ({ label, support: groups.size }))
          .sort((a, b) => b.support - a.support || compare(a.label, b.label)),
        first = ranked[0]!,
        total = ranked.reduce((n, r) => n + r.support, 0),
        purity = first.support / total;
      if (first.support < 3 || purity < 0.9 || ranked[1]?.support === first.support) return [];
      return [
        {
          language: entry.language,
          terms: entry.terms,
          label: first.label,
          support: first.support,
          purity,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.purity - a.purity ||
        b.support - a.support ||
        b.terms.length - a.terms.length ||
        compare(JSON.stringify(a), JSON.stringify(b)),
    )
    .slice(0, 256);
  return classifierPayload.parse({
    version: 1,
    learner: 'feedback-rules-1',
    origin,
    kind,
    baselineVersion: baselineVersion(kind),
    rules,
  });
}
export function predictClassifier(features: ClassifierFeatures, model: ClassifierPayload) {
  const language = classifierLanguage(features.language),
    fallback = { label: features.baselineLabel, applied: false };
  if (!language || features.baselineConfidence >= (model.kind === 'category' ? 0.8 : 0.85))
    return fallback;
  const phrases = contextPhrases(features.title, features.summary),
    votes = new Map<string, { score: number; matches: number; words: Set<string> }>();
  for (const rule of model.rules) {
    const match = rule.language === language ? phrases.get(JSON.stringify(rule.terms)) : undefined;
    if (!match || !features.allowedLabels.includes(rule.label)) continue;
    const vote = votes.get(rule.label) ?? { score: 0, matches: 0, words: new Set<string>() };
    vote.score += match.weight * rule.purity * Math.log1p(rule.support);
    vote.matches++;
    for (const word of rule.terms) vote.words.add(word);
    votes.set(rule.label, vote);
  }
  const ranked = [...votes].sort((a, b) => b[1].score - a[1].score || compare(a[0], b[0])),
    best = ranked[0];
  if (
    !best ||
    best[1].matches < 2 ||
    best[1].words.size < 3 ||
    (ranked[1] && best[1].score < ranked[1][1].score * 1.2) ||
    best[0] === features.baselineLabel
  )
    return fallback;
  return { label: best[0], applied: true };
}
