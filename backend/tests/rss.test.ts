import { describe, it, expect } from 'vitest';
import {
  canonicalUrl,
  deduplicateArticles,
  parseFeed,
  type NewsCandidate,
  textOnly,
} from '../src/services/news.js';
const article = (guid: string, url: string): NewsCandidate => ({
  guid,
  url,
  title: 'A title ' + guid,
  summary: 'Summary',
  imageUrl: null,
  topic: null,
  publishedAt: new Date('2026-11-29T10:00:00Z'),
});
describe('RSS normalization and deduplication', () => {
  it('returns plain Unicode text rather than HTML entity sequences', () => {
    expect(textOnly('S&amp;P &quot;Eesti&quot; &#245;unad')).toBe('S&P "Eesti" õunad');
    expect(textOnly('&lt;script&gt;alert(1)&lt;/script&gt;<b>Safe &amp; sound</b>')).toBe(
      'Safe & sound',
    );
  });
  it('deduplicates by guid or canonical URL', () => {
    const rows = [
      article('a', 'https://example.com/a?utm_source=rss'),
      article('b', 'https://example.com/a'),
      article('a', 'https://example.com/other'),
      article('c', 'https://example.com/c'),
    ];
    expect(deduplicateArticles(rows).map((row) => row.guid)).toEqual(['a', 'c']);
  });
  it('preserves meaningful query parameters', () => {
    expect(canonicalUrl('https://example.com/?b=2&id=7&utm_source=x#top')).toBe(
      'https://example.com/?b=2&id=7',
    );
  });
  it('strips markup and scripts and ignores invalid links or dates', async () => {
    const xml =
      '<rss version="2.0"><channel><title>Test</title><item><title>Science news</title><link>https://example.com/a</link><guid>1</guid><pubDate>Sun, 29 Nov 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>Clean <b>summary</b></p><script>alert(1)</script>]]></description></item><item><title>Bad</title><link>javascript:alert(1)</link></item></channel></rss>';
    const result = await parseFeed(xml, 'test');
    expect(result).toHaveLength(1);
    expect(result[0]!.summary).toBe('Clean summary');
    expect(result[0]!.topic).toBe('science');
  });
  it('rejects entity declarations', async () => {
    await expect(
      parseFeed('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss/>', 'test'),
    ).rejects.toThrow();
  });
  it('accepts categories with XML attributes used by Postimees', async () => {
    const xml =
      '<rss version="2.0"><channel><title>Test</title><item><title>Report</title><link>https://example.com/report</link><pubDate>Sun, 29 Nov 2026 10:00:00 GMT</pubDate><category domain="https://example.com">Majandus</category></item></channel></rss>';
    expect((await parseFeed(xml, 'postimees'))[0]!.topic).toBe('business');
  });
});
