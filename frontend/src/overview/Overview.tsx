import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { hasSessionHint } from '../auth/AuthProvider';
import { CoveredContext } from './covered';
import { isOverviewRoute } from './modules';
import { preloadDetailSheet } from './LazyDetailSheet';
import { OverviewSkeleton } from './OverviewSkeleton';

// The modules are their own chunk, so other pages (registration, settings) do not download them. A returning reader
// who opens the overview starts loading them at once, alongside the app.
const loadGrid = () => import('./OverviewGrid');
const OverviewGrid = lazy(loadGrid);
if (typeof window !== 'undefined' && isOverviewRoute(window.location.pathname) && hasSessionHint()) {
  void loadGrid();
  preloadDetailSheet();
}

/**
 * The overview route: every module on one screen (large screens) or one scrolling page (phones), with the detail
 * views as an overlay on top of it (child routes). It stays mounted while a detail is open, so closing returns to
 * the same news story and page.
 */
export default function OverviewLayout() {
  const { pathname } = useLocation();
  const covered = pathname !== '/';
  // A reader who signed in on this page did not preload the overlay with the app; once the overview shows, load it.
  useEffect(() => preloadDetailSheet(), []);
  return (
    <CoveredContext.Provider value={covered}>
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewGrid />
      </Suspense>
      <Outlet />
    </CoveredContext.Provider>
  );
}
