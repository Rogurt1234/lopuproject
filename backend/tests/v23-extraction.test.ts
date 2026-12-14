import { expect, it } from 'vitest';
import { buildStorySummary } from '../src/services/story-summary/extract.js';
import {
  candidatePool,
  sentenceCandidates,
  type SummaryRow,
} from '../src/services/story-summary/candidates.js';
import { storySummaryResponse, storySummaryCache } from '../src/api/summary-types.js';
import { storySummaryEndpoints } from '../src/api/v23-summary.js';
import fixture from '../tests/mocks/data/v23-summary.json' with { type: 'json' };
const instant = new Date(fixture.summary.updatedAt);
const rows: SummaryRow[] = fixture.articles.map((row) => ({
  id: row.id,
  sourceId: row.sourceId,
  title: row.title,
  url: row.url,
  summary: row.summary,
  publishedAt: new Date(row.publishedAt),
  source: { name: row.sourceName, language: row.language },
}));
const sample = (
  id: string,
  summary = 'The harbour opened three sheltered waiting rooms after the safety inspection.',
): SummaryRow => ({
  id,
  sourceId: 'outlet-' + id,
  title: fixture.summary.title,
  url: 'https://example.invalid/' + id,
  summary,
  publishedAt: instant,
  source: { name: 'Example ' + id, language: 'en' },
});
it('validates every contract-first mock and reproduces its exact source-linked available selection', () => {
  for (const value of [
    fixture.summary,
    fixture.stale,
    fixture.insufficientOutlets,
    fixture.insufficientText,
  ])
    storySummaryResponse.parse(value);
  storySummaryEndpoints[1]!.response!.parse(fixture.device);
  expect(buildStorySummary(fixture.summary.storyId, rows, instant).data).toEqual(fixture.summary);
});
it.each([
  { language: 'et', text: 'Sadama reisiterminal avati reedel pärast hommikust ohutuskontrolli.' },
  {
    language: 'ru',
    text: 'Порт открыл пассажирский терминал в пятницу после проверки безопасности.',
  },
])('preserves exact $language quotations without translating them', ({ language, text }) => {
  const row = sample(language, text);
  row.source.language = language;
  const quote = sentenceCandidates(row)[0]!.quote;
  expect(quote).toMatchObject({ language, text });
  expect(row.summary.slice(quote.start, quote.end)).toBe(text);
});
it('rejects a broad-topic cluster when the latest headline describes a different development', () => {
  const broad = rows.map((row, i) =>
    i === 2
      ? { ...row, title: 'Tartu council approves housing budget after a disputed election review' }
      : row,
  );
  expect(buildStorySummary('story', broad).data).toMatchObject({
    outletCount: 3,
    candidateOutlets: 1,
    available: false,
    reason: 'INSUFFICIENT_SOURCE_TEXT',
    sentences: [],
    text: '',
  });
});
it('cannot create headline cohesion from background words in an unrelated summary', () => {
  const broad = rows.map((row, i) =>
    i === 2
      ? row
      : {
          ...row,
          title: 'Tartu council approves housing budget after a disputed election review',
          summary: row.summary + ' ' + rows[2]!.title + '.',
        },
  );
  expect(buildStorySummary('story', broad).data).toMatchObject({
    candidateOutlets: 1,
    available: false,
    sentences: [],
  });
});
it('retains directly matching headline variants instead of requiring exact wording', () => {
  const variants = rows.map((row, i) =>
    i === 0 ? { ...row, title: row.title.replace('after', 'following') } : row,
  );
  expect(buildStorySummary('story', variants).data).toMatchObject({
    available: true,
    selectedOutlets: 3,
  });
});
it.each(rows)(
  'quotes $source.language unchanged with exact source id, original language and UTF-16 offsets',
  (row) => {
    const quote = sentenceCandidates(row)[0]!.quote;
    expect(quote.text).toBe(row.summary.slice(quote.start, quote.end));
    expect(quote).toMatchObject({
      articleId: row.id,
      url: row.url,
      language: row.source.language,
      sourceName: row.source.name,
    });
  },
);
it('preserves Unicode, whitespace offsets, decimals and source punctuation exactly', () => {
  const row = sample(
      'unicode',
      '  🚢 The inspection measured 2.5 metres of water beside the harbour entrance.  ',
    ),
    quote = sentenceCandidates(row)[0]!.quote;
  expect(quote.start).toBe(2);
  expect(quote.end - quote.start).toBe(quote.text.length);
  expect(quote.text).toContain('🚢');
  expect(quote.text).toContain('2.5');
  expect(row.summary.slice(quote.start, quote.end)).toBe(quote.text);
});
it.each([
  'Too short.',
  'The entire harbour inspection remains unfinished without any sentence terminator',
  'The harbour inspection delayed ferry departures through the entire morning...',
  'The harbour inspection delayed ferry departures through the entire morning…',
  'The <b>harbour</b> inspection delayed ferry departures through the entire morning.',
  'Read more about the harbour inspection in the full article on our website.',
  'Подписывайтесь на нашу рассылку для получения последних новостей этого региона.',
  'Loe edasi sadama ülevaatuse kohta meie veebilehel avaldatud pikemast artiklist.',
])('does not turn incomplete/unsafe/boilerplate snippets into a sentence: %s', (summary) => {
  expect(sentenceCandidates(sample('bad', summary))).toEqual([]);
});
it('omits oversized source snippets instead of cutting or rewriting them', () => {
  expect(
    sentenceCandidates(sample('long', 'The harbour ' + 'inspection '.repeat(150) + '.')),
  ).toEqual([]);
  expect(
    sentenceCandidates(sample('long-sentence', 'The harbour ' + 'inspection '.repeat(50) + '.')),
  ).toEqual([]);
});
it.each(['constructor', '__proto__', 'et_invalid'])(
  'treats malformed language metadata safely: %s',
  (language) => {
    const row = sample('unknown');
    row.source.language = language;
    expect(sentenceCandidates(row)[0]!.quote.language).toBeNull();
  },
);
it('requires three canonical outlets rather than three language editions', () => {
  const editions = rows.map((row, i) => ({ ...row, sourceId: ['err-et', 'err-en', 'err-ru'][i]! })),
    result = buildStorySummary('story', editions).data;
  expect(result).toMatchObject({
    outletCount: 1,
    available: false,
    reason: 'INSUFFICIENT_OUTLETS',
    sentences: [],
    text: '',
  });
});
it('uses two distinct source sentences when the third outlet has no usable summary', () => {
  const result = buildStorySummary(
    'story',
    rows.map((row, i) => ({ ...row, summary: i === 2 ? '' : row.summary })),
  ).data;
  expect(result).toMatchObject({
    outletCount: 3,
    candidateOutlets: 2,
    selectedOutlets: 2,
    available: true,
  });
});
it('never invents multi-source text from one usable outlet or repeated syndication', () => {
  const one = rows.map((row, i) => ({ ...row, summary: i === 0 ? row.summary : '' }));
  expect(buildStorySummary('story', one).data).toMatchObject({
    available: false,
    reason: 'INSUFFICIENT_SOURCE_TEXT',
    sentences: [],
    text: '',
  });
  const identical = rows.map((row) => ({
    ...row,
    summary: sample('a').summary,
    source: { ...row.source, language: 'en' },
  }));
  expect(buildStorySummary('story', identical).data).toMatchObject({
    candidateOutlets: 3,
    available: false,
    sentences: [],
  });
});
it('selects a repeated English report once while retaining a distinct report from another outlet', () => {
  const a = sample('a'),
    b = sample('b'),
    c = sample(
      'c',
      'Rescue workers checked the northern pier and found no damage to its concrete supports.',
    );
  const result = buildStorySummary('story', [a, b, c]).data;
  expect(result).toMatchObject({ available: true, selectedOutlets: 2 });
  expect(result.sentences.filter((row) => row.text === a.summary)).toHaveLength(1);
  expect(result.sentences.some((row) => row.articleId === 'c')).toBe(true);
});
it('gives each canonical outlet at most one quote even during a publisher flood', () => {
  const flood = Array.from({ length: 35 }, (_, i) => ({
    ...sample('flood-' + i),
    sourceId: rows[0]!.sourceId,
  }));
  const result = buildStorySummary('story', [...rows, ...flood]).data;
  expect(result.available).toBe(true);
  expect(new Set(result.sentences.map((row) => row.outletId)).size).toBe(result.sentences.length);
  expect(result.selectionTruncated).toBe(true);
});
it('bounds candidate sampling fairly while preserving every outlet and explicit truncation', () => {
  const data = Array.from({ length: 25 }, (_, outlet) =>
      Array.from({ length: 21 }, (_, i) => ({
        ...sample('item-' + outlet + '-' + i),
        sourceId: 'outlet-' + outlet,
      })),
    ).flat(),
    result = candidatePool(data),
    counts = new Map<string, number>();
  expect(result.pool).toHaveLength(400);
  expect(result.candidateOutlets).toBe(25);
  expect(result.selectionTruncated).toBe(true);
  for (const item of result.pool)
    counts.set(item.quote.outletId, (counts.get(item.quote.outletId) ?? 0) + 1);
  expect(counts.size).toBe(25);
  expect(new Set(counts.values())).toEqual(new Set([16]));
});
it('does not count normalized duplicate links twice and preserves every observation id for safety guards', () => {
  const alias = {
    ...rows[0]!,
    id: 'alias',
    url: rows[0]!.url + '?utm_source=alias',
    publishedAt: new Date(+rows[0]!.publishedAt + 1000),
  };
  const result = buildStorySummary('story', [...rows, alias]);
  expect(result.data.outletCount).toBe(3);
  expect(result.articleIds).toContain('alias');
  expect(result.data.sentences.some((row) => row.articleId === 'alias')).toBe(false);
});
it('is deterministic under input permutation and returns the selection in source chronology', () => {
  const first = buildStorySummary('story', rows, instant).data;
  expect(buildStorySummary('story', [...rows].reverse(), instant).data).toEqual(first);
  expect(first.sentences.map((row) => row.publishedAt)).toEqual(
    [...first.sentences.map((row) => row.publishedAt)].sort(),
  );
});
it.each(['javascript:alert(1)', 'file:///secret', 'https://user:pass@example.com/'])(
  'ignores unsafe links without fetching them: %s',
  (url) => {
    const result = buildStorySummary(
      'story',
      rows.map((row, i) => (i === 0 ? { ...row, url } : row)),
    ).data;
    expect(result.outletCount).toBe(2);
    expect(result.available).toBe(false);
  },
);
it('rejects empty or oversized datasets rather than fabricating a full-cluster summary', () => {
  expect(() => buildStorySummary('story', [])).toThrow('not found');
  expect(() => buildStorySummary('story', Array(5001).fill(sample('a')))).toThrow('capacity');
  expect(() =>
    buildStorySummary(
      'story',
      Array.from({ length: 101 }, (_, i) => sample(String(i))),
    ),
  ).toThrow('capacity');
});
it('rejects invented text, incorrect source offsets, repeated outlets and missing content snapshots', () => {
  expect(
    storySummaryResponse.safeParse({ ...fixture.summary, text: 'Invented report.' }).success,
  ).toBe(false);
  expect(
    storySummaryResponse.safeParse({
      ...fixture.summary,
      sentences: fixture.summary.sentences.map((row) => ({ ...row, outletId: 'same' })),
    }).success,
  ).toBe(false);
  expect(
    storySummaryResponse.safeParse({
      ...fixture.summary,
      sentences: fixture.summary.sentences.map((row) => ({ ...row, end: row.end + 1 })),
    }).success,
  ).toBe(false);
  expect(
    storySummaryCache.safeParse({
      origin: 'real',
      data: fixture.summary,
      articleIds: rows.map((row) => row.id),
      snapshots: [],
    }).success,
  ).toBe(false);
});
