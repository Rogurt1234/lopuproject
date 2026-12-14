import settings from '../api/settings-copy.json' with { type: 'json' };
import activity from '../api/activity-copy.json' with { type: 'json' };
import search from '../api/search-copy.json' with { type: 'json' };
import { UI_LOCALES, type UiLocale } from './ui-locale.js';

export const localeRecord = <T>(make: () => T): Record<UiLocale, T> => ({
  et: make(),
  en: make(),
});
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
export const sortedMessages = (value: Record<string, string>) =>
  Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
export function collectInterfaceCopy(sources: Record<string, unknown>) {
  const messages = localeRecord(() => ({}) as Record<string, string>);
  const reports = localeRecord(() => ({
    missingKeys: [] as string[],
    invalidKeys: [] as string[],
  }));
  const keys = new Set<string>(),
    namespaces: Record<string, Set<string>> = {};
  function walk(value: unknown, key: string, namespace: string) {
    if (object(value) && UI_LOCALES.some((locale) => typeof value[locale] === 'string')) {
      const duplicate = keys.has(key);
      keys.add(key);
      namespaces[namespace]!.add(key);
      for (const locale of UI_LOCALES) {
        const text = value[locale];
        if (typeof text !== 'string' || !text.trim()) reports[locale].missingKeys.push(key);
        else {
          messages[locale][key] = text;
          if (duplicate || /\uFFFD|\?{2,}|\p{L}\?\p{L}/u.test(text))
            reports[locale].invalidKeys.push(key);
        }
      }
      return;
    }
    if (Array.isArray(value))
      value.forEach((child, index) =>
        walk(
          child,
          key + '.' + (object(child) && typeof child.id === 'string' ? child.id : String(index)),
          namespace,
        ),
      );
    else if (object(value))
      for (const [part, child] of Object.entries(value)) walk(child, key + '.' + part, namespace);
  }
  for (const [namespace, value] of Object.entries(sources)) {
    namespaces[namespace] = new Set();
    walk(value, namespace, namespace);
  }
  return {
    messages,
    reports,
    namespaces,
    expectedKeys: keys.size,
    complete: UI_LOCALES.every(
      (locale) => !reports[locale].missingKeys.length && !reports[locale].invalidKeys.length,
    ),
  };
}
export const interfaceCopy = collectInterfaceCopy({ settings, activity, search });
export function interfaceCopyMessages(locale: UiLocale) {
  if (!interfaceCopy.complete)
    throw new Error('Invalid interface copy: ' + JSON.stringify(interfaceCopy.reports));
  return { ...interfaceCopy.messages[locale] };
}
