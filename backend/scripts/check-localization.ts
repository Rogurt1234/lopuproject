import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { format, resolveConfig } from 'prettier';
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
  previous = JSON.parse(await readFile(file, 'utf8')) as Record<string, number>,
  defaults = Object.fromEntries(
    Object.entries(documented).map(([code, entry]) => [
      code,
      entry.httpStatuses.includes(previous[code]!) ? previous[code] : entry.httpStatuses[0],
    ]),
  ),
  value = JSON.stringify(defaults, null, 2) + '\n';
let markdown =
  '# HTTP error reference\n\n' +
  'Generated from the reviewed contract catalogue. OpenAPI exposes the same entries as x-hommik-errors. Canonical error codes are an enum; legacy JSON retains its string schema. Inspect the actual status and code together. A suggested action never authorizes an automatic mutation retry. Include X-Request-ID when reporting a failure; omit credentials and private payloads.\n\n' +
  'Recovery: correct = fix input; authenticate = establish a valid session/device credential; permissions = check access/feature availability; refresh = reload current state; wait = retry a read later while respecting Retry-After; configure = reconnect/configure the required integration or rights; report = report the request id.\n\n' +
  'SDK-only transport/handler codes and operational log markers are separate from HTTP errors. GBP, NOK, PLN, SEK and USD are currency symbols. STREAM_INTERRUPTED is a log marker.\n\n' +
  '| Code | HTTP status | Meaning | Recovery |\n| --- | --- | --- | --- |\n';
for (const [code, entry] of Object.entries(documented))
  markdown +=
    '| `' +
    code +
    '` | ' +
    entry.httpStatuses.join(', ') +
    ' | ' +
    entry.meaning.replaceAll('|', '\\|').replace(/[\r\n]/g, ' ') +
    ' | ' +
    entry.recovery +
    ' |\n';
markdown = await format(markdown, { ...(await resolveConfig('ERRORS.md')), parser: 'markdown' });
if (process.argv.includes('--write')) {
  await writeFile(file, value);
  await writeFile('ERRORS.md', markdown);
  console.log('Recorded ' + inventory.size + ' reviewed HTTP error codes and their reference.');
} else {
  if (
    (await readFile(file, 'utf8')) !== value ||
    (await readFile('ERRORS.md', 'utf8').catch(() => null)) !== markdown
  )
    throw new Error(
      'Generated HTTP error references differ; run the localization checker with --write and review.',
    );
  console.log(
    'Localized catalogue and reference cover ' + inventory.size + ' actual HTTP error codes.',
  );
}
const i18nReport = interfaceCatalogueReport();
if (!i18nReport.complete)
  throw new Error('Interface translations are incomplete: ' + JSON.stringify(i18nReport));
console.log('Interface catalogues: ' + JSON.stringify(assertUiCatalogues()));
console.log('Fixed data labels: ' + JSON.stringify(assertDataLabels(fixedLabels)));
