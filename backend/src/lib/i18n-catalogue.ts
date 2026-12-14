import { createHash } from 'node:crypto';
import { uiCatalogueMessages } from './localization.js';
import { UI_LOCALES } from './ui-locale.js';
import { interfaceCopy, localeRecord, sortedMessages } from './interface-copy.js';
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function interfaceCatalogueReport() {
  if (!interfaceCopy.complete) return { complete: false as const, copy: interfaceCopy.reports };
  const messages = localeRecord(() => ({}) as Record<string, string>);
  for (const locale of UI_LOCALES) messages[locale] = sortedMessages(uiCatalogueMessages(locale));
  const expected = [
    ...new Set(UI_LOCALES.flatMap((locale) => Object.keys(messages[locale]))),
  ].sort();
  const locales = localeRecord(() => ({
    translatedKeys: 0,
    missingKeys: [] as string[],
    invalidKeys: [] as string[],
  }));
  for (const locale of UI_LOCALES)
    locales[locale] = {
      translatedKeys: Object.keys(messages[locale]).length,
      missingKeys: expected.filter((key) => !messages[locale][key]?.trim()),
      invalidKeys: expected.filter((key) =>
        /\uFFFD|\?{2,}|\p{L}\?\p{L}/u.test(messages[locale][key] ?? ''),
      ),
    };
  const extraKeys = new Set(Object.keys(interfaceCopy.messages.et));
  const subsets = {
    core: new Set(expected.filter((key) => !extraKeys.has(key))),
    ...interfaceCopy.namespaces,
  };
  const bundles = Object.fromEntries(
    Object.entries(subsets).map(([namespace, keys]) => {
      const values = localeRecord(() => ({}) as Record<string, string>);
      for (const locale of UI_LOCALES)
        values[locale] = sortedMessages(
          Object.fromEntries([...keys].map((key) => [key, messages[locale][key]!])),
        );
      return [namespace, { keys: keys.size, hash: hash(values) }];
    }),
  );
  return {
    complete: UI_LOCALES.every(
      (locale) => !locales[locale].missingKeys.length && !locales[locale].invalidKeys.length,
    ),
    totalKeys: expected.length,
    locales,
    bundleVersion: hash(messages),
    bundles,
  };
}
