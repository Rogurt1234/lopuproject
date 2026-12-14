import { useEffect, useState } from 'react';

export type ChartTheme = {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  up: string;
  down: string;
  accent: string;
  series: string[];
};

/** CSS tokens are "r g b" triplets; the chart library wants comma colour strings. */
function token(styles: CSSStyleDeclaration, name: string, alpha = 1): string {
  const [r = '0', g = '0', b = '0'] = styles.getPropertyValue(`--${name}`).trim().split(/\s+/);
  return alpha === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function read(): ChartTheme {
  const styles = getComputedStyle(document.documentElement);
  return {
    paper: token(styles, 'paper'),
    ink: token(styles, 'ink'),
    muted: token(styles, 'muted'),
    rule: token(styles, 'rule'),
    up: token(styles, 'cheap'),
    down: token(styles, 'dear'),
    accent: token(styles, 'accent'),
    series: [1, 2, 3, 4, 5].map((index) => token(styles, `series-${index}`)),
  };
}

/** The palette from the current theme tokens, re-read when the light/dark class flips. */
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

export const toSeconds = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);
