import type { Language } from '../api/types';

/** Picks `<field>_<lang>` from an API object (name_ru, description_et, …), falling back to Estonian. */
export function localise(entry: object, field: string, lang: Language): string {
  const record = entry as Record<string, unknown>;
  const value = record[`${field}_${lang}`] ?? record[`${field}_et`];
  return typeof value === 'string' ? value : '';
}

/** A catalogue entry's name in the reader's language (`name_et`, `name_en`), falling back to Estonian. */
export function localName(entry: { name_et: string; name_en: string; name_ru?: string }, lang: 'et' | 'en'): string {
  const value = (entry as Record<string, unknown>)[`name_${lang}`];
  return typeof value === 'string' && value ? value : entry.name_et;
}
