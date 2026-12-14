type Props = {
  values: number[];
  label: string;
  className?: string;
  /** Delay in ms to draw the line along its path once (scene entry); null shows it at once. */
  draw?: number | null;
};

const WIDTH = 64;
const HEIGHT = 20;

/** A tiny trend line of the recent observed prices; a single observation draws a dot. */
export function Sparkline({ values, label, className = '', draw = null }: Props) {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const y = (value: number) => HEIGHT - 2 - ((value - min) / range) * (HEIGHT - 4);
  const step = values.length > 1 ? WIDTH / (values.length - 1) : 0;
  const points = values.map((value, index) => `${(index * step).toFixed(1)},${y(value).toFixed(1)}`).join(' ');

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`-2 0 ${WIDTH + 4} ${HEIGHT}`}
      width={WIDTH}
      height={HEIGHT}
      className={className}
    >
      {values.length === 1 ? (
        <circle cx={WIDTH / 2} cy={HEIGHT / 2} r={2} fill="currentColor" />
      ) : (
        <polyline
          points={points}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinejoin="round"
          className={draw === null ? undefined : 'line-draw'}
          style={draw === null ? undefined : { animationDelay: `${draw}ms` }}
        />
      )}
    </svg>
  );
}
