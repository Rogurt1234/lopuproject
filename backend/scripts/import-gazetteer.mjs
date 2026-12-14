import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { unzipSync, strFromU8 } from 'fflate';
import { decodeHTML } from 'entities';
const countryUrl = 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json';
const cityUrl = 'https://download.geonames.org/export/dump/cities15000.zip';
const vocabularyUrl = 'https://teatmik.eki.ee/teatmik/maailma-maade-nimed/';
async function download(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`Reference download HTTP ${response.status}`);
      const data = new Uint8Array(await response.arrayBuffer());
      if (data.length > 10000000) throw new Error('Reference download too large');
      return data;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
  }
  throw new Error('Reference unavailable');
}
const [countryBytes, cityBytes, vocabularyBytes] = await Promise.all([
  download(countryUrl),
  download(cityUrl),
  download(vocabularyUrl),
]);
const raw = JSON.parse(strFromU8(countryBytes));
if (!Array.isArray(raw) || raw.length < 249) throw new Error('Incomplete country reference');
const demonyms = {
  EE: 'eestlane,eestlased,eestlaste,eesti',
  LV: 'lätlane,lätlased,läti',
  LT: 'leedulane,leedulased,leedu',
  FI: 'soomlane,soomlased,soome',
  SE: 'rootslane,rootslased,rootsi',
  NO: 'norralane,norralased,norra',
  DK: 'taanlane,taanlased,taani',
  IS: 'islandlane,islandlased,islandi',
  UA: 'ukrainlane,ukrainlased,ukrainlaste,ukrainlasi,ukrainlast,ukraina',
  RU: 'venelane,venelased,venelaste,venemaalane,vene',
  BY: 'valgevenelane,valgevenelased,valgevene',
  PL: 'poolakas,poolakad,poola',
  DE: 'sakslane,sakslased,saksa',
  FR: 'prantslane,prantslased,prantsuse',
  GB: 'britt,britid,briti,inglane,inglased,inglise',
  IE: 'iirlane,iirlased,iiri',
  ES: 'hispaanlane,hispaanlased,hispaania',
  PT: 'portugallane,portugallased,portugali',
  IT: 'itaallane,itaallased,itaalia',
  GR: 'kreeklane,kreeklased,kreeka',
  NL: 'hollandlane,hollandlased,hollandi',
  BE: 'belglane,belglased,belgia',
  CH: 'šveitslane,šveitslased,šveitsi',
  AT: 'austerlane,austerlased,austria',
  CZ: 'tšehh,tšehhid,tšehhi',
  SK: 'slovakk,slovakid,slovaki',
  HU: 'ungarlane,ungarlased,ungari',
  RO: 'rumeenlane,rumeenlased,rumeenia',
  BG: 'bulgaarlane,bulgaarlased,bulgaaria',
  RS: 'serblane,serblased,serbia',
  HR: 'horvaat,horvaadid,horvaatia',
  SI: 'sloveen,sloveenid,sloveenia',
  BA: 'bosnialane,bosnialased,bosnia',
  AL: 'albaanlane,albaanlased,albaania',
  TR: 'türklane,türklased,türgi',
  GE: 'grusiin,grusiinid,gruusia',
  AM: 'armeenlane,armeenlased,armeenia',
  AZ: 'aserbaidžaanlane,aserbaidžaanlased,aseri',
  US: 'ameeriklane,ameeriklased,ameeriklaste,ameerika',
  CA: 'kanadalane,kanadalased,kanada',
  MX: 'mehhiklane,mehhiklased,mehhiko',
  BR: 'brasiillane,brasiillased,brasiilia',
  AR: 'argentiinlane,argentiinlased,argentiina',
  CL: 'tšiillane,tšiillased,tšiili',
  CO: 'kolumblane,kolumblased,colombia,kolumbia',
  PE: 'peruulane,peruulased,peruu',
  VE: 'venezuelalane,venezuelalased,venezuela',
  CN: 'hiinlane,hiinlased,hiina',
  JP: 'jaapanlane,jaapanlased,jaapani',
  KR: 'lõunakorealane,lõunakorealased,lõuna-korea',
  KP: 'põhjakorealane,põhjakorealased,põhja-korea',
  IN: 'indialane,indialased,india',
  PK: 'pakistanlane,pakistanlased,pakistani',
  BD: 'bangladeshlane,bangladeshlased,bangladeshi',
  AF: 'afgaan,afgaanid,afganistani',
  IR: 'iraanlane,iraanlased,iraani',
  IQ: 'iraaklane,iraaklased,iraagi',
  IL: 'iisraellane,iisraellased,iisraeli',
  PS: 'palestiinlane,palestiinlased,palestiina',
  SY: 'süürlane,süürlased,süüria',
  LB: 'liibanonlane,liibanonlased,liibanoni',
  JO: 'jordaanlane,jordaanlased,jordaania',
  SA: 'saudiaraablane,saudiaraablased,saudi',
  AE: 'emiraatlane,emiraatlased',
  EG: 'egiptlane,egiptlased,egiptuse',
  MA: 'marokolane,marokolased,maroko',
  DZ: 'alžeerlane,alžeerlased,alžeeria',
  TN: 'tuneeslane,tuneeslased,tuneesia',
  LY: 'liibüalane,liibüalased,liibüa',
  SD: 'sudaanlane,sudaanlased,sudaani',
  SS: 'lõunasudaanlane,lõunasudaanlased',
  ET: 'etiooplane,etiooplased,etioopia',
  SO: 'somaallane,somaallased,somaalia',
  KE: 'keenialane,keenialased,keenia',
  TZ: 'tansaanlane,tansaanlased,tansaania',
  UG: 'ugandalane,ugandalased,uganda',
  NG: 'nigeerlane,nigeerlased,nigeeria',
  NE: 'nigerlane,nigerlased,nigeri',
  TD: 'tšaadlane,tšaadlased,tšaadi',
  ZA: 'lõuna-aafriklane,lõuna-aafriklased',
  AU: 'austraallane,austraallased,austraalia',
  NZ: 'uusmeremaalane,uusmeremaalased',
  ID: 'indoneeslane,indoneeslased,indoneesia',
  MY: 'malaislane,malaislased,malaisia',
  SG: 'singapurlane,singapurlased,singapuri',
  TH: 'tailane,tailased,tai',
  VN: 'vietnamlane,vietnamlased,vietnami',
  PH: 'filipiinlane,filipiinlased,filipiini',
  TW: 'taiwanlane,taiwanlased,taiwani',
  KZ: 'kasahh,kasahhid,kasahhi',
  UZ: 'usbekk,usbekid,usbeki',
  MN: 'mongol,mongolid,mongoli',
  CU: 'kuubalane,kuubalased,kuuba',
};
const extra = {
  US: [
    'United States',
    'United States of America',
    'USA',
    'U.S.',
    'Ameerika Ühendriigid',
    'Ühendriigid',
  ],
  GB: [
    'United Kingdom',
    'Britain',
    'Great Britain',
    'UK',
    'U.K.',
    'Suurbritannia',
    'Ühendkuningriik',
  ],
  RU: ['Russia', 'Russian Federation', 'Venemaa'],
  CN: ['China', 'People’s Republic of China'],
  TR: ['Türkiye', 'Turkiye', 'Turkey', 'Türgi'],
  GE: ['Gruusia', 'Sakartvelo'],
  CZ: ['Czech Republic', 'Czechia', 'Tšehhi'],
  CD: ['Democratic Republic of the Congo', 'DR Congo', 'DRC', 'Kongo DV'],
  CG: ['Republic of the Congo', 'Congo-Brazzaville', 'Kongo Vabariik'],
  KP: ['North Korea', 'Põhja-Korea'],
  KR: ['South Korea', 'Lõuna-Korea'],
  PS: ['Palestine', 'Palestiina', 'Gaza', 'Gaza Strip', 'West Bank'],
  VA: ['Vatican', 'Vatican City', 'Vatikan'],
  MM: ['Burma', 'Myanmar'],
};
const countries = raw
  .filter((c) => /^[A-Z]{2}$/.test(c.cca2) && c.latlng?.length === 2)
  .map((c) => ({
    iso2: c.cca2,
    iso3: c.cca3,
    nameEn: c.name.common,
    nameEt: c.translations?.est?.common ?? c.name.common,
    lat: c.latlng[0],
    lon: c.latlng[1],
    capital: c.capital?.[0] ?? null,
    aliases: [
      ...new Set(
        [
          c.name.common,
          c.name.official,
          c.translations?.est?.common,
          c.translations?.est?.official,
          ...(extra[c.cca2] ?? []),
        ].filter(Boolean),
      ),
    ],
    demonymsEn: [...new Set(Object.values(c.demonyms?.eng ?? {}))],
    demonymsEt: (demonyms[c.cca2] ?? '').split(',').filter(Boolean),
  }));
