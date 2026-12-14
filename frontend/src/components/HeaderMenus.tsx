import { ChevronDown, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LANGUAGES, type Language } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { THEMES, useTheme, type Theme } from '../lib/theme';
import { transitionPage } from '../overview/morph';
import { usePrefs } from '../prefs/PrefsProvider';
import { PROFILE_ITEMS, VIEW_ITEMS, visibleItems } from './nav';
import { THEME_ICON } from './themeIcon';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

/**
 * The header's theme and account menus, loaded after the page (the menu primitives are not needed for the first
 * paint, nor at all when signed out).
 */
export default function HeaderMenus() {
  return (
    <>
      <ThemeMenu />
      <AccountMenu />
    </>
  );
}

/** Light, dark or the system's choice; remembered on this device. */
function ThemeMenu() {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();
  const Icon = THEME_ICON[theme];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="icon-button text-muted hover:text-ink" aria-label={t.header.theme[theme]}>
        <Icon aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-44">
        <DropdownMenuLabel>{t.overview.theme}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          {THEMES.map((value) => {
            const ItemIcon = THEME_ICON[value];
            return (
              <DropdownMenuRadioItem key={value} value={value}>
                <ItemIcon aria-hidden="true" className="size-4 text-muted" />
                {t.overview.themes[value]}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The account: other views, the account's pages, the language and sign-out. */
function AccountMenu() {
  const { t, lang } = useI18n();
  const { user, logout } = useAuth();
  const { update } = usePrefs();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-9 max-w-[12rem] items-center gap-1 rounded-md px-2 text-sm hover:bg-sunken">
        <span className="truncate">{user.displayName}</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuLabel className="truncate font-normal">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.overview.views}</DropdownMenuLabel>
          {visibleItems(VIEW_ITEMS, true).map((item) => (
            <DropdownMenuItem key={item.to} onSelect={() => transitionPage(item.to, () => navigate(item.to))}>
              {item.label(t)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.nav.account}</DropdownMenuLabel>
          {visibleItems(PROFILE_ITEMS, true).map((item) => (
            <DropdownMenuItem key={item.to} onSelect={() => transitionPage(item.to, () => navigate(item.to))}>
              {item.label(t)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t.header.language}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={lang} onValueChange={(value) => update({ language: value as Language })}>
          {LANGUAGES.map((language) => (
            <DropdownMenuRadioItem key={language} value={language} lang={language}>
              {t.settings.languageNames[language]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOut aria-hidden="true" className="size-4 text-muted" />
          {t.header.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

