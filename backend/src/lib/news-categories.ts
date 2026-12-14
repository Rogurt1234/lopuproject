export const NEWS_CATEGORIES = [
  'economy',
  'tech',
  'science',
  'health',
  'crime',
  'accident',
  'climate',
  'culture',
  'sport',
  'politics',
  'elections',
  'conflict',
  'muu',
] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];
export const CATEGORY_LABELS: Record<NewsCategory, readonly [string, string]> = {
  economy: ['Majandus', 'Economy'],
  tech: ['Tehnoloogia', 'Technology'],
  science: ['Teadus', 'Science'],
  health: ['Tervis', 'Health'],
  crime: ['Krimi', 'Crime'],
  accident: ['Õnnetus', 'Accidents'],
  climate: ['Kliima', 'Climate'],
  culture: ['Kultuur', 'Culture'],
  sport: ['Sport', 'Sport'],
  politics: ['Poliitika', 'Politics'],
  elections: ['Valimised', 'Elections'],
  conflict: ['Konflikt', 'Conflict'],
  muu: ['Muu', 'Other'],
};
const aliases: Record<string, NewsCategory> = {
  majandus: 'economy',
  business: 'economy',
  tehnoloogia: 'tech',
  technology: 'tech',
  teadus: 'science',
  tervis: 'health',
  krimi: 'crime',
  õnnetus: 'accident',
  kliima: 'climate',
  kultuur: 'culture',
  sports: 'sport',
  poliitika: 'politics',
  valimised: 'elections',
  konflikt: 'conflict',
  world: 'muu',
  other: 'muu',
  disaster: 'accident',
  lifestyle: 'muu',
};
export function canonicalCategory(value: string): NewsCategory {
  const key = value.toLocaleLowerCase('et');
  return NEWS_CATEGORIES.includes(key as NewsCategory)
    ? (key as NewsCategory)
    : (aliases[key] ?? 'muu');
}
const words: Record<NewsCategory, string> = {
  economy:
    'econom*,inflation,earnings,stock market,bank,banks,interest rate,unemployment,prices,majandus*,intress*,börs*,pank*,rahandus*,hoiust*,töötus*,инфляц*,эконом*,безработ*,банк*',
  tech: 'technology,software,cyber*,artificial intelligence,chip,chips,smartphone,iphone,windows,microsoft,nvidia,jensen huang,apple,tehnoloog*,tarkvara*,küber*,tehisintellekt*,kiibid,arvuti*,технолог*,компьютер*,хакер*,искусственн*',
  science:
    'scientist*,discovery,discover*,researchers,telescope,galax*,nasa,spacecraft,planet,teadla*,teadus*,planee*,kosmos*,marsile,учён*,учен*,планет*,космос*',
  health:
    'health,doctor*,patient*,cancer,measles,vaccin*,hospital,treatment,disease,tervis*,haigla*,ravi*,meditsiin*,grip*,vaktsin*,врач*,вакцин*,грипп*,больниц*,здоров*',
  crime:
    'police,arrest*,robbery,fraud,murder,criminal,charges,trial,politse*,vahist*,rööv*,mõrv*,süüdist*,kohus,kurite*,полици*,задержа*,убийств*,преступ*,суд*',
  accident:
    'accident,crash,earthquake,flood*,tsunami,volcano,fire,injured,liiklusõnnet*,tulekah*,hukk*,maavärin*,üleujutus*,avarii*,землетряс*,авари*,пожар*,наводнен*',
  climate:
    'climate,global warming,emission*,drought,glacier*,kliima*,süsiniku*,liustik*,põud*,климат*,засух*,выброс*',
  culture:
    'culture,theatre,theater,concert,museum,exhibition,painting*,film,festival,singer,obituary,journalist,kultuur*,teater,lavastu*,laulja,muusik*,kontser*,näitus*,ajakirjanik,культур*,театр*,премьер*,спектакл*,концерт*',
  sport:
    'sport*,football,basketball,tennis,olympic*,champion*,league,medal,jalgpall*,korvpall*,koondis*,olümp*,suusata*,спор*,футбол*,матч*,олимп*',
  politics:
    'politic*,parliament,government,minister,president,budget,bill,riigikogu,valits*,minister*,parlament*,eelnõu*,seadus*,poliitik*,парламент*,правительств*,закон*,министр*,президент*',
  elections:
    'election*,referendum,voter*,polling,polls,ballot*,runoff,valimi*,hääleta*,выбор*,голосован*,референдум*',
  conflict:
    'war,airstrike*,missile*,shelling,ceasefire,armed forces,invasion,sõda,sõja*,raketi*,pommit*,pealetung*,sõjavä*,relvarahu*,военн*,войн*,ракет*,перемир*,вторжен*',
  muu: '',
};
const negatives: Partial<Record<NewsCategory, string>> = {
  elections: 'capitol hill,obituary,ajakirjanik,suri,died,chip,chips,software',
  conflict:
    'war on drugs,drug war,trade war,culture war,ice officers,immigration arrest,arrest video,video shows ice',
  politics: 'obituary,ajakirjanik,suri,died,jensen huang,nvidia,software',
  accident: 'fire sale,fire tablet,amazon fire,shooting star',
  crime: 'cancer treatment,clinical trial,trade war',
};
function normalized(value: string) {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('et')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function hits(text: string, dictionary: string) {
  return dictionary
    .split(',')
    .filter(Boolean)
    .filter((term) => {
      const stem = term.endsWith('*'),
        raw = normalized(stem ? term.slice(0, -1) : term);
      return new RegExp(
        '(?:^|[^\\p{L}\\p{N}])' +
          raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
          (stem ? '[\\p{L}\\p{N}]*' : '') +
          '(?=$|[^\\p{L}\\p{N}])',
        'u',
      ).test(text);
    }).length;
}
export type EditorialInput = {
  title: string;
  summary?: string;
  url?: string;
  feedCategories?: readonly string[];
  sourceCategory?: string;
};
export function classifyEditorial(input: EditorialInput) {
  const title = normalized(input.title),
    summary = normalized((input.summary ?? '').slice(0, 500));
  let path = '';
  try {
    path = new URL(input.url ?? '').pathname;
  } catch {
    /* An absent URL contributes no section evidence. */
  }
  const sections = normalized(
    [
      ...(input.feedCategories ?? []),
      ...path.split('/').filter((p) => !/^\d+$/.test(p) && p.length < 35),
    ].join(' '),
  );
  const ranked = NEWS_CATEGORIES.filter((c) => c !== 'muu')
    .map((category) => {
      const sectionTerms = [
        category,
        ...CATEGORY_LABELS[category],
        ...Object.entries(aliases)
          .filter(([, v]) => v === category)
          .map(([k]) => k),
      ].join(',');
      const sectionScore = hits(sections, sectionTerms) > 0 ? 12 : 0;
      const sourceScore =
        input.sourceCategory && canonicalCategory(input.sourceCategory) === category ? 5 : 0;
      const score =
        sectionScore +
        sourceScore +
        3 * hits(title, words[category]) +
        0.6 * hits(summary, words[category]) -
        5 * hits(title, negatives[category] ?? '');
      return { category, score };
    })
    .sort((a, b) => b.score - a.score || a.category.localeCompare(b.category));
  const first = ranked[0]!,
    second = ranked[1]!;
  const category: NewsCategory =
    first.score >= 3 && first.score - second.score >= 0.75 ? first.category : 'muu';
  return {
    category,
    confidence: category === 'muu' ? 0 : Math.min(0.99, first.score / (first.score + 3)),
    scores: Object.fromEntries(ranked.map((r) => [r.category, r.score])),
  };
}
