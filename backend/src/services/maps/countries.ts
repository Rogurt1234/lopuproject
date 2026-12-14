import { z } from 'zod';
import { db } from '../../db/client.js';
import { AppError } from '../../lib/errors.js';
import { provider, sourceJson, sourceText } from './provider.js';
import { describeWeather } from '../weather.js';
import { eventById } from '../events.js';
import { serializeArticle } from '../news.js';
import { storedFeatures } from './store.js';
import { listLayers } from './layers.js';
import { timeRange, publicUrl } from './geo.js';
import { jsonStatRows } from '../signals/json-stat.js';
import extras from '../../../prisma/data/country-extras.json' with { type: 'json' };
import { recordSource } from './sources.js';
import { decodeHTML } from 'entities';
import { getPreferences } from '../preferences.js';
import { localizedPlace, type PlaceLanguage } from '../place-names.js';
import { countryDisplayName, countryIndicatorName } from './country-presentation.js';
import { countryEventIds, countryArticleIds } from './country-records.js';
import { feedHealth } from '../feed-health.js';
const wbRow = z.object({
  indicator: z.object({ id: z.string(), value: z.string() }),
  date: z.string(),
  value: z.number().nullable(),
});
const wbSchema = z.tuple([z.unknown(), z.array(wbRow)]);
const indicatorInfo: Record<string, { name: string; unit: string }> = {
  'NY.GDP.MKTP.CD': { name: 'GDP', unit: 'USD' },
  'NY.GDP.MKTP.KD.ZG': { name: 'Real GDP growth', unit: '%' },
  'FP.CPI.TOTL.ZG': { name: 'CPI inflation', unit: '%' },
  'SL.UEM.TOTL.ZS': { name: 'Unemployment', unit: '%' },
};
export async function requireCountry(iso: string) {
  const code = z
      .string()
      .regex(/^[a-zA-Z]{2}$/)
      .parse(iso)
      .toUpperCase(),
    country = await db.gazetteerCountry.findUnique({ where: { iso2: code } });
  if (!country) throw new AppError(404, 'COUNTRY_NOT_FOUND', 'Unknown country.');
  return country;
}
export async function worldBank(iso2: string) {
  const year = new Date().getUTCFullYear(),
    ids = [...Object.keys(indicatorInfo), 'SP.POP.TOTL'];
  return provider('worldbank', `country:wb:${iso2}`, 86400_000, wbSchema.parse, () =>
    sourceJson(
      `https://api.worldbank.org/v2/country/${iso2}/indicator/${ids.join(';')}?source=2&format=json&date=${year - 7}:${year}&per_page=100`,
    ).then(wbSchema.parse),
  );
}
const pxMetadata = z.object({
  variables: z.array(
    z.object({ code: z.string(), values: z.array(z.string()), valueTexts: z.array(z.string()) }),
  ),
});
const tradeSchema = z.object({
  year: z.number(),
  exportsEur: z.number().nullable(),
  importsEur: z.number().nullable(),
});
export const tradeUrl =
  'https://andmed.stat.ee/api/v1/en/statsql/majandus/valiskaubandus/kaupade_vk/VKK12';
