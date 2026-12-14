import { it, expect } from 'vitest';
import { matchesCompany } from '../src/services/market-insights.js';
const cases: [string, string, string, string, boolean][] = [
  [
    'Eesti majandus kasvas',
    'Inflatsioon langes. LHV analüütik kommenteeris aruannet.',
    'LHV1T',
    'LHV Group',
    false,
  ],
  [
    'Eesti majandus kasvas',
    'LHV Panga analüütik hindas majanduskasvu. Muud teemad.',
    'LHV1T',
    'LHV Group',
    true,
  ],
  ['LHV teenis rekordilise kasumi', '', 'LHV1T', 'LHV Group', true],
  ['LHV1T aktsia tõusis börsil', '', 'LHV1T', 'LHV Group', true],
  ['Rain Lõhmus tutvustas investeerimisplaani', '', 'LHV1T', 'LHV Group', true],
  ['Andres Viisemann kommenteeris pensionifonde', '', 'LHV1T', 'LHV Group', true],
  ['Coop Pank suurendas laenuportfelli', '', 'LHV1T', 'LHV Group', false],
  ['Jensen Huang speaks at Capitol Hill', '', 'NVDA', 'NVIDIA Corporation', true],
  [
    'Local school opens today',
    'Children attended the ceremony. Microsoft donated computers.',
    'MSFT',
    'Microsoft Corporation',
    false,
  ],
  ['Microsoft announces Windows update', '', 'MSFT', 'Microsoft Corporation', true],
  ['Apple harvest is excellent', 'Farm profits increased this year.', 'AAPL', 'Apple Inc.', false],
  ['Apple reports higher iPhone revenue', '', 'AAPL', 'Apple Inc.', true],
  ['Apple Inc. opens an office', '', 'AAPL', 'Apple Inc.', true],
  [
    'Visa requirements change for visitors',
    'Travel agencies reported higher profits.',
    'V',
    'Visa Inc.',
    false,
  ],
  ['Visa payment revenue grows', '', 'V', 'Visa Inc.', true],
  ['Group V shares rise', '', 'V', 'Visa Inc.', false],
  ['Amazon forest restoration attracts investment', '', 'AMZN', 'Amazon.com Inc.', false],
  ['Amazon shares rise after earnings', '', 'AMZN', 'Amazon.com Inc.', true],
  ['Analysts upgrade $AAPLB', '', 'AAPL', 'Apple Inc.', false],
  ['Analysts upgrade $AAPL', '', 'AAPL', 'Apple Inc.', true],
];
for (const [title, summary, symbol, name, expected] of cases)
  it('requires issuer evidence: ' + title, () =>
    expect(matchesCompany(title, summary, symbol, name)).toBe(expected),
  );
