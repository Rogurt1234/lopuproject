import reference from './regions.json' with { type: 'json' };
import { coverageReference, type coverageRegion } from '../../api/coverage-types.js';
import { z } from 'zod';
const parsed = coverageReference.parse(reference),
  countries = new Map(parsed.mappings.map((row) => [row.iso2, row.region]));
export const coverageRegionReference = () => coverageReference.parse(parsed);
export const coverageCredit = parsed.attribution;
export const regionNames: Record<z.infer<typeof coverageRegion>, { et: string; en: string }> = {
  estonia: { et: 'Eesti', en: 'Estonia' },
  europe: { et: 'Euroopa', en: 'Europe' },
  americas: { et: 'Ameerika', en: 'Americas' },
  asia: { et: 'Aasia', en: 'Asia' },
  africa: { et: 'Aafrika', en: 'Africa' },
  oceania: { et: 'Okeaania', en: 'Oceania' },
  antarctica: { et: 'Antarktika', en: 'Antarctica' },
  unknown: { et: 'Teadmata', en: 'Unknown' },
};
const regionKeys = {
  Europe: 'europe',
  Americas: 'americas',
  Asia: 'asia',
  Africa: 'africa',
  Oceania: 'oceania',
  Antarctic: 'antarctica',
} as const;
export function publisherRegion(values: readonly (string | null)[]) {
  const distinct = new Set(values.map((value) => (value && countries.has(value) ? value : null))),
    country = distinct.size === 1 ? ([...distinct][0] ?? null) : null;
  return {
    countryIso2: country,
    region:
      country === 'EE'
        ? ('estonia' as const)
        : country
          ? regionKeys[countries.get(country)!]
          : ('unknown' as const),
  };
}
