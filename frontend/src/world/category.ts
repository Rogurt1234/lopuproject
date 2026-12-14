import { api } from '../api/endpoints';
import { useCatalog } from '../api/queries';
import { CATEGORY_IDS } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import type { Messages } from '../i18n/et';

/** Event categories are an open string in the contract; these are the ones with a bundled label. */
const EVENT_CATEGORY_IDS = [...CATEGORY_IDS, 'world', 'disaster', 'lifestyle'] as const;
export type EventCategory = (typeof EVENT_CATEGORY_IDS)[number];

const isEventCategory = (value: string): value is EventCategory =>
  (EVENT_CATEGORY_IDS as readonly string[]).includes(value);

/** Event and article categories come from a contract vocabulary; anything unexpected is shown as-is. */
export function categoryLabel(category: string, t: Messages): string {
  return isEventCategory(category) ? t.categories[category] : category;
}

/** Category names as the news catalog translates them, falling back to the bundled labels. */
export function useCategoryName(): (category: string) => string {
  const { t, lang } = useI18n();
  const catalog = useCatalog('news', api.newsCatalog);
  return (category) => {
    const entry = catalog.data?.categories.find((item) => item.id === category);
    const name = entry ? (entry as Record<string, unknown>)[`name_${lang}`] : undefined;
    return typeof name === 'string' && name ? name : categoryLabel(category, t);
  };
}
