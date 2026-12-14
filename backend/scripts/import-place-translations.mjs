import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Unzip, UnzipInflate } from 'fflate';
const root = 'prisma/data/',
  countries = JSON.parse(await readFile(root + 'gazetteer-countries.json', 'utf8')),
  cities = JSON.parse(await readFile(root + 'gazetteer-cities.json', 'utf8'));
const ids = new Set(cities.map((c) => c.id)),
  names = new Map(),
  evidence = [];
async function response(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180000) });
      if (!r.ok) throw Error('HTTP ' + r.status);
      return r;
    } catch (e) {
      if (i === 2) throw e;
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
}
const cldrUrl =
  'https://raw.githubusercontent.com/unicode-org/cldr-json/main/cldr-json/cldr-localenames-full/main/ru/territories.json';
const cldrBytes = new Uint8Array(await (await response(cldrUrl)).arrayBuffer()),
  cldr = JSON.parse(new TextDecoder().decode(cldrBytes)).main.ru.localeDisplayNames.territories;
for (const c of countries) c.nameRu = cldr[c.iso2] ?? c.nameEn;
evidence.push({
  url: cldrUrl,
  license: 'Unicode-3.0',
  sha256: createHash('sha256').update(cldrBytes).digest('hex'),
});
const url = 'https://download.geonames.org/export/dump/alternateNamesV2.zip',
  r = await response(url),
  hash = createHash('sha256');
let bytes = 0,
  lines = 0,
  error;
const unzip = new Unzip((file) => {
  if (!file.name.endsWith('.txt')) return;
  const decoder = new TextDecoder();
  let pending = '';
  file.ondata = (err, data, final) => {
    if (err) {
      error = err;
      return;
    }
    pending += decoder.decode(data, { stream: !final });
    const rows = pending.split('\n');
    pending = final ? '' : rows.pop();
    for (const row of rows) {
      const a = row.split('\t');
      lines++;
      if (!ids.has(a[1]) || !['ru', 'et'].includes(a[2]) || a[6] === '1' || a[7] === '1' || a[9])
        continue;
      const key = a[1] + ':' + a[2],
        score = (a[4] === '1' ? 10 : 0) + (a[5] === '1' ? 1 : 0),
        old = names.get(key);
      if (!old || score > old.score) names.set(key, { name: a[3], score });
    }
  };
  file.start();
});
unzip.register(UnzipInflate);
for await (const chunk of r.body) {
  bytes += chunk.length;
  if (bytes > 500000000) throw Error('Translation archive exceeds limit');
  hash.update(chunk);
  unzip.push(chunk, false);
  if (error) throw error;
}
unzip.push(new Uint8Array(), true);
if (error) throw error;
if (lines < 100000 || names.size < 500) throw Error('Incomplete GeoNames translation reference');
let russian = 0,
  estonian = 0;
for (const c of cities) {
  c.nameRu = names.get(c.id + ':ru')?.name ?? c.name;
  if (c.nameRu !== c.name) russian++;
  if (c.nameEt === c.name && names.has(c.id + ':et')) {
    c.nameEt = names.get(c.id + ':et').name;
    estonian++;
  }
}
evidence.push({
  url,
  license: 'CC-BY-4.0',
  attribution: 'GeoNames',
  sha256: hash.digest('hex'),
  bytes,
  lines,
});
for (const [file, data] of [
  ['gazetteer-countries', countries],
  ['gazetteer-cities', cities],
  [
    'gazetteer-translations',
    {
      importedAt: new Date().toISOString(),
      evidence,
      countryCount: countries.length,
      cityCount: cities.length,
      russianNames: russian,
      additionalEstonianNames: estonian,
    },
  ],
])
  await writeFile(root + file + '.json', JSON.stringify(data, null, 2) + '\n');
console.log(
  JSON.stringify({
    countryCount: countries.length,
    cityCount: cities.length,
    russianNames: russian,
    additionalEstonianNames: estonian,
    bytes,
  }),
);
