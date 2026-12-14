import { databaseWrite } from '../db/write.js';
import { russianPlaceForms, russianCountryAliases } from '../lib/russian-place-forms.js';
export const GEOTAG_VERSION = 3;
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../db/client.js';
import { singleFlight } from './cache.js';
export { countryTagsSchema, locationSchema } from '../api/article.js';
type Country = {
  iso2: string;
  nameEn: string;
  nameEt: string;
  nameRu?: string;
  lat: number;
  lon: number;
  aliases: unknown;
  demonymsEn: unknown;
  demonymsEt: unknown;
};
type City = {
  name: string;
  nameEt: string;
  nameRu?: string;
  countryIso2: string;
  lat: number;
  lon: number;
  population: number;
  isCapital: boolean;
  aliases: unknown;
};
type Alias = {
  words: string[];
  iso2: string;
  kind: 'country' | 'demonym' | 'city';
  city?: City;
  raw: string;
};
const words = (text: string) =>
  text
    .normalize('NFKC')
    .toLocaleLowerCase('et')
    .replace(/['’]/g, ' ')
    .match(/[\p{L}\p{N}]+/gu) ?? [];
const normal = (text: string) => words(text).join(' ');
const list = (value: unknown) => z.array(z.string()).parse(value);
export function createGeotagger(countries: readonly Country[], cities: readonly City[]) {
  const index = new Map<string, Alias[]>(),
    byCountry = new Map(countries.map((country) => [country.iso2, country]));
  function add(alias: string, iso2: string, kind: Alias['kind'], city?: City) {
    const parts = words(alias);
    if (!parts.length || parts.join('').length < 3 || parts.join(' ') === 'usa') return;
    const entry = { words: parts, iso2, kind, city, raw: alias };
    index.set(parts[0]!, [...(index.get(parts[0]!) ?? []), entry]);
  }
  const suffixes = [
    's',
    'st',
    'sse',
    'le',
    'lt',
    'ga',
    'l',
    't',
    'd',
    'ni',
    'is',
    'ist',
    'isse',
    'es',
    'est',
    'esse',
  ];
  for (const country of countries) {
    for (const name of [country.nameRu ?? '', ...(russianCountryAliases[country.iso2] ?? [])])
      for (const alias of russianPlaceForms(name)) add(alias, country.iso2, 'country');
    for (const alias of [...list(country.aliases), country.nameEn, country.nameEt])
      add(alias, country.iso2, 'country');
    for (const suffix of suffixes) add(country.nameEt + suffix, country.iso2, 'country');
    for (const alias of list(country.demonymsEn)) {
      add(alias, country.iso2, 'demonym');
      add(alias + 's', country.iso2, 'demonym');
    }
    for (const alias of list(country.demonymsEt)) {
      add(alias, country.iso2, 'demonym');
      if (alias.endsWith('lane'))
        for (const ending of ['se', 'sed', 'ste', 'si', 'st', 'sele', 'sega'])
          add(alias.slice(0, -2) + ending, country.iso2, 'demonym');
    }
  }
  for (const city of cities)
    for (const alias of [
      ...list(city.aliases),
      city.name,
      city.nameEt,
      ...russianPlaceForms(city.nameRu ?? ''),
      ...(city.name === 'Tallinn' ? russianPlaceForms('Таллинн') : []),
    ]) {
      add(alias, city.countryIso2, 'city', city);
      for (const suffix of ['s', 'as', 'is', 'st', 'ast', 'ist', 'sse', 'asse', 'isse', 'ga'])
        add(alias + suffix, city.countryIso2, 'city', city);
    }
  return (title: string, summary: string) => {
    const context = normal(title + ' ' + summary),
      stateGeorgia =
        /\b(atlanta|savannah|us state|u s state|georgia state|georgia bulldogs|state of georgia)\b/.test(
          context,
        );
    function allowed(entry: Alias) {
      const alias = normal(entry.raw);
      if (
        entry.kind === 'city' &&
        alias.startsWith('вашингтон') &&
        /(?:джордж|дензел|керри|букер т) вашингтон/u.test(context)
      )
        return false;
      if (
        entry.iso2 === 'CG' &&
        /(?:демократическ\p{L}* республик\p{L}* конго|др конго)/u.test(context)
      )
        return false;
      if (entry.iso2 === 'TD' && /чад (?:мюррей|смiт|смит)/u.test(context)) return false;
      if (
        alias === 'american' &&
        /\b(south american|latin american|central american)\b/.test(context)
      )
        return false;
      if (alias === 'indian' && /\bindian ocean\b/.test(context)) return false;
      if (alias === 'french' && /\bfrench (toast|fries)\b/.test(context)) return false;
      if (alias === 'german' && /\bgerman shepherd\b/.test(context)) return false;
      if (
        alias === 'jersey' &&
        !/\b(channel islands|saint helier|st helier|island of jersey|jersey government)\b/.test(
          context,
        )
      )
        return false;
      if (
        alias === 'madagascar' &&
        /\b(movie|film|cartoon|animation)\b/.test(context) &&
        !/\b(antananarivo|madagascar government)\b/.test(context)
      )
        return false;
      if (alias === 'georgia')
        return (
          !stateGeorgia &&
          /\b(tbilisi|caucasus|georgian|country of georgia|gruusia|border with russia|border with armenia)\b/.test(
            context,
          )
        );
      if (alias === 'jordan')
        return (
          /\b(amman|hashemite|jordaania|king|kingdom|jordanian|jordan s government|jordan s foreign|jordan government)\b/.test(
            context,
          ) &&
          !(
            /\b(michael jordan|jordan peterson|jordan henderson|jordan river)\b/.test(context) &&
            !context.includes('amman')
          )
        );
      if (alias === 'chad')
        return /\b(chadian|ndjamena|n djamena|sahel|tšaad|chad s president|chad government)\b/.test(
          context,
        );
      if (alias === 'turkey')
        return (
          !/\b(roast|roasted|recipe|thanksgiving|turkey sandwich|turkey dinner|turkey breast|turkey meat)\b/.test(
            context,
          ) || /\b(ankara|istanbul|turkish government|türgi)\b/.test(context)
        );
      if (alias === 'congo') return false;
      if (alias === 'korea') return false;
      if (entry.kind === 'city') {
        if (
          alias === 'washington' &&
          /\b(denzel washington|george washington|kerry washington|booker t washington|washington irving)\b/.test(
            context,
          )
        )
          return false;
        if (
          alias === 'nice' &&
          !/\b(in nice|at nice|nice france|nice airport|french riviera)\b/.test(context)
        )
          return false;
        if (
          alias === 'reading' &&
          !/\b(reading england|reading berkshire|reading station)\b/.test(context)
        )
          return false;
        if (alias === 'mobile' && !/\b(mobile alabama|in mobile)\b/.test(context)) return false;
        if (alias === 'paris' && /\b(texas|tennessee)\b/.test(context) && entry.iso2 !== 'US')
          return false;
        if (alias === 'london' && /\b(ontario|canada)\b/.test(context) && entry.iso2 !== 'CA')
          return false;
        if (alias === 'san jose' && !/\b(california|costa rica)\b/.test(context)) return false;
        if (alias === 'san jose' && context.includes('california') && entry.iso2 !== 'US')
          return false;
        if (alias === 'san jose' && context.includes('costa rica') && entry.iso2 !== 'CR')
          return false;
        if (
          ['victoria', 'kingston', 'georgetown', 'alexandria', 'santiago'].includes(alias) &&
          !context.includes(normal(byCountry.get(entry.iso2)!.nameEn)) &&
          !context.includes(normal(byCountry.get(entry.iso2)!.nameEt))
        )
          return false;
      }
      return true;
    }
    const scores = new Map<string, { score: number; titleScore: number; actorScore: number }>(),
      places: { city: City; score: number }[] = [];
    function hit(iso2: string, score: number, inTitle: boolean, actorScore = 0) {
      const old = scores.get(iso2) ?? { score: 0, titleScore: 0, actorScore: 0 };
      scores.set(iso2, {
        score: Math.min(12, old.score + score),
        titleScore: old.titleScore + (inTitle ? score : 0),
        actorScore: Math.max(old.actorScore, actorScore),
      });
    }
    for (const [text, inTitle] of [
      [title, true],
      [summary, false],
    ] as const) {
      const tokens = words(text),
        matches: { entry: Alias; start: number; end: number }[] = [];
      for (let start = 0; start < tokens.length; start++)
        for (const entry of index.get(tokens[start]!) ?? [])
          if (
            entry.words.every((part, offset) => part === tokens[start + offset]) &&
            allowed(entry)
          )
            matches.push({ entry, start, end: start + entry.words.length });
      matches.sort(
        (a, b) => b.end - b.start - (a.end - a.start) || (a.entry.kind === 'city' ? -1 : 1),
      );
      const occupied = new Set<number>(),
        matched = new Set<string>();
      for (const match of matches) {
        if (
          Array.from({ length: match.end - match.start }, (_, offset) => match.start + offset).some(
            (position) => occupied.has(position),
          )
        )
          continue;
        const key = match.entry.iso2 + ':' + match.entry.kind;
        if (matched.has(key)) continue;
        matched.add(key);
        for (let position = match.start; position < match.end; position++) occupied.add(position);
        const score = inTitle
          ? match.entry.kind === 'city'
            ? 9
            : match.entry.kind === 'country'
              ? 7
              : 5
          : match.entry.kind === 'city'
            ? 4
            : match.entry.kind === 'country'
              ? 3
              : 2;
        const next = tokens.slice(match.end, match.end + 5).join(' '),
          prefix = tokens.slice(0, match.start).join(' ');
        const active =
          /^(?:s |government |parliament |president |minister |king |valitsus |parlament |president |kuningas |правительство |парламент |президент |министр )?(?:closes?|opens?|rejects?|accuses?|attacks?|signs?|sends?|warns?|condemns?|approves?|announces?|says?|said|demands?|raises?|launches?|reports?|meets?|hosts?|sulgeb|avab|süüdistab|teatab|ütleb|kinnitab|kiidab|toetab|nõuab|закры|заяв|обвин|откры|сообщ|говор|одобр|отверг|подпис|атак|предупред|объяв|треб|постав)/u.test(
            next,
          );
        const subject =
          inTitle &&
          match.start <= 3 &&
          !/^(?:in|at|near|outside|from|to|of|during|в|во|на|из|под|у|около|с|со|для)(?:\s|$)/u.test(
            prefix,
          ) &&
          active;
        const metonym =
          subject &&
          match.entry.city?.isCapital &&
          /^(?:s )?(?:says?|said|warns?|rejects?|accuses?|condemns?|demands?|teatab|ütleb|kinnitab|nõuab|süüdistab|заяв|обвин|сообщ|говор|предупред|объяв|треб)/u.test(
            next,
          );
        hit(match.entry.iso2, score, inTitle, subject ? 10 - match.start : 0);
        if (match.entry.city && !metonym) places.push({ city: match.entry.city, score });
      }
    }
    if (
      /\bUS\b|\bU\.S\.|\bUSA\b/.test(title + ' ' + summary) ||
      stateGeorgia ||
      /\b(paris texas|california)\b/.test(context)
    ) {
      const inTitle =
        /\bUS\b|\bU\.S\.|\bUSA\b/.test(title) ||
        /\b(atlanta|savannah|georgia state|state of georgia|georgia bulldogs|paris texas|california)\b/.test(
          normal(title),
        );
      hit('US', inTitle ? 7 : 3, inTitle, /^(?:US|U\.S\.|USA)\s/.test(title) ? 10 : 0);
    }
    if (/\bUK\b|\bU\.K\./.test(title + ' ' + summary)) {
      const inTitle = /\bUK\b|\bU\.K\./.test(title);
      hit('GB', inTitle ? 7 : 3, inTitle, /^(?:UK|U\.K\.)\s/.test(title) ? 10 : 0);
    }
    if (/\blondon ontario\b/.test(context)) {
      const inTitle = /\blondon ontario\b/.test(normal(title));
      hit('CA', inTitle ? 7 : 3, inTitle);
    }
    const ranked = [...scores].sort(
      (a, b) =>
        b[1].actorScore - a[1].actorScore ||
        b[1].titleScore - a[1].titleScore ||
        b[1].score - a[1].score ||
        a[0].localeCompare(b[0]),
    );
    const tags = ranked.map(([iso2, { score }]) => ({
      iso2,
      confidence: Math.min(0.99, Math.round((0.4 + score * 0.05) * 100) / 100),
    }));
    const primary = ranked[0];
    if (!primary)
      return { countries: tags, primaryCountry: null, mentionedCountries: tags, location: null };
    const city = places
      .filter((place) => place.city.countryIso2 === primary[0])
      .sort((a, b) => b.score - a.score || b.city.population - a.city.population)[0]?.city;
    const country = byCountry.get(primary[0])!;
    return {
      countries: tags,
      primaryCountry: primary[0],
      mentionedCountries: tags.slice(1),
      location: city
        ? { name: city.name, lat: city.lat, lon: city.lon }
        : { name: country.nameEn, lat: country.lat, lon: country.lon },
    };
  };
}
let tagger: ReturnType<typeof createGeotagger> | undefined;
export async function geotagArticle(title: string, summary: string) {
  if (!tagger)
    tagger = await singleFlight('gazetteer:matcher', async () =>
      createGeotagger(await db.gazetteerCountry.findMany(), await db.gazetteerCity.findMany()),
    );
  return tagger(title, summary);
}
export async function backfillGeotags() {
  const rows = await db.article.findMany({
    where: { geoVersion: { lt: GEOTAG_VERSION } },
    select: { id: true, title: true, summary: true },
  });
  for (const row of rows) {
    const geo = await geotagArticle(row.title, row.summary);
    await databaseWrite(() =>
      db.article.update({
        where: { id: row.id },
        data: { ...geo, location: geo.location ?? Prisma.DbNull, geoVersion: GEOTAG_VERSION },
      }),
    );
  }
  return rows.length;
}
