import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { useDocumentVisible, useReducedMotion } from '../lib/motion';
import { useCovered } from './covered';

type Props<T> = {
  items: T[];
  keyOf: (item: T) => string;
  render: (item: T) => ReactNode;
  /** Every row's height in px: the page holds as many as fit. */
  rowHeight: number;
  /** Time on each page; a page with more to read can ask for longer. */
  intervalMs?: number;
  label: string;
  className?: string;
};

/**
 * A list that fits its box: as many fixed-height rows as there is room for, and the rest on further pages that follow
 * each other (a cross-fade, 280 ms) instead of a scrollbar. It holds still under the pointer or keyboard focus, and
 * its small arrows page by hand.
 */
export function Paged<T>({ items, keyOf, render, rowHeight, intervalMs = 10_000, label, className = '' }: Props<T>) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState(0);
  const [page, setPage] = useState(0);
  const [held, setHeld] = useState(false);
  const visible = useDocumentVisible();
  const reduced = useReducedMotion();
  const covered = useCovered();

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const measure = () => setPerPage(Math.max(1, Math.floor((element.clientHeight + 0.5) / rowHeight)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [rowHeight]);

  const pages = perPage > 0 ? Math.max(1, Math.ceil(items.length / perPage)) : 1;
  const current = Math.min(page, pages - 1);
  useEffect(() => {
    if (pages < 2 || held || covered || !visible || reduced) return undefined;
    const timer = window.setTimeout(() => setPage((value) => (value + 1) % pages), intervalMs);
    return () => window.clearTimeout(timer);
  }, [current, pages, held, covered, visible, reduced, intervalMs]);

  const shown = perPage > 0 ? items.slice(current * perPage, current * perPage + perPage) : [];
  return (
    <div
      className={`flex h-full min-h-0 flex-col ${className}`}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHeld(false);
      }}
    >
      <div ref={box} className="min-h-0 flex-1 overflow-hidden">
        <ul key={current} className="content-in" aria-label={label}>
          {shown.map((item) => (
            <li key={keyOf(item)} style={{ height: rowHeight }} className="overflow-hidden border-b border-rule last:border-b-0">
              {render(item)}
            </li>
          ))}
        </ul>
      </div>
      {pages > 1 && (
        <div className="flex shrink-0 items-center justify-end gap-1 pt-1 text-xs text-muted" data-no-open>
          <button type="button" className="icon-button size-7" aria-label={t.now.previous} onClick={() => setPage((current - 1 + pages) % pages)}>
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <span className="min-w-[2.5rem] text-center tabular-nums" aria-label={`${t.overview.pages} ${current + 1}/${pages}`}>
            {t.overview.page(current + 1, pages)}
          </span>
          <button type="button" className="icon-button size-7" aria-label={t.now.next} onClick={() => setPage((current + 1) % pages)}>
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
