import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useI18n } from '../i18n/I18nProvider';

type Props = {
  label: string;
  /** ISO date YYYY-MM-DD. */
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  invalid?: boolean;
  className?: string;
};

const pad = (value: number) => String(value).padStart(2, '0');
const iso = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`;
const parts = (value: string) => value.split('-').map(Number) as [number, number, number];

/** The locale's numeric order: dd.mm.yyyy (et, ru), dd/mm/yyyy (en-GB). */
function separatorFor(locale: string): string {
  return locale.startsWith('en') ? '/' : '.';
}

function display(value: string, separator: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const [year, month, day] = parts(value);
  return `${pad(day)}${separator}${pad(month)}${separator}${year}`;
}

/** Accepts d.m.yyyy, dd/mm/yyyy or dd-mm-yyyy; returns ISO or null when it is not a real date. */
function parse(text: string): string | null {
  const match = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s*$/.exec(text);
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return iso(year, month, day);
}

function addDays(value: string, days: number): string {
  const [year, month, day] = parts(value);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return iso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function addMonths(value: string, months: number): string {
  const [year, month, day] = parts(value);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return iso(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(day, last));
}

/**
 * A date in the reader's own format: type it (pp.kk.aaaa) or pick it from a calendar. The calendar
 * is a grid: arrows move by day and week, Page Up/Down by month, Enter picks, Escape closes.
 */
export function DateField({ label, value, onChange, min = '1900-01-01', max = '2999-12-31', invalid, className = '' }: Props) {
  const { t } = useI18n();
  const locale = t.locale;
  const separator = separatorFor(locale);
  const id = useId();
  const [text, setText] = useState(() => display(value, separator));
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(value);
  const toggle = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => setText(display(value, separator)), [value, separator]);

  const clamp = (next: string) => (next < min ? min : next > max ? max : next);
  const commit = (next: string) => {
    onChange(next);
    setOpen(false);
    toggle.current?.focus();
  };

  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>('[data-cursor="true"]')?.focus();
  }, [open, cursor]);

  const month = useMemo(() => {
    const [year, monthIndex] = parts(cursor);
    const first = new Date(Date.UTC(year, monthIndex - 1, 1));
    const days = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // Monday first
    const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => iso(year, monthIndex, i + 1))];
    while (cells.length % 7) cells.push(null);
    const weeks: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return { weeks, title: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first) };
  }, [cursor, locale]);

  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) =>
        new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + index))),
      ),
    [locale],
  );

  const onGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      PageUp: () => addMonths(cursor, -1),
      PageDown: () => addMonths(cursor, 1),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setCursor(clamp(move()));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      toggle.current?.focus();
    }
  };

  const dayLabel = (day: string) =>
    new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${day}T00:00:00Z`),
    );

  return (
    <div className={`relative flex flex-col gap-1 text-sm ${className}`}>
      <label htmlFor={`${id}-input`}>{label}</label>
      <div className="flex">
        <input
          id={`${id}-input`}
          className="field w-36"
          inputMode="numeric"
          autoComplete="off"
          placeholder={t.dateField.placeholder(separator)}
          aria-describedby={`${id}-hint`}
          aria-invalid={invalid || undefined}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            const parsed = parse(event.target.value);
            if (parsed) onChange(parsed);
          }}
          onBlur={() => {
            const parsed = parse(text);
            setText(parsed ? display(parsed, separator) : text);
          }}
        />
        <button
          ref={toggle}
          type="button"
          className="button-quiet -ml-px h-auto w-10 px-0"
          aria-label={t.dateField.open}
          aria-expanded={open}
          aria-controls={`${id}-calendar`}
          onClick={() => {
            setCursor(clamp(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : max));
            setOpen((current) => !current);
          }}
        >
          <CalendarDays aria-hidden="true" className="size-4" />
        </button>
      </div>
      <span id={`${id}-hint`} className="sr-only">
        {t.dateField.hint(t.dateField.placeholder(separator))}
      </span>
      {open && (
        <div
          id={`${id}-calendar`}
          role="dialog"
          aria-modal="false"
          aria-label={t.dateField.dialog}
          className="absolute top-full z-30 mt-1 w-72 rounded-lg border border-rule bg-paper shadow-sm p-3 text-ink"
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" className="button-quiet size-8 px-0" aria-label={t.dateField.prevMonth} onClick={() => setCursor(clamp(addMonths(cursor, -1)))}>
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
            <p className="font-medium capitalize" aria-live="polite">
              {month.title}
            </p>
            <button type="button" className="button-quiet size-8 px-0" aria-label={t.dateField.nextMonth} onClick={() => setCursor(clamp(addMonths(cursor, 1)))}>
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
          <div ref={grid} role="grid" aria-label={month.title} onKeyDown={onGridKey}>
            <div role="row" className="grid grid-cols-7 text-center text-xs text-muted">
              {weekdays.map((name) => (
                <span key={name} role="columnheader" className="py-1">
                  {name}
                </span>
              ))}
            </div>
            {month.weeks.map((week, index) => (
              <div key={index} role="row" className="grid grid-cols-7">
                {week.map((day, cell) =>
                  day ? (
                    <span key={day} role="gridcell" aria-selected={day === value}>
                      <button
                        type="button"
                        tabIndex={day === cursor ? 0 : -1}
                        data-cursor={day === cursor}
                        disabled={day < min || day > max}
                        aria-label={dayLabel(day)}
                        onClick={() => commit(day)}
                        className={`h-9 w-full tabular-nums hover:bg-sunken disabled:text-muted/50 ${
                          day === value ? 'bg-ink text-paper hover:bg-ink' : ''
                        }`}
                      >
                        {Number(day.slice(8))}
                      </button>
                    </span>
                  ) : (
                    <span key={`empty-${cell}`} role="gridcell" />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
