import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const downloads = [
  [
    'boundaries',
    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson',
  ],
  ['countries', 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json'],
  ['geonames', 'https://download.geonames.org/export/dump/countryInfo.txt'],
];
const data = {},
  sources = [];
for (const [id, url] of downloads) {
  let text;
  for (let attempt = 0; attempt < 3; attempt++)
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`${id}: HTTP ${response.status}`);
      text = await response.text();
      break;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
  data[id] = text;
  sources.push({ id, url, sha256: createHash('sha256').update(text).digest('hex') });
}
const names = JSON.parse(data.countries),
  isoBy3 = new Map(names.map((c) => [c.cca3, c.cca2]));
const boundaries = JSON.parse(data.boundaries).features.flatMap((feature) => {
  const iso = feature.properties.ISO_A2_EH ?? feature.properties.ISO_A2;
  const code = iso && iso !== '-99' ? iso : isoBy3.get(feature.properties.ADM0_A3);
  return code
    ? [
        {
          type: 'Feature',
          properties: { iso2: code, name: feature.properties.ADMIN },
          geometry: feature.geometry,
        },
      ]
    : [];
});
const fips = new Map(
  data.geonames
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const row = line.split('\t');
      return [row[0], row[3]];
    }),
);
const extras = names.map((c) => ({
  iso2: c.cca2,
  iso3: c.cca3,
  fips: fips.get(c.cca2) ?? null,
  capital: c.capital?.[0] ?? null,
  currencies: Object.keys(c.currencies ?? {}),
  currencyNames: Object.fromEntries(
    Object.entries(c.currencies ?? {}).map(([code, value]) => [code, value.name ?? code]),
  ),
  languages: Object.values(c.languages ?? {}),
  languageCodes: Object.keys(c.languages ?? {}),
  flagSvgUrl: `https://flagcdn.com/${c.cca2.toLowerCase()}.svg`,
}));
if (extras.length < 249 || boundaries.length < 170)
  throw new Error('Incomplete country reference data');
await writeFile(
  'prisma/data/map-countries.json',
  JSON.stringify({ type: 'FeatureCollection', features: boundaries }) + '\n',
);
await writeFile('prisma/data/country-extras.json', JSON.stringify(extras, null, 2) + '\n');
await writeFile(
  'prisma/data/v4-reference-sources.json',
  JSON.stringify(
    {
      importedAt: new Date().toISOString(),
      sources,
      licenses: {
        boundaries: 'Public domain / Natural Earth',
        countries: 'ODbL-1.0 / mledoze countries',
        geonames: 'CC-BY-4.0 / GeoNames',
      },
      boundaries: boundaries.length,
      countries: extras.length,
    },
    null,
    2,
  ) + '\n',
);
console.log(JSON.stringify({ boundaries: boundaries.length, countries: extras.length }));
