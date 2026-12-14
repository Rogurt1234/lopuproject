import { lazy, Suspense } from 'react';

// The detail overlay (and the dialog primitive) is its own chunk, so pages outside the overview do not download it.
const load = () => import('./DetailSheet');
const Sheet = lazy(load);

/** Starts loading the overlay: called with the overview's modules, so the first open never waits for it. */
export const preloadDetailSheet = () => void load();

export function DetailSheet() {
  return (
    <Suspense fallback={null}>
      <Sheet />
    </Suspense>
  );
}
