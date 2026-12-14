import { useEffect, useId, useState, type ReactNode } from 'react';
import { Switch } from '../components/ui/switch';

/** A titled block of the remote; the heading is what a screen reader jumps between. */
export function Block({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-rule py-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={id} className="font-serif text-xl font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** One choice of a few, as large buttons (no dropdown). */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-2 text-sm font-medium">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={id} className="grid auto-cols-fr grid-flow-col border border-rule">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            className="min-h-11 border-l border-rule px-2 text-sm first:border-l-0 aria-checked:bg-ink aria-checked:text-paper"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** On/off as a switch row. */
export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 text-left">
      <span>
        <span className="block">{label}</span>
        {hint && <span id={`${id}-hint`} className="block text-sm text-muted">{hint}</span>}
      </span>
      <Switch id={id} checked={checked} aria-label={label} aria-describedby={hint ? `${id}-hint` : undefined} onCheckedChange={onChange} />
    </label>
  );
}

/**
 * A slider that moves freely and reports once the finger lets go (or after a pause while dragging), so a change is
 * one request, not fifty. `live` reports every 250 ms while dragging (brightness follows the finger on the screen).
 */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
  ends,
  format,
  live = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (value: number) => void;
  ends?: [string, string];
  format?: (value: number) => string;
  live?: boolean;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [dragging, setDragging] = useState(false);
  if (!dragging && draft !== value) setDraft(value);
  useEffect(() => {
    if (!dragging || !live || draft === value) return undefined;
    const timer = setTimeout(() => onCommit(draft), 250);
    return () => clearTimeout(timer);
  }, [dragging, live, draft, value, onCommit]);
  const commit = () => {
    setDragging(false);
    if (draft !== value) onCommit(draft);
  };
  return (
    <div>
      <div className="mb-1 flex justify-between gap-3 text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {format && <span className="tabular-nums text-muted">{format(draft)}</span>}
      </div>
      <input
        id={id}
        type="range"
        className="h-11 w-full accent-[rgb(var(--accent))]"
        min={min}
        max={max}
        step={step}
        value={draft}
        onChange={(event) => {
          setDragging(true);
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={() => dragging && commit()}
      />
      {ends && (
        <div aria-hidden="true" className="flex justify-between text-xs text-muted">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}
