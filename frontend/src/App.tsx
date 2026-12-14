import { lazy, Suspense, useLayoutEffect, type ReactNode } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useNewsSources } from './api/queries';
import { hasSessionHint, useAuth } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';
import { Header } from './components/Header';
import { ConnectionBanner } from './components/ConnectionBanner';
import { ErrorBoundary, PageCrash } from './components/ErrorBoundary';
import { ErrorNote } from './components/QueryView';
import { BottomBar } from './components/MobileNav';
import { SkeletonLines } from './components/Skeleton';
import { I18nProvider, useI18n } from './i18n/I18nProvider';
import WelcomePage from './pages/WelcomePage';
import OverviewLayout from './overview/Overview';
import { DetailSheet } from './overview/LazyDetailSheet';
import { OverviewSkeleton } from './overview/OverviewSkeleton';
import { isOverviewRoute } from './overview/modules';
import { routeCommitted } from './overview/morph';
import { usePrefs } from './prefs/PrefsProvider';
import { JustInBar } from './world/JustIn';

// Only the overview ships in the first chunk; every detail and page loads when it opens.
const WeatherPage = lazy(() => import('./pages/WeatherPage'));
const AgendaPage = lazy(() => import('./pages/AgendaPage'));
const AuthPage = lazy(() => import('./pages/AuthPage').then((module) => ({ default: module.AuthPage })));
const RegisterPage = lazy(() => import('./register/RegisterPage'));
const ReleasesPage = lazy(() => import('./pages/ReleasesPage'));
const recovery = () => import('./pages/AccountRecoveryPage');
const ForgotPasswordPage = lazy(() => recovery().then((module) => ({ default: module.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => recovery().then((module) => ({ default: module.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => recovery().then((module) => ({ default: module.VerifyEmailPage })));
const ElectricityPage = lazy(() =>
  import('./pages/ElectricityPage').then((module) => ({
    default: module.ElectricityPage,
  })),
);
const NewsPage = lazy(() => import('./pages/NewsPage').then((module) => ({ default: module.NewsPage })));
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
);
const SavedPage = lazy(() => import('./pages/SavedPage').then((module) => ({ default: module.SavedPage })));
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);
const WorldPage = lazy(() => import('./pages/WorldPage'));
const MarketsPage = lazy(() => import('./pages/MarketsPage'));
const StockPage = lazy(() => import('./pages/StockPage'));
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const setupPages = () => import('./setup/SetupPages');
const SetupTokenPage = lazy(() => setupPages().then((module) => ({ default: module.SetupTokenPage })));
const SetupCodePage = lazy(() => setupPages().then((module) => ({ default: module.SetupCodePage })));
const SignalsPage = lazy(() => import('./pages/SignalsPage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const BalticPage = lazy(() => import('./pages/BalticPage'));
const CountryPage = lazy(() => import('./pages/CountryPage'));
const DigestPage = lazy(() => import('./pages/DigestPage'));
const TransportPage = lazy(() => import('./pages/TransportPage'));
const NotificationsPage = lazy(() => import('./notifications/Notifications'));
const HomePage = lazy(() => import('./pages/HomePage'));
const InviteAcceptPage = lazy(() =>
  import('./pages/HomePage').then((module) => ({
    default: module.InviteAcceptPage,
  })),
);
const AutomationPage = lazy(() => import('./pages/AutomationPage'));
const DevicesPage = lazy(() => import('./pages/DevicesPage'));
const DeviceSettingsPage = lazy(() => import('./pages/DeviceSettingsPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

export function App() {
  const { language } = usePrefs();
  return (
    <I18nProvider lang={language}>
      <Routes>
        <Route element={<Shell />}>
          {/* The overview stays mounted under its detail views, which open over it. */}
          <Route element={<OverviewRoute />}>
            <Route index element={null} />
            <Route element={<DetailSheet />}>
              <Route path="uudised" element={<Lazy page={<NewsPage />} />} />
              <Route path="maailm" element={<Lazy page={<WorldPage />} />} />
              <Route path="kaart" element={<Lazy page={<MapPage />} />} />
              <Route path="turud" element={<Lazy page={<MarketsPage />} />} />
              <Route path="turud/:symbol" element={<Lazy page={<StockPage />} />} />
              <Route path="elekter" element={<Lazy page={<ElectricityPage />} />} />
              <Route path="ilm" element={<Lazy page={<WeatherPage />} />} />
              <Route path="liikumine" element={<Lazy page={<TransportPage />} />} />
              <Route
                path="kalender"
                element={
                  <RequireAuth>
                    <Lazy page={<AgendaPage />} />
                  </RequireAuth>
                }
              />
              <Route path="signaalid" element={<Lazy page={<SignalsPage />} />} />
            </Route>
          </Route>
          <Route
            path="portfell"
            element={
              <RequireAuth>
                <Lazy page={<PortfolioPage />} />
              </RequireAuth>
            }
          />
          <Route
            path="salvestatud"
            element={
              <RequireAuth>
                <Lazy page={<SavedPage />} />
              </RequireAuth>
            }
          />
          <Route path="tere" element={<Lazy page={<OnboardingPage />} />} />
          <Route path="alusta" element={<Lazy page={<SetupCodePage />} />} />
          <Route path="seaded" element={<Lazy page={<SettingsPage />} />} />
          <Route
            path="seaded/seadmed"
            element={
              <RequireAuth>
                <Lazy page={<DevicesPage />} />
              </RequireAuth>
            }
          />
          <Route
            path="seaded/kalender"
            element={
              <RequireAuth>
                <Lazy page={<CalendarPage />} />
              </RequireAuth>
            }
          />
          <Route
            path="seaded/seadmed/:id"
            element={
              <RequireAuth>
                <Lazy page={<DeviceSettingsPage />} />
              </RequireAuth>
            }
          />
          <Route path="seo" element={<Navigate to="/alusta" replace />} />
          <Route path="seo/:token" element={<Lazy page={<SetupTokenPage />} />} />
          <Route path="hommik" element={<Lazy page={<DigestPage />} />} />
          <Route path="laanemeri" element={<Lazy page={<BalticPage />} />} />
          <Route path="riik/:iso2" element={<Lazy page={<CountryPage />} />} />
          <Route path="kodu" element={<Lazy page={<HomePage />} />} />
          <Route path="automaatika" element={<Lazy page={<AutomationPage />} />} />
          <Route path="households/invite" element={<Lazy page={<InviteAcceptPage />} />} />
          <Route
            path="teavitused"
            element={
              <RequireAuth>
                <Lazy page={<NotificationsPage />} />
              </RequireAuth>
            }
          />
          <Route path="login" element={<Lazy page={<AuthPage />} />} />
          <Route path="registreeru" element={<Lazy page={<RegisterPage />} />} />
          <Route path="mis-on-uut" element={<Lazy page={<ReleasesPage />} />} />
          <Route path="unustasin-parooli" element={<Lazy page={<ForgotPasswordPage />} />} />
          <Route path="taasta-parool" element={<Lazy page={<ResetPasswordPage />} />} />
          <Route path="kinnita-email" element={<Lazy page={<VerifyEmailPage />} />} />
          <Route path="admin" element={<Lazy page={<AdminPage />} />} />
          <Route path="*" element={<Lazy page={<NotFoundPage />} />} />
        </Route>
      </Routes>
    </I18nProvider>
  );
}

/** The overview ships in the first chunk: it is the page almost every visit starts on. */
function OverviewRoute() {
  return <OverviewLayout />;
}

/** Each page loads on its own and fails on its own: a crash or a missing chunk leaves the header and nav working. */
function Lazy({ page }: { page: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname} fallback={(reset) => <PageCrash onRetry={reset} />}>
      <Suspense
        fallback={
          <div className="py-10" role="status" aria-busy="true">
            <SkeletonLines count={6} />
          </div>
        }
      >
        {page}
      </Suspense>
    </ErrorBoundary>
  );
}

/** Pages a signed-out visitor can use; everything else needs a session and shows the welcome page instead. */
const OPEN_PATHS = new Set(['/login', '/registreeru', '/unustasin-parooli', '/taasta-parool', '/kinnita-email', '/alusta']);
/** Pages a signed-out visitor may open: sign-in and recovery, and setting up a screen from its QR code or code. */
const isOpenPath = (pathname: string) => OPEN_PATHS.has(pathname) || pathname.startsWith('/seo/');

function Shell() {
  const { t } = useI18n();
  const { user, ready, failed, recheck } = useAuth();
  const { pathname } = useLocation();
  useLayoutEffect(() => routeCommitted(pathname), [pathname]);
  const sources = useNewsSources(Boolean(user));
  const outlets = (sources.data?.sources ?? []).map((source) => source.name).join(', ');
  // Signed in, the overview fills one screen on large displays (its modules page instead of the page scrolling).
  // A remembered session keeps the overview's wide frame while it is checked, so the page does not jump when it is confirmed.
  const overview = (Boolean(user) || (!ready && hasSessionHint())) && isOverviewRoute(pathname);
  return (
    // On phones the bottom tab bar covers the last 3.5rem, so the page ends above it.
    <div
      data-overview-frame={overview || undefined}
      className={`flex min-h-screen w-full flex-col md:pb-0 ${user ? 'pb-[calc(3.5rem+env(safe-area-inset-bottom))]' : ''} ${
        overview ? 'desk:h-dvh desk:min-h-0 desk:overflow-hidden' : ''
      }`}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10 focus:bg-paper focus:px-3 focus:py-2"
      >
        {t.skipToContent}
      </a>
      <Header />
      <ConnectionBanner />
      {user?.emailVerificationRequired && (
        <p role="status" className="border-b border-rule bg-sunken px-4 py-2 text-center text-sm text-muted">
          {t.auth.emailUnverified}
        </p>
      )}
      <JustInBar />
      <main
        id="main"
        tabIndex={-1}
        className={`mx-auto w-full flex-1 outline-none ${
          overview ? 'max-w-[120rem] px-3 pb-6 md:px-4 desk:min-h-0 desk:py-3' : 'max-w-7xl px-4 pb-10 sm:px-6 lg:px-8'
        }`}
      >
        {isOpenPath(pathname) ? (
          <Outlet />
        ) : !ready ? (
          // While the session is checked: the overview's own skeleton for a remembered reader, otherwise a screen of
          // room, so the footer stays below the fold instead of jumping down.
          overview ? <OverviewSkeleton /> : <div className="min-h-screen" aria-busy="true" />
        ) : failed && (user || pathname !== '/') ? (
          // The session check failed (not a 401): the reader may well be signed in, so say so and offer a retry.
          <div className="py-10">
            <ErrorNote error={failed} onRetry={recheck} />
          </div>
        ) : user ? (
          <Outlet />
        ) : (
          <WelcomePage />
        )}
      </main>
      <footer className={`border-t border-rule ${overview ? 'desk:hidden' : ''}`}>
        <div className="mx-auto max-w-7xl space-y-1 px-4 py-5 text-xs text-muted sm:px-6 lg:px-8">
          {outlets && <p>{t.footer.news(outlets)}</p>}
          <p>{t.footer.sources}</p>
          <p>{t.footer.delay}</p>
          {user && (
            <p>
              <Link to="/mis-on-uut" className="underline hover:text-ink">
                {t.releases.title}
              </Link>
            </p>
          )}
        </div>
      </footer>
      <BottomBar />
    </div>
  );
}
