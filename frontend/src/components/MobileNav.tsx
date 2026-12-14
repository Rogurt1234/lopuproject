import { LayoutGrid, LineChart, Menu, Newspaper, Zap, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import type { Messages } from '../i18n/et';
import { useI18n } from '../i18n/I18nProvider';
import { isActiveItem, type NavItem } from './nav';

const loadMore = () => import('./MoreSheet');
const MoreSheet = lazy(loadMore);
const preloadMore = () => void loadMore();

type Tab = NavItem & { icon: LucideIcon };

/** The phone's tabs: the overview and the three details people open most. */
const TABS: Tab[] = [
  { to: '/', label: (t: Messages) => t.overview.home, end: true, icon: LayoutGrid },
  { to: '/uudised', label: (t: Messages) => t.nav.news, icon: Newspaper },
  { to: '/turud', label: (t: Messages) => t.nav.markets, icon: LineChart, also: ['/turud/'] },
  { to: '/elekter', label: (t: Messages) => t.nav.electricity, icon: Zap },
];

/**
 * Phones: a bottom tab bar above the home indicator (safe-area inset), plus "more" for the other views, the account
 * pages, language and theme. The page reserves room for it.
 */
export function BottomBar() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  // The sheet stays mounted once loaded, so it can animate out.
  const [loaded, setLoaded] = useState(false);

  // Signed out there is nothing to move between; the welcome page has its own way in.
  if (!user) return null;

  const tab = (active: boolean) =>
    `flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] leading-tight ${active ? 'font-semibold text-ink' : 'text-muted'}`;
  return (
    <>
      <nav aria-label={t.nav.main} className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid grid-cols-5">
          {TABS.map((item) => {
            const active = isActiveItem(item, pathname);
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <Link to={item.to} aria-current={active ? 'page' : undefined} className={tab(active)}>
                  <Icon aria-hidden="true" className={`size-5 ${active ? 'text-accent' : ''}`} />
                  <span className="max-w-full truncate">{item.label(t)}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              onPointerDown={preloadMore}
              onClick={() => {
                setLoaded(true);
                setMore(true);
              }}
              className={tab(false)}
            >
              <Menu aria-hidden="true" className="size-5" />
              <span className="max-w-full truncate">{t.nav.more}</span>
            </button>
          </li>
        </ul>
      </nav>
      {loaded && (
        <Suspense fallback={null}>
          <MoreSheet open={more} onOpenChange={setMore} />
        </Suspense>
      )}
    </>
  );
}
