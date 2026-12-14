type Option = { id: string; label: string };

type Props = {
  label: string;
  allLabel: string;
  options: Option[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
};

/** A row of toggle chips where at most one option is active; "all" clears the filter. */
export function FilterChips({ label, allLabel, options, value, onChange }: Props) {
  return (
    <div role="group" aria-label={label} className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      <button type="button" className="chip" aria-pressed={value === undefined} onClick={() => onChange(undefined)}>
        {allLabel}
      </button>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className="chip"
          aria-pressed={value === option.id}
          onClick={() => onChange(value === option.id ? undefined : option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
