import { ChevronDown, Zap } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LANGUAGES } from '../api/types';
import { v10 } from '../api/v10';
import { startClockSync } from '../clock/startSync';
import { useMinute } from '../clock/ticker';
import { NotificationBell } from '../notifications/Bell';
import { SearchButton } from './SearchDialog';
import { useElectricity, useNameday, useWeather } from '../api/queries';
import { hasSessionHint, useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { tallinnDateKey } from '../i18n/format';
import { weatherInfo } from '../lib/weatherCodes';
import { useTheme } from '../lib/theme';
import { THEME_ICON } from './themeIcon';
import { Num, TimeNum } from '../motion/Num';
import { usePrefs } from '../prefs/PrefsProvider';

const HeaderMenus = lazy(() => import('./HeaderMenus'));

/** The menus' triggers at their final size while the menus load, so nothing moves when they arrive. */
function MenusPlaceholder() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const Icon = THEME_ICON[theme];
  return (
    <>
      <span aria-hidden="true" className="icon-button text-muted">
        <Icon className="size-4" />
      </span>
      <span aria-hidden="true" className="inline-flex h-9 max-w-[12rem] items-center gap-1 px-2 text-sm">
        <span className="truncate">{user?.displayName}</span>
        <ChevronDown className="size-4 shrink-0 text-muted" />
      </span>
    </>
  );
}

/**
 * One slim bar: the name, the time and date (name days and the next holiday where there is room), then the reader's
 * figures (weather, the electricity price with its unit) and the menus. Signed out it keeps only the name, the
 * language and the way in.
 */
export function Header() {
  const { t } = useI18n();
  const { user, ready } = useAuth();
  // While a remembered session is checked, the bar keeps its signed-in shape, so nothing moves when the answer comes.
  const signedIn = Boolean(user) || (!ready && hasSessionHint());

  return (
    <header className="shrink-0 border-b border-rule bg-paper">
      <div className="mx-auto flex h-14 max-w-[120rem] items-center gap-3 px-3 md:gap-4 md:px-4">
        <Link to="/" className="shrink-0 rounded-sm font-serif text-2xl font-semibold leading-none tracking-tight">
          {t.appName}
        </Link>
        <span aria-hidden="true" className="hidden h-5 w-px bg-rule sm:block" />
        <DateLine signedIn={Boolean(user)} />
        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
          {user && (
            <>
              <WeatherLine />
              <PriceLine />
              <SearchButton />
              <NotificationBell />
            </>
          )}
          {signedIn ? (
            // On phones these live in the "more" sheet of the bottom bar.
            <div className="hidden items-center gap-1 md:flex">
              <Suspense fallback={<MenusPlaceholder />}>
                <HeaderMenus />
              </Suspense>
            </div>
          ) : (
            <>
              <LanguageToggle />
              <Link to="/login" className="button-quiet h-9">
                {t.header.login}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

const tallinnClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tallinn', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Server time (Tallinn), its digits rolling as each minute turns. */
function HeaderClock() {
  useEffect(() => startClockSync(), []);
  const now = useMinute();
  const parts = tallinnClock.formatToParts(new Date(now));
  const hours = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minutes = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  return (
    <time dateTime={new Date(now).toISOString()} className="font-medium tabular-nums text-ink">
      <TimeNum hours={hours} minutes={minutes} />
    </time>
  );
}

function DateLine({ signedIn }: { signedIn: boolean }) {
  const { fmt } = useI18n();
  const today = tallinnDateKey();
  return (
    <p className="flex min-w-0 items-baseline gap-2 truncate text-sm">
      {signedIn && <HeaderClock />}
      <span className="hidden truncate text-muted sm:inline">
        <span className="md:hidden">
          {fmt.weekday(today)} {fmt.calendarDate(today)}
        </span>
        <span className="hidden md:inline">{fmt.longDate(new Date())}</span>
        {signedIn && (
          <>
            <NamedayLine className="hidden lg:inline" prefix=" · " />
            <HolidayLine />
          </>
        )}
      </span>
    </p>
  );
}

/** The next public holiday, on wide screens. */
function HolidayLine() {
  const { t, lang } = useI18n();
  const today = useQuery({
    queryKey: ['calendar-today', lang],
    queryFn: () => v10.calendarToday(lang),
    staleTime: 60 * 60_000,
  });
  const next = today.data?.nextHoliday;
  const days = today.data?.daysUntilNextHoliday;
  if (!next || days === null || days === undefined) return null;
  const name = lang === 'en' && next.nameEn ? next.nameEn : next.name;
  return <span className="hidden 2xl:inline"> · {t.header.nextHoliday(name, days)}</span>;
}

/** Today's name days. */
export function NamedayLine({ className = '', prefix = '' }: { className?: string; prefix?: string }) {
  const { t } = useI18n();
  const nameday = useNameday(tallinnDateKey());
  if (!nameday.data) return null;
  const names = nameday.data.names;
  return (
    <span className={className}>
      {prefix}
      {names.length > 0 ? t.header.nameday(names.join(', ')) : t.header.noNameday}
    </span>
  );
}

/** The payable electricity price right now, with its unit, linked to the electricity detail. */
function PriceLine() {
  const { t, fmt } = useI18n();
  const electricity = useElectricity('today');
  const cents = electricity.data?.current?.finalCentsKwh;
  if (cents === undefined) return null;
  return (
    <Link to="/elekter" className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-sm hover:bg-sunken">
      <Zap aria-hidden="true" className="size-4 text-muted" />
      <span aria-hidden="true" className="font-medium">
        <Num value={cents} decimals={1} />
      </span>
      <span aria-hidden="true" className="text-muted">
        {t.overview.priceUnit}
      </span>
      <span className="sr-only">{t.header.priceNow(fmt.number(cents, 1))}</span>
    </Link>
  );
}

function WeatherLine() {
  const { t } = useI18n();
  const { prefs } = usePrefs();
  const weather = useWeather(prefs?.city.id);
  if (!weather.data) return null;
  const { current, city } = weather.data;
  const { label, Icon } = weatherInfo(current.code, t);
  return (
    <Link to="/ilm" className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-sm hover:bg-sunken sm:inline-flex">
      <Icon aria-hidden="true" className="size-4 text-muted" />
      <span className="hidden text-muted lg:inline">{city.name}</span>
      <span className="font-medium">
        <Num value={Math.round(current.tempC)} suffix="°" />
      </span>
      <span className="sr-only">, {label}</span>
    </Link>
  );
}

export function LanguageToggle() {
  const { t, lang } = useI18n();
  const { update } = usePrefs();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t.header.language}</span>
      <select
        value={lang}
        onChange={(event) => {
          const next = LANGUAGES.find((language) => language === event.target.value);
          if (next) update({ language: next });
        }}
        className="h-9 cursor-pointer appearance-none rounded-md bg-transparent px-2 text-sm font-medium text-muted hover:bg-sunken hover:text-ink"
      >
        {LANGUAGES.map((language) => (
          <option key={language} value={language} lang={language}>
            {t.settings.languageNames[language]}
          </option>
        ))}
      </select>
    </label>
  );
}
