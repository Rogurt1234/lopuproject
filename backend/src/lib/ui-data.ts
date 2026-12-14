import { z } from 'zod';
import labelInput from './ui-labels.json' with { type: 'json' };
import weatherInput from './ui-weather.json' with { type: 'json' };
import outlookInput from './ui-outlook.json' with { type: 'json' };
import countryExtras from '../../prisma/data/country-extras.json' with { type: 'json' };
import { UI_LOCALES, uiTextSchema, type UiLocale } from './ui-locale.js';

const labels = z.record(z.string(), uiTextSchema).parse(labelInput),
  weather = z.record(z.string(), uiTextSchema).parse(weatherInput),
  outlook = z.record(z.string(), uiTextSchema).parse(outlookInput);
const languages = new Map(countryExtras.map((country) => [country.iso2, country.languageCodes]));
const indicators: Record<string, string> = {
  'NY.GDP.MKTP.CD': 'GDP',
  'NY.GDP.MKTP.KD.ZG': 'Real GDP growth',
  'FP.CPI.TOTL.ZG': 'CPI inflation',
  'SL.UEM.TOTL.ZS': 'Unemployment',
};
const displayNames = new Map<string, Intl.DisplayNames>();
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
export function dataDisplayName(
  type: 'region' | 'currency' | 'language',
  code: string,
  locale: UiLocale,
) {
  if (!Intl.DisplayNames.supportedLocalesOf([locale]).length) return null;
  try {
    const key = type + ':' + locale;
    let names = displayNames.get(key);
    if (!names) {
      names = new Intl.DisplayNames(locale, { type, fallback: 'none' });
      displayNames.set(key, names);
    }
    const name = names.of(code);
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}
export function dataLabel(english: string, locale: UiLocale) {
  return labels[english]?.[locale] ?? null;
}
export function selectedDataLabel(value: Record<string, unknown>, field: string, locale: UiLocale) {
  if (field === 'name' && typeof value.iso2 === 'string')
    return dataDisplayName('region', value.iso2, locale);
  const supplied = value[field + '_' + locale],
    english = value[field + '_en'];
  return typeof supplied === 'string'
    ? supplied
    : typeof english === 'string'
      ? dataLabel(english, locale)
      : null;
}
export function weatherDataLabel(code: unknown, locale: UiLocale, unknownLabel: string) {
  return typeof code === 'number' ? (weather[String(code)]?.[locale] ?? unknownLabel) : null;
}
export function countryProfileLabels(
  value: Record<string, unknown>,
  iso2: string | undefined,
  locale: UiLocale,
) {
  const currencies = Array.isArray(value.currencies) ? value.currencies : [],
    observed = Array.isArray(value.languages) ? value.languages : [],
    codes = iso2 ? (languages.get(iso2) ?? []) : [];
  return {
    currencies: currencies.flatMap((row) =>
      object(row) && typeof row.code === 'string'
        ? [{ code: row.code, name: dataDisplayName('currency', row.code, locale) }]
        : [],
    ),
    languages:
      observed.length === codes.length
        ? codes.map((code) => ({ code, name: dataDisplayName('language', code, locale) }))
        : [],
  };
}
export function indicatorDataLabel(id: unknown, locale: UiLocale) {
  return typeof id === 'string' && indicators[id] ? dataLabel(indicators[id], locale) : null;
}
export function outlookDataText(day: Record<string, unknown>, locale: UiLocale) {
  const price =
    object(day.averageFinal) &&
    day.averageFinal.currency === 'EUR' &&
    day.averageFinal.unit === 'c/kWh' &&
    day.averageFinal.incVat === true
      ? day.averageFinal.amount
      : day.avgFinalCentsKwh;
  if (
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    typeof day.date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day.date) ||
    !['official', 'forecast', 'mixed'].includes(String(day.source)) ||
    !['cheap', 'typical', 'expensive'].includes(String(day.outlook))
  )
    return null;
  const date = new Date(day.date + 'T12:00:00Z');
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== day.date) return null;
  const values: Record<string, string> = {
    date:
      new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(date) +
      ', ' +
      day.date.slice(8, 10) +
      '.' +
      day.date.slice(5, 7),
    basis: outlook[day.source === 'official' ? 'published' : String(day.source)]![locale],
    outlook: outlook[String(day.outlook)]![locale],
    price: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(price),
    uncertain: day.source === 'official' ? '' : outlook.uncertain![locale],
  };
  return outlook
    .template![locale].replace(/\{(\w+)\}/g, (_match: string, key: string) => values[key]!)
    .trim();
}
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export function dataLabelMessages(locale: UiLocale) {
  const entries = [
    ...Object.entries(labels).map(([key, row]) => ['dataLabel.' + slug(key), row[locale]]),
    ...Object.entries(weather).map(([key, row]) => ['weather.wmo.' + key, row[locale]]),
    ...Object.entries(outlook).map(([key, row]) => ['outlook.' + key, row[locale]]),
  ];
  if (new Set(entries.map(([key]) => key)).size !== entries.length)
    throw new Error('Colliding interface translation keys');
  return Object.fromEntries(entries) as Record<string, string>;
}
export function assertDataLabels(fixedEnglish: Iterable<string> = []) {
  for (const text of fixedEnglish)
    if (!labels[text]) throw new Error('Missing fixed interface label: ' + text);
  if (Intl.DisplayNames.supportedLocalesOf(UI_LOCALES).length !== UI_LOCALES.length)
    throw new Error('Full ICU interface locales are required');
  const tokens = ['basis', 'date', 'outlook', 'price', 'uncertain'].join(',');
  for (const locale of UI_LOCALES) {
    if (
      [...outlook.template![locale].matchAll(/\{(\w+)\}/g)]
        .map((match) => match[1])
        .sort()
        .join(',') !== tokens
    )
      throw new Error('Outlook template arguments changed: ' + locale);
  }
  return {
    labels: Object.keys(labels).length,
    weatherCodes: Object.keys(weather).length,
    outlookStrings: Object.keys(outlook).length,
  };
}
