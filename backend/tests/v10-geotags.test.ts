import { it, expect } from 'vitest';
import fixture from './fixtures/v10-geotags.json' with { type: 'json' };
import countries from '../prisma/data/gazetteer-countries.json' with { type: 'json' };
import cities from '../prisma/data/gazetteer-cities.json' with { type: 'json' };
import { createGeotagger } from '../src/services/geotagging.js';
const tag = createGeotagger(countries, cities);
for (const example of fixture) {
  const [title, primary, mentioned] = example as [string, string | null, string[]];
  it('resolves actor and ambiguity: ' + title, () => {
    const result = tag(title, '');
    expect(result.primaryCountry).toBe(primary);
    for (const iso2 of mentioned)
      expect(result.mentionedCountries.map((t) => t.iso2)).toContain(iso2);
    if (primary === null) expect(result.countries).toEqual([]);
    else expect(result.countries[0]!.iso2).toBe(primary);
  });
}
it('does not let a summary capital override the headline actor', () => {
  const result = tag(
    'Estonia closes its border with Russia',
    'Moscow officials in Russia reacted to the Estonian decision.',
  );
  expect(result.primaryCountry).toBe('EE');
  expect(result.location!.name).toBe('Estonia');
});
it('uses a country centroid for capital metonyms and coordinates for literal places', () => {
  expect(tag('Moscow says Estonia must reopen border', '').location!.name).toBe('Russia');
  expect(tag('Thousands march in Moscow', '').location!.name).toBe('Moscow');
});
