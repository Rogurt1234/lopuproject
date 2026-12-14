import type { Article, NewsSource } from '@prisma/client';
import type { SummarySentence } from '../../api/summary-types.js';
import { outletId } from '../news-ranking.js';
import { UI_LOCALES } from '../../lib/ui-locale.js';
export type SummaryRow = Pick<
  Article,
  'id' | 'sourceId' | 'title' | 'summary' | 'url' | 'publishedAt'
> & { source: Pick<NewsSource, 'name' | 'language'> };
export type Candidate = { quote: SummarySentence; tokens: string[] };
const stopwords: Record<string, Set<string>> = {
  et: new Set(
    'aga ajal alla ehk ei ega et eest jaoks ja juba ka kas kes kui kuid kus kõik me meie mis mitte nad nagu nende ning nüüd oli olla on oma pärast pole sai samas see seda selle selles siis ta tema teha teised üle veel või välja üks'.split(
      ' ',
    ),
  ),
  en: new Set(
    'a about after again all also an and are as at be been before being between both but by can could did do does during each for from had has have he her here him his how i if in into is it its more most not of on one or other our out over said says she so some than that the their them then there these they this those through to under up us was we were what when where which who will with would you your'.split(
      ' ',
    ),
  ),
};
const segmenters = new Map(
  [...UI_LOCALES, 'und'].map((locale) => [
    locale,
    new Intl.Segmenter(locale, { granularity: 'sentence' }),
  ]),
);
export function sentenceCandidates(row: SummaryRow): Candidate[] {
  if (!row.summary || row.summary.length > 1500) return [];
  const originalLanguage = row.source.language.toLowerCase(),
    base = originalLanguage.split('-')[0]!,
    language =
      /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(originalLanguage) && originalLanguage.length <= 20
        ? originalLanguage
        : null,
    segmenter = segmenters.get(base) ?? segmenters.get('und')!,
    ignored = Object.hasOwn(stopwords, base) ? stopwords[base] : undefined,
    result: Candidate[] = [];
  for (const part of segmenter.segment(row.summary)) {
    const text = part.segment.trim(),
      start = part.index + part.segment.search(/\S/u),
      end = start + text.length;
    if (
      text.length < 40 ||
      text.length > 500 ||
      !/[.!?]["'»”’)\]]*$/u.test(text) ||
      /(?:\.{2,}|…)["'»”’)\]]*$/u.test(text) ||
      /<\/?[A-Za-z][^>]*>/u.test(text) ||
      /(?:^|[^\p{L}])(?:read more|continue reading|subscribe|sign up|loe edasi|telli uudis|читать далее|подписывайтесь)(?=$|[^\p{L}])/iu.test(
        text,
      )
    )
      continue;
    const words =
      text
        .normalize('NFKC')
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu) ?? [];
    if (words.length < 6) continue;
    const tokens = words.filter(
      (word) => (word.length > 1 || /\p{N}/u.test(word)) && !ignored?.has(word),
    );
    if (tokens.length < 3) continue;
    result.push({
      quote: {
        articleId: row.id,
        outletId: outletId(row.sourceId),
        sourceId: row.sourceId,
        sourceName: row.source.name,
        url: row.url,
        language,
        publishedAt: row.publishedAt.toISOString(),
        text,
        start,
        end,
      },
      tokens,
    });
  }
  return result;
}
export function candidatePool(rows: SummaryRow[]) {
  const groups = new Map<string, Candidate[]>();
  let selectionTruncated = false;
  for (const row of [...rows].sort(
    (a, b) => +b.publishedAt - +a.publishedAt || a.id.localeCompare(b.id),
  )) {
    for (const candidate of sentenceCandidates(row)) {
      const bucket = groups.get(candidate.quote.outletId) ?? [];
      if (bucket.length < 20) bucket.push(candidate);
      else selectionTruncated = true;
      groups.set(candidate.quote.outletId, bucket);
    }
  }
  const buckets = [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([, items]) => items),
    pool: Candidate[] = [];
  for (let index = 0; index < 20; index++)
    for (const bucket of buckets)
      if (bucket[index]) {
        if (pool.length < 400) pool.push(bucket[index]!);
        else selectionTruncated = true;
      }
  return { pool, candidateOutlets: groups.size, selectionTruncated };
}
