import { useId, type ReactNode } from 'react';

/** A titled group of controls; steps are built from these so /alusta and /seaded read the same. */
export function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <fieldset className="min-w-0 border-t border-rule pt-4" aria-describedby={hint ? `${id}-hint` : undefined}>
      <legend className="float-left mb-2 w-full font-medium">{title}</legend>
      {hint && (
        <p id={`${id}-hint`} className="clear-left mb-3 text-sm text-muted">
          {hint}
        </p>
      )}
      <div className="clear-left">{children}</div>
    </fieldset>
  );
}

type Option<T extends string> = { value: T; label: string; hint?: string };

export function Radios<T extends string>({
  name,
  value,
  options,
  onChange,
  inline = false,
}: {
  name: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  inline?: boolean;
}) {
  return (
    <div className={inline ? 'flex flex-wrap gap-x-6 gap-y-2' : 'space-y-2'}>
      {options.map((option) => (
        <label key={option.value} className="flex items-start gap-2.5">
          <input
            type="radio"
            name={name}
            className="mt-1 size-4 accent-[rgb(var(--accent))]"
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>
            {option.label}
            {option.hint && <span className="block text-xs text-muted">{option.hint}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

export function Check({
  checked,
  onChange,
  children,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-start gap-2.5 ${disabled ? 'text-muted' : ''}`}>
      <input
        type="checkbox"
        className="mt-1 size-4 shrink-0 accent-[rgb(var(--accent))]"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/**
 * A selectable tile that is a real checkbox underneath: Space toggles it, the label is the whole
 * tile, and the checked state is drawn as a heavier rule rather than colour alone.
 */
export function Tile({
  checked,
  onChange,
  title,
  description,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <label className="relative flex h-full cursor-pointer flex-col gap-1 border border-rule p-3 has-[:checked]:border-ink has-[:checked]:shadow-[inset_0_0_0_1px_rgb(var(--ink))] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      <span className="flex items-start justify-between gap-2">
        <span className="font-serif text-lg font-semibold leading-tight">{title}</span>
        <input
          type="checkbox"
          className="mt-1 size-4 shrink-0 accent-[rgb(var(--accent))] focus-visible:outline-none"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
      </span>
      {description && <span className="text-sm text-muted">{description}</span>}
      {children}
    </label>
  );
}

/** A number field that sits inside a sentence ("alla [5] s/kWh"). */
export function InlineNumber({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.1,
  disabled = false,
  width = 'w-20',
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  width?: string;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={label}
      className={`field mx-1 inline-block h-8 px-2 text-right ${width}`}
      value={value ?? ''}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onChange={(event) => {
        const raw = event.target.value.replace(',', '.');
        if (raw === '') return onChange(null);
        const number = Number(raw);
        if (Number.isFinite(number)) onChange(number);
      }}
    />
  );
}
