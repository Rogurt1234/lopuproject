import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LANGUAGES } from '../api/types';
import { v10 } from '../api/v10';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { setPriceMode } from '../lib/electricity';
import { readStorage, writeStorage } from '../lib/storage';
import { byStory } from '../lib/stories';
import { setTheme } from '../lib/theme';
import { usePrefs } from '../prefs/PrefsProvider';
import { NAV_GROUPS, PROFILE_ITEMS, visibleItems } from './nav';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog';

const RECENT_KEY = 'hommik.search.recent';
const MAX_RECENT = 6;
const DEBOUNCE_MS = 250;

const GROUPS = ['pages', 'commands', 'articles', 'stocks', 'countries', 'stops'] as const;
type Group = (typeof GROUPS)[number];
type Result = { id: string; group: Group; label: string; detail: string; go: () => void; confirm?: boolean };

/** Case- and accent-insensitive "contains", for the local page and command lists. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export default function SearchDialog({ onClose }: { onClose: () => void }) {
  const { t, lang, fmt } = useI18n();
  const id = useId();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { update } = usePrefs();
  const [confirming, setConfirming] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>(
    () =>
      readStorage(RECENT_KEY, (value) =>
        Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null,
      ) ?? [],
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const search = useQuery({
    queryKey: ['search', debounced, lang],
    queryFn: ({ signal }) => v10.search(debounced, lang, signal),
    enabled: debounced.length >= 2,
    placeholderData: (previous) => previous,
  });

  const remember = (term: string) => {
    const next = [term, ...recent.filter((item) => item !== term)].slice(0, MAX_RECENT);
    setRecent(next);
    writeStorage(RECENT_KEY, next);
  };

  // Pages and commands: matched on every keystroke, no request.
  const local = useMemo<Result[]>(() => {
    const term = fold(query.trim());
    if (!term) return [];
    const close = (go: () => void) => () => {
      onClose();
      go();
    };
    const signedIn = Boolean(user);
    const pages: Result[] = [
      ...NAV_GROUPS.flatMap((group) => visibleItems(group.items, signedIn).map((item) => ({ item, detail: group.label(t) }))),
      ...visibleItems(PROFILE_ITEMS, signedIn).map((item) => ({ item, detail: t.nav.account })),
    ].map(({ item, detail }) => ({
      id: `page:${item.to}`,
      group: 'pages',
      label: item.label(t),
      detail,
      go: close(() => navigate(item.to)),
    }));
    const commands: Result[] = [
      { id: 'cmd:theme-dark', label: t.search.commands.themeDark, go: close(() => setTheme('dark')) },
      { id: 'cmd:theme-light', label: t.search.commands.themeLight, go: close(() => setTheme('light')) },
      { id: 'cmd:theme-system', label: t.search.commands.themeSystem, go: close(() => setTheme('system')) },
      { id: 'cmd:price-final', label: t.search.commands.priceFinal, go: close(() => setPriceMode('final')) },
      { id: 'cmd:price-spot', label: t.search.commands.priceSpot, go: close(() => setPriceMode('spot')) },
      ...LANGUAGES.filter((language) => language !== lang).map((language) => ({
        id: `cmd:lang-${language}`,
        label: t.search.commands.language(t.settings.languageNames[language]),
        go: close(() => update({ language })),
      })),
      ...(signedIn ? [{ id: 'cmd:logout', label: t.header.logout, confirm: true, go: close(() => void logout()) }] : []),
    ].map((command) => ({ ...command, group: 'commands' as const, detail: '' }));
    return [...pages, ...commands].filter((result) => fold(`${result.label} ${result.detail}`).includes(term)).slice(0, 12);
    // onClose/navigate/update/logout are stable for the dialog's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, t, lang, user]);

  const remote = useMemo<Result[]>(() => {
    const groups = search.data?.groups;
    if (!groups || debounced.length < 2) return [];
    const done = (go: () => void) => () => {
      remember(debounced);
      onClose();
      go();
    };
    return [
      // One row per story: outlets carrying the same story are counted, not listed again.
      ...byStory(groups.articles.items).map(({ article, outlets }) => ({
        id: `a:${article.id}`,
        group: 'articles' as const,
        label: article.title,
        detail: [article.sourceName, fmt.stamp(article.publishedAt), outlets > 1 ? t.news.outlets(outlets) : '']
          .filter(Boolean)
          .join(' · '),
        go: done(() => window.open(article.url, '_blank', 'noopener')),
      })),
      ...groups.stocks.items.map((stock) => ({
        id: `s:${stock.symbol}`,
        group: 'stocks' as const,
        label: `${stock.symbol} · ${stock.name}`,
        detail: stock.exchange ?? '',
        go: done(() => navigate(`/turud/${encodeURIComponent(stock.symbol)}`)),
      })),
      ...groups.countries.items.map((country) => ({
        id: `c:${country.iso2}`,
        group: 'countries' as const,
        label: country.name,
        detail: country.iso2,
        go: done(() => navigate(`/riik/${country.iso2}`)),
      })),
      ...groups.stops.items.map((stop) => ({
        id: `p:${stop.id}`,
        group: 'stops' as const,
        label: stop.name,
        detail: stop.code ?? '',
        go: done(() => navigate(`/liikumine?peatus=${encodeURIComponent(stop.id)}`)),
      })),
    ];
    // remember/onClose/navigate are stable for the dialog's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.data, debounced, fmt, t]);

  const results = useMemo(() => [...local, ...remote], [local, remote]);
  useEffect(() => {
    setActive(0);
    setConfirming(null);
  }, [results]);

  /** Opens a result; a command marked `confirm` needs a second activation. */
  const choose = (result: Result | undefined) => {
    if (!result) return;
    if (result.confirm && confirming !== result.id) {
      setConfirming(result.id);
      return;
    }
    result.go();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // A search field would only clear itself on Escape; here Escape closes the dialog.
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((value) => Math.min(results.length - 1, value + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((value) => Math.max(0, value - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(results[active]);
    }
  };

  const groups = search.data?.groups;
  const fuzzy = groups && Object.values(groups).some((group) => group.match !== 'exact' && group.items.length > 0);
  const empty = groups && debounced.length >= 2 && results.length === 0;
  const activeId = results[active] ? `${id}-${results[active].id}` : undefined;

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
        className="mb-auto mt-[8vh] gap-0 overflow-hidden bg-paper p-0 sm:max-w-[40rem]"
      >
        <DialogTitle className="sr-only">{t.search.title}</DialogTitle>
        <div className="flex items-center gap-2 border-b border-rule px-4">
          <Search aria-hidden="true" className="size-5 text-muted" />
          <input
            ref={input}
            type="search"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label={t.search.label}
            placeholder={t.search.placeholder}
            className="h-14 min-w-0 flex-1 bg-transparent text-lg outline-none"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="p-1 text-muted hover:text-ink" aria-label={t.search.close} onClick={onClose}>
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {query.trim().length === 0 ? (
            recent.length > 0 ? (
              <div className="p-2">
                <p className="mb-1 text-xs font-medium text-muted">{t.search.recent}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {recent.map((term) => (
                    <li key={term}>
                      <button type="button" className="chip" onClick={() => setQuery(term)}>
                        {term}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="p-2 text-sm text-muted">{t.search.hint}</p>
            )
          ) : (
            <>
              {fuzzy && <p className="px-2 pb-1 text-xs text-muted">{t.search.similar}</p>}
              <p className="sr-only" aria-live="polite">
                {search.isFetching ? t.search.searching : t.search.count(results.length)}
              </p>
              {empty && <p className="p-2 text-sm text-muted">{t.search.none(debounced)}</p>}
              <ul id={`${id}-list`} role="listbox" aria-label={t.search.results}>
                {GROUPS.map((group) => {
                  const items = results.filter((result) => result.group === group);
                  if (items.length === 0) return null;
                  return (
                    <li key={group} role="presentation">
                      <p className="px-2 pb-1 pt-2 text-xs font-semibold text-muted">{t.search.groups[group]}</p>
                      <ul role="presentation">
                        {items.map((result) => {
                          const index = results.indexOf(result);
                          return (
                            <li
                              key={result.id}
                              id={`${id}-${result.id}`}
                              role="option"
                              aria-selected={index === active}
                              className="cursor-pointer px-2 py-1.5 aria-selected:bg-sunken"
                              onMouseEnter={() => setActive(index)}
                              onClick={() => choose(result)}
                            >
                              <span className="block truncate text-sm">
                                {confirming === result.id ? t.search.confirm(result.label) : result.label}
                              </span>
                              {result.detail && <span className="block truncate text-xs text-muted">{result.detail}</span>}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
