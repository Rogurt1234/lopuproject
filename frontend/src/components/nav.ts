import { Home, LineChart, Map, Newspaper, Sunrise, type LucideIcon } from 'lucide-react';
import type { Messages } from '../i18n/et';

/** One page in the navigation. `also` lists other paths that belong to it (a stock under its market list). */
export type NavItem = { to: string; label: (t: Messages) => string; end?: boolean; signedIn?: boolean; also?: string[] };
export type NavGroup = { id: string; label: (t: Messages) => string; icon: LucideIcon; items: NavItem[] };

/** The five sections of the paper; each has its own pages as sub-tabs. */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'home',
    label: (t) => t.nav.groupHome,
    icon: Sunrise,
    items: [
      { to: '/', label: (t) => t.nav.dashboard, end: true },
      { to: '/hommik', label: (t) => t.nav.digest, signedIn: true },
    ],
  },
  {
    id: 'news',
    label: (t) => t.nav.groupNews,
    icon: Newspaper,
    items: [
      { to: '/uudised', label: (t) => t.nav.news },
      { to: '/maailm', label: (t) => t.nav.world },
      { to: '/riik/EE', label: (t) => t.nav.countries, also: ['/riik/'] },
    ],
  },
  {
    id: 'map',
    label: (t) => t.nav.groupMap,
    icon: Map,
    items: [
      { to: '/kaart', label: (t) => t.nav.map },
      { to: '/laanemeri', label: (t) => t.nav.baltic },
    ],
  },
  {
    id: 'markets',
    label: (t) => t.nav.groupMarkets,
    icon: LineChart,
    items: [
      { to: '/turud', label: (t) => t.nav.markets, also: ['/turud/'] },
      { to: '/signaalid', label: (t) => t.nav.signals },
      { to: '/portfell', label: (t) => t.nav.portfolio, signedIn: true },
    ],
  },
  {
    id: 'household',
    label: (t) => t.nav.groupHousehold,
    icon: Home,
    items: [
      { to: '/elekter', label: (t) => t.nav.electricity },
      { to: '/automaatika', label: (t) => t.nav.automation, signedIn: true },
      { to: '/liikumine', label: (t) => t.nav.transport },
      { to: '/kodu', label: (t) => t.nav.household, signedIn: true },
    ],
  },
];

/** Account pages, in the profile menu (desktop) and the "more" sheet (phone). */
export const PROFILE_ITEMS: NavItem[] = [
  { to: '/seaded', label: (t) => t.nav.settings, end: true },
  { to: '/seaded/seadmed', label: (t) => t.nav.devices, signedIn: true },
  { to: '/seaded/kalender', label: (t) => t.nav.calendars, signedIn: true },
  { to: '/teavitused', label: (t) => t.nav.notifications, signedIn: true },
  { to: '/salvestatud', label: (t) => t.nav.saved, signedIn: true },
];

export const visibleItems = (items: NavItem[], signedIn: boolean) => items.filter((item) => signedIn || !item.signedIn);

const matches = (item: NavItem, path: string) =>
  item.end ? path === item.to : path === item.to || path.startsWith(`${item.to}/`) || (item.also ?? []).some((prefix) => path.startsWith(prefix));

/** The group and page the reader is on; profile pages and unknown paths belong to no group. */
export function locate(path: string): { group: NavGroup | null; item: NavItem | null } {
  for (const group of NAV_GROUPS) {
    const item = group.items.find((candidate) => matches(candidate, path));
    if (item) return { group, item };
  }
  return { group: null, item: null };
}

export const isActiveItem = (item: NavItem, path: string) => matches(item, path);


/** Views beyond the overview's modules: in the account menu (desktop) and the "more" sheet (phone). */
export const VIEW_ITEMS: NavItem[] = [
  { to: '/hommik', label: (t) => t.nav.digest, signedIn: true },
  { to: '/riik/EE', label: (t) => t.nav.countries, also: ['/riik/'] },
  { to: '/laanemeri', label: (t) => t.nav.baltic },
  { to: '/portfell', label: (t) => t.nav.portfolio, signedIn: true },
  { to: '/automaatika', label: (t) => t.nav.automation, signedIn: true },
  { to: '/kodu', label: (t) => t.nav.household, signedIn: true },
];
