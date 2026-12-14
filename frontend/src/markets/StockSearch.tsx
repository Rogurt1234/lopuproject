import { Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useInstrumentSearch } from '../api/queries';
import type { Instrument } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';

type Props = {
  label: string;
  onPick: (instrument: Instrument) => void;
  /** Bind the `/` shortcut to this field (one field per page). */
  shortcut?: boolean;
  exclude?: string[];
  compact?: boolean;
};

const typingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** Combobox over `/markets/search`; arrow keys pick, Enter opens, `/` focuses from anywhere. */
export function StockSearch({ label, onPick, shortcut = false, exclude = [], compact = false }: Props) {
  const { t } = useI18n();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(text.trim()), 180);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    if (!shortcut) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || typingTarget(event.target)) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut]);

  const search = useInstrumentSearch(debounced);
  const results = (search.data?.instruments ?? []).filter((item) => item.active && !exclude.includes(item.symbol)).slice(0, 8);
  const expanded = open && debounced.length > 0;
  const listId = `${id}-list`;

  const pick = (instrument: Instrument | undefined) => {
    if (!instrument) return;
    onPick(instrument);
    setText('');
    setOpen(false);
  };

  return (
    <div className={`relative ${compact ? 'w-full sm:w-64' : 'w-full sm:w-80'}`}>
      <label htmlFor={`${id}-input`} className="sr-only">
        {label}
      </label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        ref={input}
        id={`${id}-input`}
        type="search"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && results[active] ? `${id}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={t.stocks.searchPlaceholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((value) => Math.min(results.length - 1, value + 1));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((value) => Math.max(0, value - 1));
          } else if (event.key === 'Enter') {
            event.preventDefault();
            pick(results[active]);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
        className="field pl-9 pr-10"
      />
      {shortcut && (
        <kbd
          aria-hidden="true"
          title={t.stocks.searchShortcut}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 border border-rule px-1.5 text-xs text-muted"
        >
          /
        </kbd>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-rule bg-paper shadow-sm"
      >
        {results.length === 0 && !search.isFetching && (
          <li role="option" aria-selected="false" aria-disabled="true" className="px-3 py-2 text-sm text-muted">
            {t.stocks.noResults(debounced)}
          </li>
        )}
        {results.map((instrument, index) => (
          <li
            key={instrument.symbol}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === active}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(instrument)}
            onMouseEnter={() => setActive(index)}
            className="flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm aria-selected:bg-sunken"
          >
            <span className="min-w-0">
              <span className="font-medium">{instrument.symbol}</span>
              <span className="ml-2 truncate text-muted">{instrument.name}</span>
            </span>
            <span className="shrink-0 text-xs text-muted">{instrument.exchange}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
