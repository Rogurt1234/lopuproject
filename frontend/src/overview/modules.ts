/** The overview's modules, in reading order. */
export const MODULE_IDS = ['news', 'world', 'map', 'markets', 'electricity', 'weather', 'stops', 'calendar', 'signals'] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

/** Each module's detail view (a route shown as an overlay on the overview). */
export const MODULE_PATH: Record<ModuleId, string> = {
  news: '/uudised',
  world: '/maailm',
  map: '/kaart',
  markets: '/turud',
  electricity: '/elekter',
  weather: '/ilm',
  stops: '/liikumine',
  calendar: '/kalender',
  signals: '/signaalid',
};

/** The module a detail route belongs to (the morph's other end); pages under a module count as that module. */
export function moduleOfPath(pathname: string): ModuleId | null {
  if (pathname.startsWith('/uudised') || pathname === '/hommik') return 'news';
  if (pathname.startsWith('/maailm') || pathname.startsWith('/riik/')) return 'world';
  if (pathname.startsWith('/kaart') || pathname === '/laanemeri') return 'map';
  if (pathname.startsWith('/turud') || pathname === '/portfell') return 'markets';
  if (pathname === '/elekter') return 'electricity';
  if (pathname === '/ilm') return 'weather';
  if (pathname === '/liikumine') return 'stops';
  if (pathname === '/kalender') return 'calendar';
  if (pathname === '/signaalid') return 'signals';
  return null;
}

const DETAIL_PATHS = new Set(Object.values(MODULE_PATH));
/** The overview itself or one of its detail views (which open over it). */
export const isOverviewRoute = (pathname: string) => pathname === '/' || DETAIL_PATHS.has(pathname) || pathname.startsWith('/turud/');
