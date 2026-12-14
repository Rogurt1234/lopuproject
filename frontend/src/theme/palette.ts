import { amber, amberDark, blue, blueDark, grass, grassDark, orange, orangeDark, pink, pinkDark, sand, sandDark, teal, tealDark, tomato, tomatoDark } from '@radix-ui/colors';

/**
 * Hommik's colours, all from Radix Colors: the warm `sand` gray and one accent, `blue`, with green/red for prices
 * and markets. Every token has a light and a dark value; tailwind.config.ts writes them as `--name: r g b` on :root and
 * .dark, so `bg-paper/50` and the like keep working. Text tokens are steps 11–12 (AA on steps 1–3).
 */
type Pair = { light: string; dark: string };

const pair = (light: string, dark: string): Pair => ({ light, dark });

export const tokens = {
  /** The page behind the modules. */
  paper: pair(sand.sand2, sandDark.sand1),
  /** Modules, menus, dialogs, inputs. */
  surface: pair(sand.sand1, sandDark.sand2),
  /** Wells, hovered rows, skeletons. */
  sunken: pair(sand.sand3, sandDark.sand3),
  hover: pair(sand.sand4, sandDark.sand4),
  /** Hairlines (1 px borders) and the stronger border of inputs and pressed chips. */
  rule: pair(sand.sand6, sandDark.sand6),
  'rule-strong': pair(sand.sand8, sandDark.sand8),
  ink: pair(sand.sand12, sandDark.sand12),
  muted: pair(sand.sand11, sandDark.sand11),
  /** Non-text marks only (icons beside text, axis lines). */
  faint: pair(sand.sand9, sandDark.sand9),
  accent: pair(blue.blue11, blueDark.blue11),
  'accent-solid': pair(blue.blue9, blueDark.blue9),
  'accent-soft': pair(blue.blue3, blueDark.blue4),
  cheap: pair(grass.grass11, grassDark.grass11),
  dear: pair(tomato.tomato11, tomatoDark.tomato11),
  soon: pair(amber.amber11, amberDark.amber11),
  'cheap-soft': pair(grass.grass3, grassDark.grass3),
  'dear-soft': pair(tomato.tomato3, tomatoDark.tomato3),
  /** Chart bars by price level. */
  'bar-cheap': pair(grass.grass9, grassDark.grass9),
  'bar-mid': pair(sand.sand8, sandDark.sand8),
  'bar-dear': pair(tomato.tomato9, tomatoDark.tomato9),
  /** Night network rate and other shaded bands behind charts. */
  band: pair(sand.sand4, sandDark.sand4),
  /** Parts of one whole (the electricity price's components): one hue, strongest at the bottom of the stack. */
  'part-1': pair(blue.blue11, blueDark.blue11),
  'part-2': pair(blue.blue9, blueDark.blue9),
  'part-3': pair(blue.blue8, blueDark.blue8),
  'part-4': pair(blue.blue6, blueDark.blue6),
  /** Categorical series (comparison lines). */
  'series-1': pair(blue.blue9, blueDark.blue9),
  'series-2': pair(orange.orange9, orangeDark.orange9),
  'series-3': pair(teal.teal9, tealDark.teal9),
  'series-4': pair(amber.amber9, amberDark.amber9),
  'series-5': pair(pink.pink9, pinkDark.pink9),
  /** The breaking-news bar. */
  breaking: pair(tomato.tomato11, tomatoDark.tomato5),
  'on-breaking': pair('#ffffff', tomatoDark.tomato12),
  /** Market heatmap: neutral at 0 %, three steps each way; text is always `ink`. */
  'heat-0': pair(sand.sand4, sandDark.sand4),
  'heat-up-1': pair(grass.grass4, grassDark.grass4),
  'heat-up-2': pair(grass.grass6, grassDark.grass5),
  'heat-up-3': pair(grass.grass8, grassDark.grass7),
  'heat-down-1': pair(tomato.tomato4, tomatoDark.tomato4),
  'heat-down-2': pair(tomato.tomato6, tomatoDark.tomato5),
  'heat-down-3': pair(tomato.tomato8, tomatoDark.tomato7),
} satisfies Record<string, Pair>;

export type Token = keyof typeof tokens;

/** `#rrggbb` → `r g b`, the form Tailwind's `<alpha-value>` needs. */
export function channels(hex: string): string {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.replace(/./g, (c) => c + c) : value;
  const n = Number.parseInt(full.slice(0, 6), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** Concrete colours for canvas and WebGL drawing (the map), which cannot read CSS variables. */
export const resolved = (token: Token, dark: boolean): string => tokens[token][dark ? 'dark' : 'light'];
