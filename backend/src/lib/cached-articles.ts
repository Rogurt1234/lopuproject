import type { Prisma } from '@prisma/client';
import { canonicalCategory } from './news-categories.js';
export function upgradeCachedArticles(value: Prisma.JsonValue): Prisma.JsonValue {
  if (Array.isArray(value)) return value.map(upgradeCachedArticles);
  if (!value || typeof value !== 'object') return value;
  const result = Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, upgradeCachedArticles(item ?? null)]),
  );
  if (
    typeof value.title === 'string' &&
    typeof value.summary === 'string' &&
    typeof value.source === 'string' &&
    typeof value.publishedAt === 'string'
  ) {
    const countries = Array.isArray(value.countries) ? value.countries : [];
    const first = countries[0];
    const primary =
      typeof first === 'object' &&
      first !== null &&
      !Array.isArray(first) &&
      typeof first.iso2 === 'string'
        ? first.iso2
        : null;
    return {
      ...result,
      category: canonicalCategory(typeof value.category === 'string' ? value.category : 'muu'),
      countries,
      location: value.location ?? null,
      primaryCountry: value.primaryCountry ?? primary,
      mentionedCountries: value.mentionedCountries ?? countries.slice(1),
      publishedAtEstimated:
        typeof value.publishedAtEstimated === 'boolean' ? value.publishedAtEstimated : true,
    };
  }
  if (Array.isArray(value.articles) && typeof value.category === 'string')
    return { ...result, category: canonicalCategory(value.category) };
  return result;
}