const clean = (html) =>
  decodeHTML(html.replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, ''))
    .replace(/[°*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const normalize = (value) => value.toLocaleLowerCase('et').replace(/[^\p{L}\p{N}]/gu, '');
const eki = new Map();
let residents = false;
for (const row of strFromU8(vocabularyBytes).match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((match) => clean(match[1]));
  if (cells.length !== 3) continue;
  if (cells[1].includes('Elanikunimetus')) {
    residents = true;
    continue;
  }
  const variants = cells[0]
    .split('(')[0]
    .split('~')
    .map((value) => value.trim())
    .filter(Boolean);
  for (const variant of variants) {
    const key = normalize(variant),
      old = eki.get(key) ?? { variants, demonyms: [], capital: [] };
    if (residents) {
      old.demonyms = [...cells[1].split('(')[0].split(/[~,;]/), ...cells[2].split(/[~,;]/)]
        .map((value) => value.trim())
        .filter((value) => /^[\p{L}\s’'-]+$/u.test(value));
    } else
      old.capital = cells[2]
        .split('(')[0]
        .split(/[~,\/]/)
        .map((value) => value.trim())
        .filter((value) => /^[\p{L}\s’'-]+$/u.test(value));
    eki.set(key, old);
  }
}
const capitalEt = new Map();
for (const country of countries) {
  const entry = [country.nameEt, ...country.aliases]
    .map((alias) => eki.get(normalize(alias)))
    .find(Boolean);
  if (entry) {
    country.aliases = [...new Set([...country.aliases, ...entry.variants])];
    country.demonymsEt = [...new Set([...country.demonymsEt, ...entry.demonyms])];
    capitalEt.set(country.iso2, entry.capital);
  }
}
const cityAliases = {
  Kyiv: ['Kyiv', 'Kiev', 'Kiiev'],
  Moscow: ['Moskva'],
  'Saint Petersburg': ['St Petersburg', 'Peterburi'],
  Paris: ['Pariis'],
  London: ['London'],
  Berlin: ['Berliin'],
  Warsaw: ['Varssavi'],
  Vienna: ['Viin'],
  Rome: ['Rooma'],
  Athens: ['Ateena'],
  Beijing: ['Peking'],
  Stockholm: ['Stockholm'],
  Copenhagen: ['Kopenhaagen'],
  Helsinki: ['Helsingi'],
  Riga: ['Riia'],
  Vilnius: ['Vilnius'],
  Brussels: ['Brüssel'],
  Lisbon: ['Lissabon'],
  Prague: ['Praha'],
  Cairo: ['Kairo'],
  Istanbul: ['İstanbul'],
  Nicosia: ['Nikosia'],
  Washington: ['Washington DC', 'Washington D.C.'],
  Tallinn: ['Tallinn', 'Tallinnas', 'Tallinna'],
  Tartu: ['Tartus'],
  Pärnu: ['Pärnus'],
  Narva: ['Narvas'],
};
const decoded = strFromU8(unzipSync(cityBytes)['cities15000.txt']);
const all = decoded
  .trim()
  .split('\n')
  .map((line) => {
    const r = line.split('\t');
    return {
      id: r[0],
      name: r[1],
      ascii: r[2],
      alternate: r[3].split(','),
      lat: Number(r[4]),
      lon: Number(r[5]),
      code: r[7],
      countryIso2: r[8],
      population: Number(r[14]),
    };
  })
  .filter((c) => countries.some((country) => country.iso2 === c.countryIso2));
const selected = new Map(
  all
    .sort((a, b) => b.population - a.population)
    .slice(0, 500)
    .map((city) => [city.id, city]),
);
for (const city of all.filter((c) => c.code === 'PPLC' || c.countryIso2 === 'EE'))
  selected.set(city.id, city);
const cities = [...selected.values()].map((c) => {
  const country = countries.find((country) => country.iso2 === c.countryIso2);
  const names = [c.name, c.ascii, ...c.alternate];
  const capital =
    country.capital && names.some((name) => normalize(name) === normalize(country.capital))
      ? country.capital
      : null;
  const translated = (capitalEt.get(c.countryIso2) ?? []).filter(
    (alias) =>
      names.some((name) => normalize(name) === normalize(alias)) ||
      cityAliases[capital ?? c.ascii]?.includes(alias),
  );
  const aliases = [
    ...new Set(
      [
        c.name,
        c.ascii,
        capital,
        ...translated,
        ...(cityAliases[capital ?? c.ascii] ?? cityAliases[c.name] ?? []),
      ].filter(Boolean),
    ),
  ];
  return {
    id: c.id,
    name: capital ?? c.ascii,
    nameEt:
      translated[0] ??
      (cityAliases[capital ?? c.ascii] ?? []).find((alias) => !['Kyiv', 'Kiev'].includes(alias)) ??
      capital ??
      c.name,
    countryIso2: c.countryIso2,
    lat: c.lat,
    lon: c.lon,
    population: c.population,
    isCapital: c.code === 'PPLC',
    aliases,
  };
});
await mkdir('prisma/data', { recursive: true });
for (const [name, value] of [
  ['gazetteer-countries', countries],
  ['gazetteer-cities', cities],
])
  await writeFile(`prisma/data/${name}.json`, JSON.stringify(value, null, 2) + '\n');
await writeFile(
  'prisma/data/gazetteer-sources.json',
  JSON.stringify(
    {
      importedAt: new Date().toISOString(),
      countries: {
        url: countryUrl,
        license: 'ODbL-1.0',
        sha256: createHash('sha256').update(countryBytes).digest('hex'),
      },
      cities: {
        url: cityUrl,
        license: 'CC-BY-4.0',
        sha256: createHash('sha256').update(cityBytes).digest('hex'),
      },
      vocabulary: {
        url: vocabularyUrl,
        attribution:
          'Eesti Keele Instituut / Emakeele Seltsi keeletoimkond; country, inhabitant and capital-name facts',
        sha256: createHash('sha256').update(vocabularyBytes).digest('hex'),
      },
      selection:
        '500 largest GeoNames populated places by reported population, plus PPLC capitals and Estonian cities; country/city aliases and Estonian inflections curated in importer',
      countryCount: countries.length,
      cityCount: cities.length,
      estonianDemonymCountries: countries.filter((country) => country.demonymsEt.length).length,
    },
    null,
    2,
  ) + '\n',
);
console.log(`Imported ${countries.length} countries and ${cities.length} cities.`);
