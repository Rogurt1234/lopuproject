import { unzipSync, strFromU8 } from 'fflate';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { fetchBytes, UpstreamError } from '../../lib/http.js';
import extras from '../../../prisma/data/country-extras.json' with { type: 'json' };
import { provider, sourceText } from './provider.js';
import { observationsSchema } from './hazards.js';
import { countryGeometry, severity, publicUrl } from './geo.js';
import type { Observation } from './store.js';
const fips = new Map(extras.filter((c) => c.fips).map((c) => [c.fips, c.iso2]));
export function parseGdelt(text: string) {
  return text
    .trim()
    .split(/\r?\n/)
    .flatMap((line) => {
      const row = line.split('\t'),
        root = Number(row[28]),
        iso2 = fips.get(row[53] ?? '');
      if (
        row.length < 61 ||
        !Number.isInteger(root) ||
        root < 14 ||
        root > 20 ||
        !iso2 ||
        !/^\d{14}$/.test(row[59] ?? '')
      )
        return [];
      const stamp = row[59]!,
        observedAt = new Date(
          `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(8, 10)}:${stamp.slice(10, 12)}:${stamp.slice(12, 14)}Z`,
        );
      if (!Number.isFinite(+observedAt)) return [];
      return [
        {
          id: row[0]!,
          iso2,
          day: observedAt.toISOString().slice(0, 10),
          rootCode: String(root),
          sourceUrl: publicUrl(row[60], 'https://www.gdeltproject.org/'),
          observedAt,
        },
      ];
    });
}
export async function conflict() {
  return provider('gdelt', 'layer:conflict', 900_000, observationsSchema.parse, async () => {
    const manifest = await sourceText('https://data.gdeltproject.org/gdeltv2/lastupdate.txt');
    let link = manifest
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/)[2])
      .find((url) => url?.endsWith('.export.CSV.zip'))
      ?.replace(/^http:/, 'https:');
    if (
      !link ||
      !/^https:\/\/data\.gdeltproject\.org\/gdeltv2\/\d{14}\.export\.CSV\.zip$/.test(link)
    )
      throw new Error('INVALID_GDELT_MANIFEST');
    const original = link;
    let bytes: Uint8Array | undefined;
    for (let attempt = 0; attempt <= 8; attempt++) {
      try {
        bytes = await fetchBytes(link);
        break;
      } catch (error) {
        if (!(error instanceof UpstreamError) || error.status !== 404 || attempt === 8) throw error;
        const digits = original.match(/\/(\d{14})\./)![1]!;
        const at = new Date(
          `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}T${digits.slice(8, 10)}:${digits.slice(10, 12)}:${digits.slice(12, 14)}Z`,
        );
        const previous = new Date(+at - (attempt + 1) * 900_000)
          .toISOString()
          .replace(/[-:T]/g, '')
          .slice(0, 14);
        link = original.replace(digits, previous);
      }
    }
    if (!bytes) throw new Error('GDELT_EXPORT_UNAVAILABLE');
    const archive = unzipSync(bytes);
    const file = Object.entries(archive).find(([name]) => name.endsWith('.CSV'));
    if (!file || file[1].length > 10_000_000) throw new Error('INVALID_GDELT_ARCHIVE');
    const rows = parseGdelt(strFromU8(file[1]));
    for (let i = 0; i < rows.length; i += 100)
      await databaseWrite(() =>
        db.$transaction(
          rows
            .slice(i, i + 100)
            .map((row) =>
              db.gdeltReport.upsert({ where: { id: row.id }, create: row, update: {} }),
            ),
        ),
      );
    const days = [...new Set(rows.map((row) => row.day))],
      observations: Observation[] = [];
    for (const day of days) {
      const reports = await db.gdeltReport.findMany({ where: { day } }),
        groups = new Map<string, typeof reports>();
      for (const report of reports)
        groups.set(report.iso2, [...(groups.get(report.iso2) ?? []), report]);
      for (const [iso2, items] of groups) {
        const geometry = countryGeometry(iso2);
        if (!geometry) continue;
        const headlines = await db.article.findMany({
          where: { publishedAt: { gte: new Date(day), lt: new Date(+new Date(day) + 86400_000) } },
          orderBy: { publishedAt: 'desc' },
          take: 1000,
          select: { id: true, title: true, url: true, countries: true },
        });
        const matches = headlines
          .filter(
            (article) =>
              /\bwar\b|conflict|attack|missile|protest|military|violence|sanction|sõda|sõja|rünnak|rakett|meeleavaldus|sanktsioo/i.test(
                article.title,
              ) &&
              Array.isArray(article.countries) &&
              article.countries.some(
                (tag) =>
                  typeof tag === 'object' && tag !== null && 'iso2' in tag && tag.iso2 === iso2,
              ),
          )
          .slice(0, 5);
        const top = matches.length
          ? matches.map((article) => ({
              title: article.title,
              url: article.url,
              articleId: article.id,
            }))
          : items
              .slice(0, 5)
              .map((item) => ({ title: null, url: item.sourceUrl, articleId: null }));
        const end = new Date(+new Date(day) + 86400_000),
          updatedAt = new Date(Math.max(...items.map((item) => +item.observedAt)));
        observations.push({
          externalId: `${iso2}:${day}`,
          title: `${iso2}: ${items.length} GDELT conflict-related reports`,
          geometry,
          severity: severity(20 * Math.log10(1 + items.length)),
          startedAt: new Date(day),
          endedAt: end,
          updatedAt,
          expiresAt: end,
          source: 'gdelt',
          sourceUrl: 'https://www.gdeltproject.org/',
          countries: [iso2],
          data: {
            iso2,
            date: day,
            eventCount: items.length,
            topHeadlines: top,
            sampled: true,
            aggregate: 'country-day',
            exportFile: link,
          },
        });
      }
    }
    return observations;
  });
}
