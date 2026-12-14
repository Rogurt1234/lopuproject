import { expect, it } from 'vitest';
import { buildCoverage, type CoverageRow } from '../src/services/story-coverage/rank.js';
import {
  publisherRegion,
  coverageRegionReference,
} from '../src/services/story-coverage/regions.js';
import { coverageResponse, coverageReference } from '../src/api/coverage-types.js';
import { coverageEndpoints } from '../src/api/v22-coverage.js';
import fixture from '../tests/mocks/data/v22-coverage.json' with { type: 'json' };
const instant = new Date('2026-12-03T09:00:00Z');
function article(id: string, sourceId = 'err-et', countryIso2: string | null = 'EE'): CoverageRow {
  return {
    id,
    sourceId,
    title: 'The sea is calm: ' + id,
    url: 'https://example.invalid/' + id,
    publishedAt: instant,
    publishedAtEstimated: false,
    firstSeenAt: instant,
    source: { name: sourceId, language: 'et', countryIso2 },
  };
}
it('validates every contract-first fixture, including the complete derived reference', () => {
  coverageResponse.parse(fixture.coverage);
  coverageResponse.parse(fixture.stale);
  coverageEndpoints[1]!.response!.parse(fixture.device);
  coverageReference.parse(fixture.reference);
  expect(coverageRegionReference()).toEqual(fixture.reference);
  const rows = fixture.coverage.outlets.flatMap((outlet) =>
    outlet.headlines.map((row) => ({
      id: row.articleId,
      sourceId: row.sourceId,
      title: row.title,
      url: row.url,
      publishedAt: new Date(row.publishedAt),
      publishedAtEstimated: row.publishedAtEstimated,
      firstSeenAt: new Date(row.firstSeenAt),
      source: { name: row.sourceName, language: row.language!, countryIso2: outlet.countryIso2 },
    })),
  );
  expect(
    buildCoverage(fixture.coverage.storyId, rows, new Date(fixture.coverage.updatedAt)).data,
  ).toEqual(fixture.coverage);
});
it('counts canonical outlets once across language editions and BBC sections', () => {
  const rows = [
    'err-et',
    'err-en',
    'err-ru',
    'postimees',
    'postimees-ru',
    'delfi',
    'delfi-ru',
    'bbc',
    'bbc-business',
  ].map((source, i) => article(String(i), source));
  const { data } = buildCoverage('story', rows);
  expect(data.outletCount).toBe(4);
  expect(data.articleCount).toBe(9);
  expect(data.outlets.find((row) => row.id === 'err')!.sourceIds).toEqual([
    'err-en',
    'err-et',
    'err-ru',
  ]);
});
it('deduplicates normalized URLs but retains every edition observation and country conflict', () => {
  const first = article('a'),
    alias = article('b', 'err-en', 'GB');
  first.publishedAt = new Date(+instant - 120000);
  alias.url = first.url + '?utm_source=news#top';
  alias.firstSeenAt = new Date(+instant - 360000);
  const built = buildCoverage('story', [alias, first]),
    outlet = built.data.outlets[0]!;
  expect(built.data.articleCount).toBe(1);
  expect(outlet.sourceIds).toEqual(['err-en', 'err-et']);
  expect(outlet.firstObservedAt).toBe(alias.firstSeenAt.toISOString());
  expect(outlet.headlines[0]!.firstSeenAt).toBe(first.firstSeenAt.toISOString());
  expect(outlet).toMatchObject({ countryIso2: null, region: 'unknown' });
  expect(built.articleIds.sort()).toEqual(['a', 'b']);
});
it('retains identical links at genuinely different outlets', () => {
  const a = article('a'),
    b = article('b', 'bbc', 'GB');
  b.url = a.url;
  expect(buildCoverage('story', [a, b]).data).toMatchObject({ outletCount: 2, articleCount: 2 });
});
it.each([
  [['EE'], 'EE', 'estonia'],
  [['FI'], 'FI', 'europe'],
  [['US'], 'US', 'americas'],
  [['AR'], 'AR', 'americas'],
  [['JP'], 'JP', 'asia'],
  [['ZA'], 'ZA', 'africa'],
  [['AU'], 'AU', 'oceania'],
  [['AQ'], 'AQ', 'antarctica'],
  [[null], null, 'unknown'],
  [['ZZ'], null, 'unknown'],
  [['EE', null], null, 'unknown'],
  [['EE', 'FI'], null, 'unknown'],
] as const)('uses only recorded, consistent geography: %j', (values, countryIso2, region) => {
  expect(publisherRegion(values)).toEqual({ countryIso2, region });
});
it('maps all 250 countries once without inferring geography from language or story text', () => {
  const reference = coverageRegionReference();
  expect(new Set(reference.mappings.map((row) => row.iso2)).size).toBe(250);
  expect(reference.mappings.every((row) => publisherRegion([row.iso2]).region !== 'unknown')).toBe(
    true,
  );
  const row = article('a', 'unknown', null);
  row.title = 'Tallinn Estonia news';
  row.source.language = 'et';
  expect(buildCoverage('story', [row]).data.outlets[0]).toMatchObject({
    region: 'unknown',
    countryIso2: null,
  });
});
it('orders ties deterministically, preserves estimated dates and bounds displayed headlines only', () => {
  const rows = Array.from({ length: 14 }, (_, i) => article('item-' + String(i).padStart(2, '0')));
  rows[0]!.publishedAtEstimated = true;
  const { data } = buildCoverage('story', rows.reverse()),
    outlet = data.outlets[0]!;
  expect(data.title).toBe('The sea is calm: item-13');
  expect(outlet).toMatchObject({
    articleCount: 14,
    headlinesTruncated: true,
    firstReportedEstimated: true,
  });
  expect(outlet.headlines.map((row) => row.articleId)).toEqual(
    Array.from({ length: 10 }, (_, i) => 'item-' + String(i).padStart(2, '0')),
  );
  expect(data.regions.reduce((sum, row) => sum + row.outletCount, 0)).toBe(data.outletCount);
});
it.each(['javascript:alert(1)', 'file:///secret', 'https://user:pass@example.com', 'invalid'])(
  'omits unsafe links: %s',
  (url) => {
    const row = article('unsafe');
    row.url = url;
    expect(buildCoverage('story', [row, article('safe')]).data.articleCount).toBe(1);
  },
);
it('never returns invented empty coverage or truncated full-dataset counts', () => {
  expect(() => buildCoverage('story', [])).toThrow('not found');
  expect(() =>
    buildCoverage(
      'story',
      Array.from({ length: 101 }, (_, i) => article(String(i), 'outlet-' + i)),
    ),
  ).toThrow('capacity');
  expect(() => buildCoverage('story', Array(5001).fill(article('a')))).toThrow('capacity');
});
