import { it, expect } from 'vitest';
import fixture from './fixtures/v10-feed-dates.json' with { type: 'json' };
import {
  publicationDate,
  mergePublication,
  SOURCE_TIMEZONES,
} from '../src/lib/publication-date.js';
import { parseFeed } from '../src/services/news.js';
const firstSeenAt = new Date('2026-12-01T18:00:00Z');
for (const source of fixture.sources)
  it('parses captured date formats from ' + source.source, () => {
    expect(source.dates.length).toBeGreaterThan(0);
    for (const row of source.dates) {
      const date = row as {
        pubDate?: string;
        published?: string;
        dcDate?: string;
        updated?: string;
        isoDate?: string;
      };
      const result = publicationDate(
        [date.pubDate, date.published, date.dcDate, date.updated],
        SOURCE_TIMEZONES[source.source] ?? 'UTC',
        firstSeenAt,
      );
      expect(result.publishedAtEstimated).toBe(false);
      expect(result.publishedAt.toISOString()).toBe(date.isoDate);
    }
  });
it('uses source-local time for RFC and ISO dates without a zone, including DST', () => {
  expect(
    publicationDate(
      ['Tue, 01 Dec 2026 10:00:00'],
      'Europe/Tallinn',
      firstSeenAt,
    ).publishedAt.toISOString(),
  ).toBe('2026-12-01T08:00:00.000Z');
  expect(
    publicationDate(
      ['2026-07-01T10:00:00'],
      'Europe/Tallinn',
      firstSeenAt,
    ).publishedAt.toISOString(),
  ).toBe('2026-07-01T07:00:00.000Z');
  expect(
    publicationDate(
      ['Tue, 01 Dec 2026 10:00:00 +0530'],
      'Asia/Kolkata',
      firstSeenAt,
    ).publishedAt.toISOString(),
  ).toBe('2026-12-01T04:30:00.000Z');
});
it('uses first seen only as an explicit estimate and never replaces an old publication with fetch time', () => {
  const estimate = publicationDate(['invalid', undefined], 'Europe/Tallinn', firstSeenAt);
  expect(estimate).toEqual({ publishedAt: firstSeenAt, publishedAtEstimated: true });
  const old = {
    publishedAt: new Date('2026-11-30T10:00:00Z'),
    publishedAtEstimated: false,
    firstSeenAt,
  };
  expect(mergePublication(old, estimate).publishedAt).toEqual(old.publishedAt);
  expect(
    mergePublication(old, {
      publishedAt: new Date('2026-12-01T15:00:00Z'),
      publishedAtEstimated: false,
    }).publishedAt,
  ).toEqual(old.publishedAt);
  const stored = { ...estimate, firstSeenAt };
  expect(
    mergePublication(stored, {
      publishedAt: new Date('2026-12-02T10:00:00Z'),
      publishedAtEstimated: true,
    }),
  ).toEqual(estimate);
  expect(
    mergePublication(stored, { publishedAt: old.publishedAt, publishedAtEstimated: false }),
  ).toEqual({ publishedAt: old.publishedAt, publishedAtEstimated: false });
});
it('parses Dublin Core and Atom publication before updates, and keeps missing-date articles', async () => {
  const rss =
    '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>News</title><item><title>A report</title><link>https://news.test/1</link><dc:date>2026-12-01T12:15:00+02:00</dc:date></item><item><title>Another report</title><link>https://news.test/2</link></item></channel></rss>';
  const rows = await parseFeed(rss, 'err-et', { firstSeenAt });
  expect(rows[0]!.publishedAt.toISOString()).toBe('2026-12-01T10:15:00.000Z');
  expect(rows[0]!.publishedAtEstimated).toBe(false);
  expect(rows[1]!.publishedAt).toEqual(firstSeenAt);
  expect(rows[1]!.publishedAtEstimated).toBe(true);
  const atom =
    '<feed xmlns="http://www.w3.org/2005/Atom"><title>News</title><entry><id>one</id><title>Publication timing</title><link href="https://news.test/3"/><published>2026-11-30T10:00:00Z</published><updated>2026-12-01T17:01:00Z</updated></entry></feed>';
  expect((await parseFeed(atom, 'verge'))[0]!.publishedAt.toISOString()).toBe(
    '2026-11-30T10:00:00.000Z',
  );
});
