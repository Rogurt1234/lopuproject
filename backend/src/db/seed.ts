import { db } from './client.js';
import namedays from '../../prisma/data/namedays.json' with { type: 'json' };
import { INSTRUMENTS } from './symbols.js';
import { backfillArticles } from './backfill.js';
import { seedHolidays } from '../services/calendar.js';
import { seedGazetteer } from './gazetteer.js';
import { seedMapReference } from './v4-seed.js';
import { SOURCE_TIMEZONES } from '../lib/publication-date.js';
import { VERIFIED_OFFICIAL_FEEDS } from '../services/official-sources/definitions.js';

export const DEFAULT_LAYOUT = ['news', 'weather', 'electricity', 'currency'];
export const SOURCES = [
  ...VERIFIED_OFFICIAL_FEEDS,
  {
    id: 'err-ru',
    name: 'ERR на русском',
    feedUrl: 'https://rus.err.ee/rss',
    language: 'ru',
    region: 'ee',
    category: 'world',
  },
  {
    id: 'postimees-ru',
    name: 'Postimees на русском',
    feedUrl: 'https://rus.postimees.ee/rss',
    language: 'ru',
    region: 'ee',
    category: 'world',
  },
  {
    id: 'delfi-ru',
    name: 'Delfi RUS',
    feedUrl:
      'https://api.delfi.ee/content-api-feed-exporter/v1/xml?channel[]=077cea2d-2055-11ec-9724-0242c0a88502',
    language: 'ru',
    region: 'ee',
    category: 'world',
  },
  {
    id: 'the-hindu',
    name: 'The Hindu World',
    feedUrl: 'https://www.thehindu.com/news/international/feeder/default.rss',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'cna',
    name: 'CNA Asia',
    feedUrl: 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6311',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'allafrica',
    name: 'AllAfrica',
    feedUrl: 'https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'buenosaires',
    name: 'Buenos Aires Times',
    feedUrl: 'https://www.batimes.com.ar/feed',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'abc-australia',
    name: 'ABC Australia',
    feedUrl: 'https://www.abc.net.au/news/feed/51120/rss.xml',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'mercopress',
    name: 'MercoPress',
    feedUrl: 'https://en.mercopress.com/rss',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'err-en',
    name: 'ERR News',
    feedUrl: 'https://news.err.ee/rss',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  { id: 'err-et', name: 'ERR Uudised', feedUrl: 'https://www.err.ee/rss', language: 'et' },
  { id: 'postimees', name: 'Postimees', feedUrl: 'https://www.postimees.ee/rss', language: 'et' },
  {
    id: 'delfi',
    name: 'Delfi',
    feedUrl:
      'https://api.delfi.ee/content-api-feed-exporter/v1/xml?channel[]=077cde60-2055-11ec-9724-0242c0a88502',
    language: 'et',
  },
  {
    id: 'bbc',
    name: 'BBC World',
    feedUrl: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'guardian',
    name: 'The Guardian World',
    feedUrl: 'https://www.theguardian.com/world/rss',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'aljazeera',
    name: 'Al Jazeera',
    feedUrl: 'https://www.aljazeera.com/xml/rss/all.xml',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'dw',
    name: 'DW',
    feedUrl: 'https://rss.dw.com/rdf/rss-en-all',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'france24',
    name: 'France 24',
    feedUrl: 'https://www.france24.com/en/rss',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'npr',
    name: 'NPR World',
    feedUrl: 'https://feeds.npr.org/1004/rss.xml',
    language: 'en',
    region: 'world',
    category: 'world',
  },
  {
    id: 'ars',
    name: 'Ars Technica',
    feedUrl: 'https://feeds.arstechnica.com/arstechnica/index',
    language: 'en',
    region: 'world',
    category: 'tech',
  },
  {
    id: 'verge',
    name: 'The Verge',
    feedUrl: 'https://www.theverge.com/rss/index.xml',
    language: 'en',
    region: 'world',
    category: 'tech',
  },
  {
    id: 'bbc-business',
    name: 'BBC Business',
    feedUrl: 'https://feeds.bbci.co.uk/news/business/rss.xml',
    language: 'en',
    region: 'world',
    category: 'economy',
  },
];
export const CITIES = [
  { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
  { id: 'tartu', name: 'Tartu', lat: 58.378, lon: 26.729 },
  { id: 'parnu', name: 'Pärnu', lat: 58.3859, lon: 24.4971 },
  { id: 'narva', name: 'Narva', lat: 59.3772, lon: 28.1903 },
  { id: 'kuressaare', name: 'Kuressaare', lat: 58.2481, lon: 22.5039 },
  { id: 'viljandi', name: 'Viljandi', lat: 58.3639, lon: 25.59 },
  { id: 'rakvere', name: 'Rakvere', lat: 59.3464, lon: 26.3558 },
  { id: 'haapsalu', name: 'Haapsalu', lat: 58.9431, lon: 23.5414 },
  { id: 'voru', name: 'Võru', lat: 57.8339, lon: 27.0194 },
  { id: 'johvi', name: 'Jõhvi', lat: 59.3592, lon: 27.4211 },
  { id: 'paide', name: 'Paide', lat: 58.8856, lon: 25.5572 },
  { id: 'valga', name: 'Valga', lat: 57.7778, lon: 26.0473 },
  { id: 'kardla', name: 'Kärdla', lat: 58.9978, lon: 22.7492 },
  { id: 'rapla', name: 'Rapla', lat: 59.0072, lon: 24.7928 },
  { id: 'polva', name: 'Põlva', lat: 58.0603, lon: 27.0694 },
];
export async function seed() {
  await (await import('./energy-seed.js')).seedEnergy();
  await (await import('./chokepoints.js')).seedChokepoints();
  await seedGazetteer();
  await seedMapReference();
  for (const city of CITIES)
    await db.city.upsert({ where: { id: city.id }, create: city, update: city });
  for (const source of SOURCES) {
    const homeCountries: Record<string, string> = {
      'official-government': 'EE',
      'official-health': 'EE',
      'err-en': 'EE',
      'err-et': 'EE',
      'err-ru': 'EE',
      'postimees-ru': 'EE',
      'delfi-ru': 'EE',
      postimees: 'EE',
      delfi: 'EE',
      bbc: 'GB',
      'bbc-business': 'GB',
      guardian: 'GB',
      npr: 'US',
      ars: 'US',
      verge: 'US',
      france24: 'FR',
      dw: 'DE',
      aljazeera: 'QA',
      'the-hindu': 'IN',
      cna: 'SG',
      buenosaires: 'AR',
      'abc-australia': 'AU',
      mercopress: 'UY',
    };
    const data = {
      official: false,
      region: 'ee',
      category: 'world',
      ...source,
      countryIso2: homeCountries[source.id] ?? null,
      timeZone: SOURCE_TIMEZONES[source.id] ?? 'UTC',
    };
    await db.newsSource.upsert({
      where: { id: source.id },
      create: { ...data, ...(source.language === 'ru' ? { active: false } : {}) },
      update: data,
    });
  }
  for (const item of INSTRUMENTS)
    await db.instrument.upsert({ where: { symbol: item.symbol }, create: item, update: item });
  for (const day of namedays)
    await db.nameDay.upsert({
      where: { month_day: { month: day.month, day: day.day } },
      create: day,
      update: { names: day.names },
    });
  await backfillArticles();
  for (const appliance of [
    {
      id: 'washing-machine',
      name: 'Pesumasin',
      nameEn: 'Washing machine',
      kwh: 0.8,
      durationMinutes: 120,
    },
    {
      id: 'dishwasher',
      name: 'Nõudepesumasin',
      nameEn: 'Dishwasher',
      kwh: 1.1,
      durationMinutes: 180,
    },
    { id: 'ev', name: 'Elektriauto laadimine', nameEn: 'EV charge', kwh: 18, durationMinutes: 360 },
    { id: 'sauna', name: 'Elektrisaun', nameEn: 'Electric sauna', kwh: 8, durationMinutes: 120 },
    { id: 'oven', name: 'Praeahi', nameEn: 'Oven', kwh: 1.5, durationMinutes: 60 },
  ])
    await db.appliance.upsert({
      where: { id: appliance.id },
      create: appliance,
      update: appliance,
    });
  const year = new Date().getUTCFullYear();
  await seedHolidays(year);
  await seedHolidays(year + 1);
  await (await import('../services/index-references.js')).seedIndexReferences();
}
