import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  collectApiErrors,
  frameworkErrors,
  documentedErrorStatuses,
  type ErrorEntry,
} from './api-error-inventory.js';
import { apiErrorCatalog } from '../src/api/conventions/error-catalog.js';
import { assertUiCatalogues } from '../src/lib/localization.js';
import { assertDataLabels } from '../src/lib/ui-data.js';
import { collectFixedUiLabels } from './ui-label-inventory.js';
import { interfaceCatalogueReport } from '../src/lib/i18n-catalogue.js';
async function files(dir: string): Promise<string[]> {
  const result: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'mocks') result.push(...(await files(name)));
    else if (entry.isFile() && entry.name.endsWith('.ts')) result.push(name);
  }
  return result.sort();
}
const inventory = new Map<string, ErrorEntry>(
  Object.entries(frameworkErrors).map(([code, status]) => [
    code,
    { statuses: new Set([status]), messages: new Set<string>() },
  ]),
);
const fixedLabels = new Set<string>();
for (const file of await files('src')) {
  const code = await readFile(file, 'utf8');
  collectApiErrors(code, file, inventory);
  collectFixedUiLabels(code, file, fixedLabels);
}
for (const [code, statuses] of Object.entries(documentedErrorStatuses)) {
  const entry = inventory.get(code);
  if (!entry) throw new Error('Documented status references an absent HTTP code: ' + code);
  for (const status of statuses) entry.statuses.add(status);
}
const documented: Record<string, { httpStatuses: number[]; meaning: string; recovery: string }> =
  apiErrorCatalog;
const sorted = (values: Iterable<string>) => [...values].sort();
if (JSON.stringify(sorted(inventory.keys())) !== JSON.stringify(sorted(Object.keys(documented))))
  throw new Error(
    'HTTP error codes changed. Missing interface messages: ' +
      sorted(inventory.keys())
        .filter((code) => !documented[code])
        .join(', ') +
      '; obsolete: ' +
      Object.keys(documented)
        .filter((code) => !inventory.has(code))
        .join(', '),
  );
for (const [code, entry] of inventory) {
  const statuses = [...entry.statuses].sort((a, b) => a - b);
  if (JSON.stringify(statuses) !== JSON.stringify(documented[code]!.httpStatuses))
    throw new Error('Review HTTP statuses for ' + code + ': ' + statuses.join(','));
}
const file = 'src/lib/error-codes.json',
  source = await readFile(file, 'utf8'),
  previous = JSON.parse(source) as Record<string, number>,
  defaults = Object.fromEntries(
    Object.entries(documented).map(([code, entry]) => [
      code,
      entry.httpStatuses.includes(previous[code]!) ? previous[code] : entry.httpStatuses[0],
    ]),
  ),
  value = JSON.stringify(defaults, null, 2) + '\n';
if (process.argv.includes('--write')) {
  await writeFile(file, value);
  console.log('Recorded ' + inventory.size + ' reviewed HTTP error codes.');
} else {
  if (source.replaceAll('\r\n', '\n') !== value)
    throw new Error(
      'Generated HTTP error defaults differ; run the localization checker with --write and review.',
    );
  console.log(
    'Localized catalogue and defaults cover ' + inventory.size + ' actual HTTP error codes.',
  );
}
const i18nReport = interfaceCatalogueReport();
if (!i18nReport.complete)
  throw new Error('Interface translations are incomplete: ' + JSON.stringify(i18nReport));
console.log('Interface catalogues: ' + JSON.stringify(assertUiCatalogues()));
console.log('Fixed data labels: ' + JSON.stringify(assertDataLabels(fixedLabels)));
