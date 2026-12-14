import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';
import { channels, tokens } from './src/theme/palette';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const names = Object.keys(tokens) as (keyof typeof tokens)[];
const vars = (mode: 'light' | 'dark') => Object.fromEntries(names.map((name) => [`--${name}`, channels(tokens[name][mode])]));

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    // A tight scale: 12 · 14 · 15 · 17 · 20 · 24 · 30 · 36 · 48 · 60 px.
    fontSize: {
      xs: ['0.75rem', { lineHeight: '1rem' }],
      sm: ['0.875rem', { lineHeight: '1.25rem' }],
      base: ['0.9375rem', { lineHeight: '1.5rem' }],
      lg: ['1.0625rem', { lineHeight: '1.5rem' }],
      xl: ['1.25rem', { lineHeight: '1.75rem' }],
      '2xl': ['1.5rem', { lineHeight: '2rem' }],
      '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
      '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
      '5xl': ['3rem', { lineHeight: '1' }],
      '6xl': ['3.75rem', { lineHeight: '1' }],
    },
    // 8–12 px on surfaces; 6 px on small controls.
    borderRadius: {
      none: '0',
      sm: '4px',
      DEFAULT: '6px',
      md: '8px',
      lg: '10px',
      xl: '12px',
      full: '9999px',
    },
    extend: {
      colors: {
        ...Object.fromEntries(names.map((name) => [name, token(name)])),
        // The departure board and the wall's slabs follow the theme now (no fixed dark slab).
        board: token('sunken'),
        'board-raised': token('hover'),
        'board-ink': token('ink'),
        'board-muted': token('muted'),
        'board-rule': token('rule'),
        amber: token('soon'),
        'board-up': token('cheap'),
        'board-down': token('dear'),
      },
      // Motion tokens (src/motion/tokens.ts); every transition utility defaults to them.
      transitionDuration: {
        DEFAULT: 'var(--m-fast)',
        instant: 'var(--m-instant)',
        fast: 'var(--m-fast)',
        base: 'var(--m-base)',
        scene: 'var(--m-scene)',
        slow: 'var(--m-slow)',
      },
      transitionTimingFunction: {
        DEFAULT: 'var(--ease-standard)',
        standard: 'var(--ease-standard)',
        exit: 'var(--ease-exit)',
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'serif'],
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      },
      screens: {
        // The one-screen overview: a desktop at least 1366 × 700 CSS px (a 1366 × 768 window minus browser chrome).
        desk: { raw: '(min-width: 1366px) and (min-height: 640px)' },
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root, .light': { ...vars('light'), colorScheme: 'light' },
        '.dark': { ...vars('dark'), colorScheme: 'dark' },
      });
    }),
  ],
} satisfies Config;
