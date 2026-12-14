import { Search } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';

// The dialog (its search code and the dialog primitive) loads when it is first opened.
const SearchDialog = lazy(() => import('./SearchPanel'));
const preload = () => void import('./SearchPanel');

/**
 * Global search (Ctrl+K / ⌘K, or the search button). Pages and commands match locally as you type; stories,
 * stocks, countries and stops come from `/search`. Arrow keys move through every result, Enter opens one, Escape
 * closes. A command that cannot be undone asks for a second Enter. A typo-tolerant match is labelled as similar.
 */
export function SearchButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        className="inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-md px-2 text-muted hover:bg-sunken hover:text-ink"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
        onPointerEnter={preload}
        onFocus={preload}
      >
        <Search aria-hidden="true" className="size-4" />
        {/* Name from content, so the visible shortcut is part of it. */}
        <span className="sr-only">{t.search.title}</span>
        <kbd className="hidden rounded-sm border border-rule px-1 font-sans text-[11px] xl:inline">Ctrl+K</kbd>
      </button>
      {open && (
        <Suspense fallback={null}>
          <SearchDialog onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
