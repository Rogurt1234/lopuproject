import { LogOut } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { THEMES, useTheme } from '../lib/theme';
import { transitionPage } from '../overview/morph';
import { LanguageToggle } from './Header';
import { PROFILE_ITEMS, VIEW_ITEMS, visibleItems } from './nav';
import { THEME_ICON } from './themeIcon';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog';

/** The phone's "more" sheet: other views, the account, language, theme and sign-out. Loaded when first opened. */
export default function MoreSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const close = () => onOpenChange(false);
  const follow = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    transitionPage(to, () => {
      close();
      navigate(to);
    });
  };
  const row = 'flex min-h-12 items-center';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        closeLabel={t.nav.close}
        className="inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none gap-0 rounded-b-none rounded-t-xl border-x-0 border-b-0 p-0 pb-[env(safe-area-inset-bottom)] sm:max-w-none"
      >
        <div className="px-4 pb-4 pt-3">
          <DialogTitle className="flex min-h-11 items-center border-b border-rule pb-2 pr-10 text-lg">{user ? user.displayName : t.nav.account}</DialogTitle>
          <p className="eyebrow mt-3">{t.overview.views}</p>
          <ul className="divide-y divide-rule">
            {visibleItems(VIEW_ITEMS, Boolean(user)).map((item) => (
              <li key={item.to}>
                <Link to={item.to} onClick={(event) => follow(event, item.to)} className={row}>
                  {item.label(t)}
                </Link>
              </li>
            ))}
          </ul>
          <p className="eyebrow mt-4">{t.nav.account}</p>
          <ul className="divide-y divide-rule">
            {visibleItems(PROFILE_ITEMS, Boolean(user)).map((item) => (
              <li key={item.to}>
                <Link to={item.to} onClick={(event) => follow(event, item.to)} className={row}>
                  {item.label(t)}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
            <LanguageToggle />
            <div role="radiogroup" aria-label={t.overview.theme} className="segmented">
              {THEMES.map((value) => {
                const Icon = THEME_ICON[value];
                return (
                  <button key={value} type="button" role="radio" aria-checked={theme === value} onClick={() => setTheme(value)} className="gap-1.5">
                    <Icon aria-hidden="true" className="size-4" />
                    {t.overview.themes[value]}
                  </button>
                );
              })}
            </div>
          </div>
          {user && (
            <button
              type="button"
              className="mt-3 flex min-h-11 w-full items-center gap-2 border-t border-rule pt-3 text-sm"
              onClick={() => {
                close();
                void logout();
              }}
            >
              <LogOut aria-hidden="true" className="size-4 text-muted" />
              {t.header.logout}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