export async function tradeWithEstonia(iso2: string) {
  if (iso2 === 'EE')
    return { data: null, available: false, updatedAt: new Date().toISOString(), stale: false };
  return provider('stat-ee', `country:trade:${iso2}`, 86400_000, tradeSchema.parse, async () => {
    const meta = pxMetadata.parse(await sourceJson(tradeUrl)),
      months = meta.variables.find((v) => v.code === 'TIME')?.values ?? [],
      country = meta.variables.find((v) => v.code === 'PART_COUNTRY');
    if (!country?.values.includes(iso2)) throw new Error('COUNTRY_NOT_IN_TRADE_TABLE');
    const years = [...new Set(months.map((month) => month.slice(0, 4)))].sort().reverse(),
      year = years.find((y) => months.filter((month) => month.startsWith(y)).length === 12);
    if (!year) throw new Error('NO_COMPLETE_TRADE_YEAR');
    const body = {
      query: meta.variables.map((v) => ({
        code: v.code,
        selection: {
          filter: 'item',
          values:
            v.code === 'FLOW'
              ? ['EXP', 'IMP']
              : v.code === 'PART_COUNTRY'
                ? [iso2]
                : v.code === 'TIME'
                  ? months.filter((month) => month.startsWith(year))
                  : ['TRD_VAL'],
        },
      })),
      response: { format: 'json-stat2' },
    };
    const rows = jsonStatRows(await sourceJson(tradeUrl, { method: 'POST', body }));
    const sum = (flow: string) => {
      const values = rows.filter((row) => row.dimensions.FLOW === flow);
      return values.length === 12 && values.every((v) => v.value !== null)
        ? values.reduce((total, row) => total + row.value!, 0)
        : null;
    };
    return { year: Number(year), exportsEur: sum('EXP'), importsEur: sum('IMP') };
  });
}
const advisorySchema = z.object({
  exists: z.boolean(),
  title: z.string().nullable(),
  url: z.string().nullable(),
});
const explicitSlugs: Record<string, string> = {
  GB: 'suurbritannia',
  US: 'ameerika-uhendriigid',
  AE: 'araabia-uhendemiraadid',
  KR: 'louna-korea',
  KP: 'pohja-korea',
  CZ: 'tsehhi',
};
export async function travelAdvisory(iso2: string, nameEt: string) {
  return provider('mfa', `country:advisory:${iso2}`, 86400_000, advisorySchema.parse, async () => {
    const home = await sourceText('https://reisitargalt.vm.ee/');
    const links = [
      ...home.matchAll(/href=["']((?:https:\/\/reisitargalt\.vm\.ee)?\/sihtkoht\/[^"'#?]+)["']/g),
    ].map((match) => new URL(match[1]!, 'https://reisitargalt.vm.ee').href);
    const slug =
        explicitSlugs[iso2] ??
        nameEt
          .toLowerCase()
          .normalize('NFD')
          .replace(/\p{M}/gu, '')
          .replaceAll('õ', 'o')
          .replaceAll('š', 's')
          .replaceAll('ž', 'z')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
      url = `https://reisitargalt.vm.ee/sihtkoht/${slug}/`;
    if (!links.length) throw new Error('MFA_INDEX_UNAVAILABLE');
    const known = links.find((link) => link.replace(/\/$/, '') === url.replace(/\/$/, ''));
    if (!known) return { exists: false, title: null, url: null };
    const html = await sourceText(known);
    if (!html.includes('reisitargalt')) throw new Error('INVALID_MFA_PAGE');
    const title =
      html
        .match(/<title>([\s\S]*?)<\/title>/i)?.[1]
        ?.replace(/\s*[–|\-]\s*Reisi.*$/i, '')
        .trim() ?? nameEt;
    return {
      exists: true,
      title: decodeHTML(title).replace(/\s*[–|\-]\s*Reisi.*$/i, ''),
      url: publicUrl(known, url),
    };
  });
}
export async function capitalWeather(iso2: string, capital: string | null) {
  const city = await db.gazetteerCity.findFirst({
    where: { countryIso2: iso2, isCapital: true },
    orderBy: { population: 'desc' },
  });
  const schema = z.object({
    capital: z.string().nullable(),
    tempC: z.number(),
    windMs: z.number(),
    code: z.number(),
    description_et: z.string(),
    description_en: z.string(),
    observedAt: z.string(),
  });
  return provider('capital-weather', `country:weather:${iso2}`, 900_000, schema.parse, async () => {
    if (!city || !capital) throw new Error('CAPITAL_COORDINATES_UNAVAILABLE');
    const input = z
      .object({
        current: z.object({
          time: z.number(),
          temperature_2m: z.number(),
          wind_speed_10m: z.number(),
          weather_code: z.number(),
        }),
      })
      .parse(
        await sourceJson(
          `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,wind_speed_10m,weather_code&wind_speed_unit=ms&timeformat=unixtime&timezone=UTC`,
        ),
      ).current;
    return {
      capital,
      tempC: input.temperature_2m,
      windMs: input.wind_speed_10m,
      code: input.weather_code,
      description_et: describeWeather(input.weather_code, 'et'),
      description_en: describeWeather(input.weather_code, 'en'),
      observedAt: new Date(input.time * 1000).toISOString(),
    };
  });
}
const fxSchema = z.object({
  base: z.literal('EUR'),
  date: z.string(),
  rates: z.record(z.string(), z.number().positive()),
});
export function countryFx() {
  return provider('ecb-fx', 'country:fx', 6 * 3600_000, fxSchema.parse, () =>
    sourceJson('https://api.frankfurter.dev/v1/latest?base=EUR').then(fxSchema.parse),
  );
}
export async function countryPage(iso: string, userId?: string, requestedLanguage?: PlaceLanguage) {
  await (await import('../flags/index.js')).assertUserFeature('data.countries', userId);
  const country = await requireCountry(iso),
    extra = extras.find((item) => item.iso2 === country.iso2)!,
    now = new Date().toISOString(),
    language = requestedLanguage ?? (userId ? (await getPreferences(userId)).language : 'et');
  await recordSource('country-reference', true).catch(() => undefined);
  const results = await Promise.allSettled([
    worldBank(country.iso2),
    tradeWithEstonia(country.iso2),
    travelAdvisory(country.iso2, country.nameEt),
    capitalWeather(country.iso2, extra.capital),
    countryFx(),
    countryEventIds(country.iso2, {
      since: new Date(Date.now() - 86400000),
      limit: 10,
      order: 'importance',
    }),
    db.gazetteerCity.findFirst({
      where: { countryIso2: country.iso2, isCapital: true },
      orderBy: { population: 'desc' },
    }),
  ]);
  const unavailable = { data: null, available: false, updatedAt: now, stale: true };
  const wb = results[0].status === 'fulfilled' ? results[0].value : unavailable;
  const trade = results[1].status === 'fulfilled' ? results[1].value : unavailable;
  const advisory = results[2].status === 'fulfilled' ? results[2].value : unavailable;
  const weather = results[3].status === 'fulfilled' ? results[3].value : unavailable;
  const fx = results[4].status === 'fulfilled' ? results[4].value : unavailable;
  const events = results[5].status === 'fulfilled' ? results[5].value : [];
  const capitalCity = results[6].status === 'fulfilled' ? results[6].value : null;
  const meta = <T>(result: {
    data: T | null;
    available: boolean;
    updatedAt: string;
    stale: boolean;
  }) => ({ available: result.available, updatedAt: result.updatedAt, stale: result.stale });
  const sourceRows = wb.data?.[1] ?? [],
    population = sourceRows
      .filter((row) => row.indicator.id === 'SP.POP.TOTL' && row.value !== null)
      .sort((a, b) => b.date.localeCompare(a.date))[0],
    items = Object.entries(indicatorInfo).map(([id, info]) => {
      const rows = sourceRows
          .filter((row) => row.indicator.id === id)
          .sort((a, b) => b.date.localeCompare(a.date)),
        latest = rows.find((row) => row.value !== null)?.date;
      return {
        id,
        ...info,
        name: countryIndicatorName(id, language, info.name),
        values: rows
          .filter((row) => !latest || row.date <= latest)
          .slice(0, 5)
          .map((row) => ({ year: Number(row.date), value: row.value }))
          .reverse(),
      };
    });
  const currency = extra.currencies[0] ?? null,
    rate = currency === 'EUR' ? 1 : currency ? (fx.data?.rates[currency] ?? null) : null,
    currencyNames = z.record(z.string(), z.string()).parse(extra.currencyNames),
    capital = extra.capital
      ? capitalCity
        ? (await localizedPlace(capitalCity, language)).name
        : extra.capital
      : null;
  const layers = await storedFeatures({
    iso2: country.iso2,
    from: new Date(Date.now() - 86400_000),
    to: new Date(),
    limit: 100,
    current: true,
  });
  const eventResults = await Promise.allSettled(
    events.map((row) => eventById(row.id, userId, language)),
  );
  const activeEvents = eventResults.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    ),
    newsStale = await feedHealth().then(
      (health) => health.stale,
      () => true,
    );
  const mapStatus = await listLayers(),
    unavailableReasons = [
      ...new Map(
        mapStatus.layers
          .flatMap((layer) => layer.unavailableReasons)
          .map((reason) => [reason.sourceId, reason]),
      ).values(),
    ];
  const available = Boolean(extra),
    stale =
      wb.stale ||
      trade.stale ||
      advisory.stale ||
      weather.stale ||
      fx.stale ||
      newsStale ||
      mapStatus.stale;
  const response = {
    iso2: country.iso2,
    name: language === 'et' ? country.nameEt : country.nameEn,
    name_et: country.nameEt,
    name_en: country.nameEn,
    language,
    profile: {
      capital,
      population: population?.value ?? null,
      populationYear: population ? Number(population.date) : null,
      currencies: extra.currencies.map((code) => ({
        code,
        name: countryDisplayName('currency', code, language, currencyNames[code] ?? null),
      })),
      languages: extra.languageCodes.length
        ? extra.languageCodes.map(
            (code, index) =>
              countryDisplayName('language', code, language, extra.languages[index] ?? code)!,
          )
        : extra.languages,
      flagSvgUrl: extra.flagSvgUrl,
      lat: country.lat,
      lon: country.lon,
      source: 'mledoze countries / World Bank',
      sourceUrl: 'https://github.com/mledoze/countries',
      available: true,
      updatedAt: wb.updatedAt,
      stale: wb.stale,
    },
    indicators: {
      items,
      source: 'World Bank WDI',
      sourceUrl: `https://api.worldbank.org/v2/country/${country.iso2}/indicator`,
      ...meta(wb),
    },
    exchangeRate: {
      base: 'EUR' as const,
      code: currency,
      rate,
      date: currency === 'EUR' ? new Date().toISOString().slice(0, 10) : (fx.data?.date ?? null),
      source: 'Frankfurter / ECB',
      available: rate !== null,
      updatedAt: fx.updatedAt,
      stale: currency === 'EUR' ? false : fx.stale,
    },
    weather: {
      capital,
      tempC: weather.data?.tempC ?? null,
      windMs: weather.data?.windMs ?? null,
      code: weather.data?.code ?? null,
      description_et: weather.data?.description_et ?? null,
      description_en: weather.data?.description_en ?? null,
      description: weather.data ? describeWeather(weather.data.code, language) : null,
      observedAt: weather.data?.observedAt ?? null,
      source: 'Open-Meteo',
      ...meta(weather),
    },
    events: activeEvents,
    layers: {
      type: 'FeatureCollection' as const,
      ...layers,
      layer: null,
      query: { bbox: null, from: new Date(Date.now() - 86400_000).toISOString(), to: now },
      available: mapStatus.layers.some((layer) => layer.available),
      attribution: 'Original layer providers; Natural Earth country association',
      unavailableReasons,
      updatedAt: now,
      stale: mapStatus.stale,
    },
    estonia: {
      trade: {
        year: trade.data?.year ?? null,
        exportsEur: trade.data?.exportsEur ?? null,
        importsEur: trade.data?.importsEur ?? null,
        source: 'Statistics Estonia VKK12',
        sourceUrl: tradeUrl,
        ...meta(trade),
      },
      travelAdvisory: {
        exists: advisory.data?.exists ?? null,
        title: advisory.data?.title ?? null,
        url: advisory.data?.url ?? null,
        source: 'Estonian MFA / Reisi Targalt',
        ...meta(advisory),
      },
    },
    available,
    updatedAt: now,
    stale,
  };
  const { snapshotSection } = await import('../sections.js');
  return {
    ...response,
    sections: {
      profile: snapshotSection(response.profile, response.profile.stale),
      indicators: snapshotSection(wb.data ? response.indicators : null, wb.stale),
      exchangeRate: snapshotSection(
        rate !== null ? response.exchangeRate : null,
        response.exchangeRate.stale,
      ),
      weather: snapshotSection(weather.data ? response.weather : null, weather.stale),
      events: snapshotSection(
        response.events,
        newsStale || eventResults.some((result) => result.status === 'rejected'),
      ),
      layers: snapshotSection(response.layers, response.layers.stale),
      trade: snapshotSection(trade.data ? response.estonia.trade : null, trade.stale),
      travelAdvisory: snapshotSection(
        advisory.data ? response.estonia.travelAdvisory : null,
        advisory.stale,
      ),
    },
  };
}
export async function countryTimeline(
  iso: string,
  input: { from?: string; to?: string; limit?: number; language?: PlaceLanguage },
  userId?: string,
) {
  const country = await requireCountry(iso),
    range = timeRange(input),
    limit = input.limit ?? 100,
    language = input.language ?? (userId ? (await getPreferences(userId)).language : 'et');
  const [articleIds, eventIds] = await Promise.all([
    countryArticleIds(country.iso2, range.from, range.to, limit + 1),
    countryEventIds(country.iso2, {
      from: range.from,
      to: range.to,
      limit: limit + 1,
      order: 'time',
    }),
  ]);
  const rows = await db.article.findMany({
    where: { id: { in: articleIds.slice(0, limit).map((row) => row.id) } },
    include: { source: true, saved: { where: { userId: userId ?? '' }, select: { userId: true } } },
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
  });
  return {
    iso2: country.iso2,
    language,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    events: await Promise.all(
      eventIds.slice(0, limit).map((row) => eventById(row.id, userId, language)),
    ),
    news: await Promise.all(
      rows.map(async (row) => {
        const article = serializeArticle(row);
        return article.location
          ? { ...article, location: await localizedPlace(article.location, language) }
          : article;
      }),
    ),
    truncated: articleIds.length > limit || eventIds.length > limit,
    available: true,
    updatedAt: new Date().toISOString(),
    stale: (await feedHealth()).stale,
  };
}
