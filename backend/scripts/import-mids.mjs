import { readFile, writeFile } from 'node:fs/promises';
import { decodeHTML } from 'entities';
const url = 'https://www.itu.int/gladapp/Allocation/MIDs',
  response = await fetch(url, { signal: AbortSignal.timeout(15000) });
if (!response.ok) throw new Error(`ITU HTTP ${response.status}`);
const html = await response.text(),
  countries = JSON.parse(await readFile('prisma/data/gazetteer-countries.json', 'utf8')),
  norm = (s) =>
    s
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .replace(/[^a-z ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  result = {};
const aliases = {
  'United Kingdom of Great Britain and Northern Ireland': 'GB',
  'United States of America': 'US',
  'Russian Federation': 'RU',
  'Republic of Türkiye': 'TR',
  'Iran (Islamic Republic of)': 'IR',
  'Korea (Republic of)': 'KR',
  'Democratic People’s Republic of Korea': 'KP',
  'Bolivia (Plurinational State of)': 'BO',
  'Venezuela (Bolivarian Republic of)': 'VE',
  'United Republic of Tanzania': 'TZ',
  'Viet Nam': 'VN',
  'Lao People’s Democratic Republic': 'LA',
};
for (const row of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
  const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
    decodeHTML(m[1].replace(/<[^>]*>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim(),
  );
  if (cells.length < 2) continue;
  const mids = cells[0].match(/\b[2-7]\d{2}\b/g);
  if (!mids) continue;
  const name = cells[1],
    iso =
      aliases[name] ??
      countries.find((c) => [c.nameEn, ...c.aliases].some((a) => norm(a) === norm(name)))?.iso2 ??
      null;
  for (const mid of mids) result[mid] = { iso2: iso, name };
}
if (Object.keys(result).length < 250) throw new Error('Incomplete ITU MID table');
await writeFile(
  'prisma/data/maritime-mids.json',
  JSON.stringify(
    { sourceUrl: url, verifiedAt: new Date().toISOString(), allocations: result },
    null,
    2,
  ) + '\n',
);
console.log(
  Object.keys(result).length,
  'MIDs;',
  Object.values(result).filter((r) => r.iso2 === null).length,
  'unmatched administrations (kept null, never guessed)',
);
